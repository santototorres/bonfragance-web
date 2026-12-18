/**
 * scripts/sync-product-visibility.js
 * Sincroniza is_visible e isActive en Product para dejar activo exactamente
 * un producto por cada nombre único normalizado presente en el CSV.
 *
 * No borra productos ni modifica slugs, precios o stock.
 *
 * Uso:
 *   node scripts/sync-product-visibility.js --dry-run
 *   node scripts/sync-product-visibility.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { getPool } = require('../lib/db');

const IS_DRY_RUN = process.argv.includes('--dry-run');

function resolveCsvPath() {
  const customArg = process.argv.find(a => a.startsWith('--file='));
  if (customArg) {
    return path.resolve(process.cwd(), customArg.slice('--file='.length));
  }
  const primary = path.join(__dirname, '..', 'data', 'catalogo_perfumes_tienda (1).csv');
  if (fs.existsSync(primary)) return primary;
  const fallback = path.join(__dirname, '..', 'data', 'catalogo_perfumes_tienda.csv');
  if (fs.existsSync(fallback)) return fallback;
  return primary;
}

function parseCsv(text) {
  const cleanText = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some(c => c !== '')) rows.push(row);
  }

  return rows;
}

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compareCandidates(a, b) {
  const aHasImage = a.image !== null && String(a.image).trim() !== '' ? 1 : 0;
  const bHasImage = b.image !== null && String(b.image).trim() !== '' ? 1 : 0;
  if (bHasImage !== aHasImage) return bHasImage - aHasImage;

  const aHasPrice = Number(a.price) > 0 ? 1 : 0;
  const bHasPrice = Number(b.price) > 0 ? 1 : 0;
  if (bHasPrice !== aHasPrice) return bHasPrice - aHasPrice;

  const aUpdated = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
  const bUpdated = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
  if (bUpdated !== aUpdated) return bUpdated - aUpdated;

  return String(b.id).localeCompare(String(a.id));
}

async function main() {
  const csvPath = resolveCsvPath();
  if (!fs.existsSync(csvPath)) {
    console.error(`❌ No se encontró el archivo CSV en: ${csvPath}`);
    process.exit(1);
  }

  console.log(`📄 Leyendo CSV UTF-8: ${csvPath}`);
  console.log(`⚙️  Modo: ${IS_DRY_RUN ? 'DRY-RUN (solo simulación, sin cambios en BD)' : 'ESCRITURA (transacción real)'}`);

  const csvContent = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCsv(csvContent);
  if (rows.length < 2) {
    console.error('❌ El CSV está vacío o no tiene filas de datos.');
    process.exit(1);
  }

  const header = rows[0].map(h => h.toLowerCase().trim());
  const nameIdx = header.indexOf('name');
  if (nameIdx < 0) {
    console.error("❌ El CSV no tiene columna 'name'.");
    process.exit(1);
  }

  const csvNameSet = new Set();
  for (let i = 1; i < rows.length; i++) {
    const rawName = rows[i][nameIdx] || '';
    const norm = normalizeText(rawName);
    if (norm) csvNameSet.add(norm);
  }

  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    const [products] = await conn.query(
      'SELECT `id`, `name`, `slug`, `price`, `image`, `is_visible`, `isActive`, `updatedAt` FROM `Product`'
    );

    const groupedByNorm = new Map();
    for (const prod of products) {
      const nName = normalizeText(prod.name);
      if (!groupedByNorm.has(nName)) groupedByNorm.set(nName, []);
      groupedByNorm.get(nName).push(prod);
    }

    let targetActive = 0;
    let targetInactive = 0;
    const updates = [];
    const duplicateGroups = [];

    for (const [nName, group] of groupedByNorm.entries()) {
      const inCsv = nName && csvNameSet.has(nName);
      if (!inCsv) {
        for (const prod of group) {
          targetInactive++;
          const curVisible = Number(prod.is_visible) === 1 ? 1 : 0;
          const curActive = Number(prod.isActive) === 1 ? 1 : 0;
          if (curVisible !== 0 || curActive !== 0) {
            updates.push({ id: prod.id, nextVal: 0 });
          }
        }
        continue;
      }

      const sorted = [...group].sort(compareCandidates);
      const winner = sorted[0];
      const losers = sorted.slice(1);

      if (group.length > 1) {
        duplicateGroups.push({
          normName: nName,
          winner,
          losers
        });
      }

      // Activar ganador
      targetActive++;
      if (Number(winner.is_visible) !== 1 || Number(winner.isActive) !== 1) {
        updates.push({ id: winner.id, nextVal: 1 });
      }

      // Desactivar duplicados restantes
      for (const loser of losers) {
        targetInactive++;
        if (Number(loser.is_visible) !== 0 || Number(loser.isActive) !== 0) {
          updates.push({ id: loser.id, nextVal: 0 });
        }
      }
    }

    console.log('\n📊 Resultado de evaluación:');
    console.log(`- Nombres únicos del CSV:      ${csvNameSet.size}`);
    console.log(`- Total productos en Product:  ${products.length}`);
    console.log(`- Productos activos (1/1):     ${targetActive}`);
    console.log(`- Productos inactivos (0/0):   ${targetInactive}`);
    console.log(`- Filas a modificar en BD:     ${updates.length}`);

    console.log(`\n🔁 Nombres en CSV con múltiples registros en BD (${duplicateGroups.length}):`);
    if (duplicateGroups.length === 0) {
      console.log('  (Ninguno)');
    } else {
      duplicateGroups.forEach((dg, idx) => {
        const wImg = dg.winner.image ? 'con imagen' : 'sin imagen';
        console.log(`  ${idx + 1}. "${dg.normName}" -> ACTIVO: ${dg.winner.id} | "${dg.winner.name}" | slug: ${dg.winner.slug} | price: ${dg.winner.price} | ${wImg}`);
        dg.losers.forEach(l => {
          const lImg = l.image ? 'con imagen' : 'sin imagen';
          console.log(`     - INACTIVO: ${l.id} | "${l.name}" | slug: ${l.slug} | price: ${l.price} | ${lImg}`);
        });
      });
    }

    if (!IS_DRY_RUN) {
      await conn.beginTransaction();

      for (const item of updates) {
        await conn.execute(
          'UPDATE `Product` SET `is_visible` = ?, `isActive` = ?, `updatedAt` = NOW() WHERE `id` = ?',
          [item.nextVal, item.nextVal, item.id]
        );
      }

      await conn.commit();
      console.log('\n✅ Transacción confirmada (COMMIT).');

      const [[verifyRow]] = await conn.query(
        'SELECT COUNT(*) AS total, SUM(CASE WHEN `is_visible` = 1 AND `isActive` = 1 THEN 1 ELSE 0 END) AS activos, SUM(CASE WHEN `is_visible` = 0 AND `isActive` = 0 THEN 1 ELSE 0 END) AS inactivos FROM `Product`'
      );
      console.log('\n🔍 Verificación post-sincronización:');
      console.log(`- Total productos en BD:                ${verifyRow.total}`);
      console.log(`- Activos (is_visible=1, isActive=1):   ${verifyRow.activos}`);
      console.log(`- Inactivos (is_visible=0, isActive=0): ${verifyRow.inactivos}`);
    } else {
      console.log('\nℹ️  DRY-RUN completado. No se escribió ningún dato en MySQL.');
    }
  } catch (err) {
    if (!IS_DRY_RUN) {
      try { await conn.rollback(); } catch (e) { /* ignore */ }
      console.error('↩️  ROLLBACK ejecutado por error en transacción.');
    }
    console.error('❌ Error durante la sincronización:', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

main();
