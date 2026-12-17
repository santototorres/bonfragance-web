/**
 * scripts/import-products.js
 * Importa productos desde CSV UTF-8 usando la conexión MySQL existente (lib/db.js).
 * No borra productos existentes. Hace upsert por slug dentro de una transacción.
 *
 * Uso:
 *   node scripts/import-products.js --dry-run
 *   node scripts/import-products.js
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
  const primary = path.join(__dirname, '..', 'data', 'catalogo_perfumes_tienda.csv');
  if (fs.existsSync(primary)) return primary;
  const fallback = path.join(__dirname, '..', 'data', 'catalogo_perfumes_tienda (1).csv');
  if (fs.existsSync(fallback)) return fallback;
  return primary;
}

/**
 * Parser CSV RFC-4180 compatible con campos multilínea y comillas escapadas ("").
 */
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

function parseIntPrice(val, required = false) {
  if (val === undefined || val === null || String(val).trim() === '') {
    return required ? NaN : null;
  }
  const cleaned = String(val).replace(/[^\d-]/g, '');
  if (!cleaned) return required ? NaN : null;
  const num = parseInt(cleaned, 10);
  if (isNaN(num) || num < 0) return NaN;
  return num;
}

function applyOverrides(record) {
  const upperName = String(record.name || '').toUpperCase().trim();

  if (upperName.includes('ORIENTICA AZURE FANTASY')) {
    record.brand = 'Orientica';
  }
  if (upperName === 'HAWAS ICE') {
    record.image = null;
  }
  if (upperName === 'MARIA FARINA') {
    record.image = null;
  }
  if (upperName === 'TOMMY GIRL') {
    record.brand = 'Tommy Hilfiger';
  }

  return record;
}

