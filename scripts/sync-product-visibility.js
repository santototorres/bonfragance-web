/**
 * scripts/sync-product-visibility.js
 * Sincroniza is_visible e isActive en Product para dejar activos únicamente
 * los productos presentes en data/catalogo_perfumes_tienda (1).csv.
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

  console.log(`📋 Nombres únicos normalizados en CSV: ${csvNameSet.size}`);

  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    const [products] = await conn.query('SELECT `id`, `name`, `is_visible`, `isActive` FROM `Product`');

    let targetActive = 0;
    let targetInactive = 0;
    const updates = [];

    for (const prod of products) {
      const nName = normalizeText(prod.name);
      const inCsv = nName && csvNameSet.has(nName);
      const nextVal = inCsv ? 1 : 0;

      if (inCsv) {
        targetActive++;
      } else {
        targetInactive++;
      }

      const curVisible = Number(prod.is_visible) === 1 ? 1 : 0;
      const curActive = Number(prod.isActive) === 1 ? 1 : 0;
      if (curVisible !== nextVal || curActive !== nextVal) {
        updates.push({ id: prod.id, nextVal });
      }
    }

    console.log('\n📊 Resultado de evaluación:');
    console.log(`- Total productos en Product:  ${products.length}`);
    console.log(`- Quedarán activos (1/1):      ${targetActive}`);
    console.log(`- Quedarán inactivos (0/0):    ${targetInactive}`);
    console.log(`- Filas a modificar en BD:     ${updates.length}`);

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
      console.log(`- Total productos en BD:       ${verifyRow.total}`);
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