function generateId() {
  return 'prod-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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
  const dataRows = rows.slice(1);
  const colIdx = (name) => header.indexOf(name);

  const stats = {
    read: dataRows.length,
    toInsert: 0,
    toUpdate: 0,
    errors: 0
  };
  const errorDetails = [];
  const validRecords = [];
  const seenSlugs = new Set();

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    const lineNum = i + 2;
    const get = (col) => {
      const idx = colIdx(col);
      return idx >= 0 && row[idx] !== undefined ? row[idx].trim() : '';
    };

    const name = get('name');
    const slug = get('slug').toLowerCase();
    const price = parseIntPrice(get('price'), true);
    const price_2 = parseIntPrice(get('price_2'), false);
    const price_3 = parseIntPrice(get('price_3'), false);
    const price_4 = parseIntPrice(get('price_4'), false);
    const price_6 = parseIntPrice(get('price_6'), false);
    const price_12 = parseIntPrice(get('price_12'), false);
    const price_30 = parseIntPrice(get('price_30'), false);

    if (!name) {
      stats.errors++;
      errorDetails.push(`Fila ${lineNum}: falta 'name'.`);
      continue;
    }
    if (!slug) {
      stats.errors++;
      errorDetails.push(`Fila ${lineNum} (${name}): falta 'slug'.`);
      continue;
    }
    if (seenSlugs.has(slug)) {
      stats.errors++;
      errorDetails.push(`Fila ${lineNum} (${name}): slug duplicado en CSV '${slug}'.`);
      continue;
    }
    seenSlugs.add(slug);

    if ([price, price_2, price_3, price_4, price_6, price_12, price_30].some(v => Number.isNaN(v))) {
      stats.errors++;
      errorDetails.push(`Fila ${lineNum} (${name}): precio inválido.`);
      continue;
    }

    const outOfStockRaw = get('is_out_of_stock');
    const is_out_of_stock = (outOfStockRaw === '1' || outOfStockRaw.toLowerCase() === 'true') ? 1 : 0;
    const rawImage = get('image');

    const record = applyOverrides({
      name,
      slug,
      price,
      price_2,
      price_3,
      price_4,
      price_6,
      price_12,
      price_30,
      brand: get('brand') || 'Genérica',
      gender: get('gender') || 'Unisex',
      family: get('family') || 'Otro',
      intensity: get('intensity') || 'Moderada',
      description: get('description') || null,
      image: rawImage || null,
      is_visible: 0, // Forzado en esta importación
      is_out_of_stock
    });

    validRecords.push(record);
  }

  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    // Inspeccionar columnas reales de Product para respetar esquema existente
    const [colRows] = await conn.query('SHOW COLUMNS FROM `Product`');
    const existingCols = new Map(colRows.map(c => [c.Field, c]));

    const hasGenderCol = existingCols.has('gender');
    const hasCategoryCol = existingCols.has('category');
    const imageNullable = existingCols.get('image') ? existingCols.get('image').Null === 'YES' : true;

    const [existingAll] = await conn.query('SELECT `id`, `name`, `brand`, `slug` FROM `Product`');
    const slugMap = new Map(
      existingAll
        .filter(p => p.slug !== null && String(p.slug).trim() !== '')
        .map(p => [String(p.slug).toLowerCase(), p.id])
    );

    for (const rec of validRecords) {
      if (slugMap.has(rec.slug)) {
        stats.toUpdate++;
      } else {
        stats.toInsert++;
      }
    }

    if (IS_DRY_RUN) {
      console.log(`\n📦 Total actual en Product: ${existingAll.length}`);
      console.log('\n📋 Primeros 20 productos existentes (id | brand | name | slug):');
      existingAll.slice(0, 20).forEach((p, idx) => {
        console.log(`  ${idx + 1}. ${p.id} | ${p.brand || ''} | ${p.name || ''} | ${p.slug ?? 'NULL'}`);
      });

      const byNormName = new Map();
      const byNormNameBrand = new Map();
      for (const p of existingAll) {
        const nName = normalizeText(p.name);
        const nBrand = normalizeText(p.brand);
        if (!byNormName.has(nName)) byNormName.set(nName, []);
        byNormName.get(nName).push(p);

        const nbKey = `${nName}|||${nBrand}`;
        if (!byNormNameBrand.has(nbKey)) byNormNameBrand.set(nbKey, []);
        byNormNameBrand.get(nbKey).push(p);
      }

      let exactNameMatches = 0;
      let nameBrandMatches = 0;
      let existingSlugMatches = 0;
      const duplicateExamples = [];

      for (const rec of validRecords) {
        const nName = normalizeText(rec.name);
        const nBrand = normalizeText(rec.brand);
        const nbKey = `${nName}|||${nBrand}`;

        const nameHits = byNormName.get(nName) || [];
        const nbHits = byNormNameBrand.get(nbKey) || [];
        if (nameHits.length > 0) exactNameMatches++;
        if (nbHits.length > 0) nameBrandMatches++;
        if (slugMap.has(rec.slug)) existingSlugMatches++;

        if (nameHits.length > 0 && duplicateExamples.length < 10) {
          const hit = nbHits[0] || nameHits[0];
          duplicateExamples.push({
            csvName: rec.name,
            csvBrand: rec.brand,
            csvSlug: rec.slug,
            dbId: hit.id,
            dbName: hit.name,
            dbBrand: hit.brand,
            dbSlug: hit.slug ?? 'NULL',
            matchType: nbHits.length > 0 ? 'nombre+marca' : 'solo-nombre'
          });
        }
      }

      console.log('\n🔎 Análisis de duplicados (CSV vs Product):');
      console.log(`- Coinciden por nombre normalizado exacto: ${exactNameMatches}`);
      console.log(`- Coinciden por nombre + marca normalizados: ${nameBrandMatches}`);
      console.log(`- Slugs del CSV que ya existen en BD:      ${existingSlugMatches}`);
      console.log('\n🧪 Ejemplos de posibles duplicados (hasta 10):');
      if (duplicateExamples.length === 0) {
        console.log('  (Sin coincidencias exactas por nombre normalizado)');
      } else {
        duplicateExamples.forEach((ex, idx) => {
          console.log(`  ${idx + 1}. [${ex.matchType}] CSV: "${ex.csvName}" (${ex.csvBrand}) -> BD (${ex.dbId}): "${ex.dbName}" (${ex.dbBrand}) [slug BD: ${ex.dbSlug}]`);
        });
      }
    }

    if (!IS_DRY_RUN) {
      await conn.beginTransaction();

      for (const rec of validRecords) {
        const imageVal = rec.image === null && !imageNullable ? '' : rec.image;
        const existingId = slugMap.get(rec.slug);

        if (existingId) {
          const updateFields = [
            '`name` = ?',
            '`price` = ?',
            '`price_2` = ?',
            '`price_3` = ?',
            '`price_4` = ?',
            '`price_6` = ?',
            '`price_12` = ?',
            '`price_30` = ?',
            '`brand` = ?',
            '`family` = ?',
            '`intensity` = ?',
            '`description` = ?',
            '`image` = ?',
            '`is_visible` = ?',
            '`isActive` = ?',
            '`is_out_of_stock` = ?',
            '`updatedAt` = NOW()'
          ];
          const updateParams = [
            rec.name,
            rec.price,
            rec.price_2,
            rec.price_3,
            rec.price_4,
            rec.price_6,
            rec.price_12,
            rec.price_30,
            rec.brand,
            rec.family,
            rec.intensity,
            rec.description,
            imageVal,
            0,
            0,
            rec.is_out_of_stock
          ];

          if (hasGenderCol) {
            updateFields.push('`gender` = ?');
            updateParams.push(rec.gender);
          }
          if (hasCategoryCol) {
            updateFields.push('`category` = ?');
            updateParams.push(rec.gender);
          }

          updateParams.push(existingId);
          await conn.execute(`UPDATE \`Product\` SET ${updateFields.join(', ')} WHERE \`id\` = ?`, updateParams);
        } else {
          const newId = generateId();
          const insertCols = [
            '`id`', '`slug`', '`name`', '`price`',
            '`price_2`', '`price_3`', '`price_4`', '`price_6`', '`price_12`', '`price_30`',
            '`brand`', '`family`', '`intensity`', '`description`', '`image`',
            '`is_visible`', '`isActive`', '`is_out_of_stock`',
            '`size`', '`type`', '`occasion`', '`notes`', '`featured`',
            '`createdAt`', '`updatedAt`'
          ];
          const insertVals = [
            newId, rec.slug, rec.name, rec.price,
            rec.price_2, rec.price_3, rec.price_4, rec.price_6, rec.price_12, rec.price_30,
            rec.brand, rec.family, rec.intensity, rec.description, imageVal,
            0, 0, rec.is_out_of_stock,
            '100 ml', 'EDP', 'Todo Ocasión', '[]', 0
          ];

          if (hasGenderCol) {
            insertCols.push('`gender`');
            insertVals.push(rec.gender);
          }
          if (hasCategoryCol) {
            insertCols.push('`category`');
            insertVals.push(rec.gender);
          }
          if (existingCols.has('weather')) {
            insertCols.push('`weather`');
            insertVals.push('Todo clima');
          }
          if (existingCols.has('popularity')) {
            insertCols.push('`popularity`');
            insertVals.push('Moderno');
          }

          const placeholders = insertVals.map(() => '?').join(', ') + ', NOW(), NOW()';
          await conn.execute(
            `INSERT INTO \`Product\` (${insertCols.join(', ')}) VALUES (${placeholders})`,
            insertVals
          );
        }
      }

      await conn.commit();
      console.log('✅ Transacción confirmada (COMMIT).');
    } else {
      console.log('ℹ️  DRY-RUN completado. No se escribió ningún dato en MySQL.');
    }

    console.log('\n📊 Resumen de importación:');
    console.log(`- Filas leídas:       ${stats.read}`);
    console.log(`- Filas a insertar:   ${stats.toInsert}`);
    console.log(`- Filas a actualizar: ${stats.toUpdate}`);
    console.log(`- Filas con error:    ${stats.errors}`);

    if (errorDetails.length > 0) {
      console.log('\n⚠️ Detalle de errores:');
      errorDetails.forEach(e => console.log('  • ' + e));
    }
  } catch (err) {
    if (!IS_DRY_RUN) {
      try { await conn.rollback(); } catch (e) { /* ignore */ }
      console.error('↩️  ROLLBACK ejecutado por error en transacción.');
    }
    console.error('❌ Error durante la importación:', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

main();
