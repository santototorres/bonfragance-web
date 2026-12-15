const mysql = require('mysql2/promise');

let pool = null;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
    console.log('✅ MySQL pool created');
  }
  return pool;
}

// ── Products ─────────────────────────────────────────────────────────────────

async function getProducts({ isActive, is_visible, featured, includeImages = false } = {}) {
  const db = getPool();
  const conditions = [];
  const params = [];

  if (isActive !== undefined) { conditions.push('`isActive` = ?'); params.push(isActive ? 1 : 0); }
  if (is_visible !== undefined) { conditions.push('`is_visible` = ?'); params.push(is_visible ? 1 : 0); }
  if (featured !== undefined) { conditions.push('`featured` = ?'); params.push(featured ? 1 : 0); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const [rows] = await db.execute(`SELECT * FROM \`Product\` ${where}`, params);
  const products = rows.map(mapProduct);
  if (includeImages && products.length > 0) {
    return attachImagesToProducts(products);
  }
  return products;
}

async function getProductById(id) {
  const db = getPool();
  const [rows] = await db.execute(
    'SELECT * FROM `Product` WHERE `id` = ? AND `isActive` = 1 AND `is_visible` = 1 LIMIT 1',
    [id]
  );
  if (rows.length === 0) return null;
  const product = mapProduct(rows[0]);
  product.images = await getProductImages(id, product.image);
  return product;
}

async function getProductByIdAdmin(id) {
  const db = getPool();
  const [rows] = await db.execute(
    'SELECT * FROM `Product` WHERE `id` = ? LIMIT 1',
    [id]
  );
  if (rows.length === 0) return null;
  const product = mapProduct(rows[0]);
  product.images = await getProductImages(id, product.image);
  return product;
}

async function searchProducts(query, { includeHidden = false } = {}) {
  const db = getPool();
  const like = `%${query}%`;
  const visibilityClause = includeHidden ? '' : 'AND `isActive` = 1 AND `is_visible` = 1';
  const [rows] = await db.execute(
    `SELECT * FROM \`Product\` WHERE (\`name\` LIKE ? OR \`brand\` LIKE ? OR \`family\` LIKE ? OR \`notes\` LIKE ? OR \`category\` LIKE ?) ${visibilityClause}`,
    [like, like, like, like, like]
  );
  return rows.map(mapProduct);
}

function normalizeJsonArrayField(val) {
  if (Array.isArray(val)) return JSON.stringify(val);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return JSON.stringify([]);
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
    } catch (e) { /* fallback below */ }
    return JSON.stringify(trimmed.split(',').map(s => s.trim()).filter(Boolean));
  }
  return JSON.stringify([]);
}

function parseNotesArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }
  return [];
}

const VOLUME_PRICE_FIELDS = ['price_2', 'price_3', 'price_4', 'price_6', 'price_12', 'price_30'];

function parseNullableInt(val) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const num = Number(val);
  return Number.isInteger(num) && num >= 0 ? num : null;
}

async function createProduct(data) {
  const db = getPool();
  const id = data.id && /^[a-zA-Z0-9_-]+$/.test(data.id) ? data.id : `prod-${generateId()}`;

  const isVisible = data.is_visible !== undefined
    ? !!data.is_visible
    : (data.isActive !== undefined ? !!data.isActive : true);
  const isOutOfStock = !!data.is_out_of_stock;

  const topNotesJson = normalizeJsonArrayField(data.top_notes);
  const heartNotesJson = normalizeJsonArrayField(data.heart_notes);
  const baseNotesJson = normalizeJsonArrayField(data.base_notes);

  let notesJson;
  if (data.notes !== undefined) {
    notesJson = normalizeJsonArrayField(data.notes);
  } else {
    const combined = [
      ...parseNotesArray(topNotesJson),
      ...parseNotesArray(heartNotesJson),
      ...parseNotesArray(baseNotesJson)
    ];
    notesJson = JSON.stringify([...new Set(combined.map(n => String(n).trim()).filter(Boolean))].slice(0, 6));
  }

  const compareAtVal = parseNullableInt(data.compare_at_price);
  const slugVal = data.slug && String(data.slug).trim() !== '' ? String(data.slug).trim().toLowerCase() : null;
  const descVal = data.description && String(data.description).trim() !== '' ? String(data.description).trim() : null;
  const weatherVal = data.weather && String(data.weather).trim() !== '' ? String(data.weather).trim() : null;
  const popularityVal = data.popularity && String(data.popularity).trim() !== '' ? String(data.popularity).trim() : null;
  const imageVal = data.image ? String(data.image).trim() : '';

  await db.execute(
    `INSERT INTO \`Product\` (
      \`id\`, \`slug\`, \`name\`, \`description\`, \`brand\`, \`price\`, \`compare_at_price\`,
      \`price_2\`, \`price_3\`, \`price_4\`, \`price_6\`, \`price_12\`, \`price_30\`,
      \`image\`, \`isActive\`, \`is_visible\`, \`is_out_of_stock\`,
      \`size\`, \`type\`, \`family\`, \`notes\`, \`top_notes\`, \`heart_notes\`, \`base_notes\`,
      \`occasion\`, \`intensity\`, \`weather\`, \`popularity\`, \`category\`, \`featured\`,
      \`createdAt\`, \`updatedAt\`
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [
      id,
      slugVal,
      String(data.name).trim(),
      descVal,
      String(data.brand).trim(),
      parseInt(data.price, 10) || 0,
      compareAtVal,
      parseNullableInt(data.price_2),
      parseNullableInt(data.price_3),
      parseNullableInt(data.price_4),
      parseNullableInt(data.price_6),
      parseNullableInt(data.price_12),
      parseNullableInt(data.price_30),
      imageVal,
      isVisible ? 1 : 0,
      isVisible ? 1 : 0,
      isOutOfStock ? 1 : 0,
      data.size ? String(data.size).trim() : '100 ml',
      data.type ? String(data.type).trim() : 'EDP',
      data.family ? String(data.family).trim() : null,
      notesJson,
      topNotesJson,
      heartNotesJson,
      baseNotesJson,
      data.occasion ? String(data.occasion).trim() : 'Todo Ocasión',
      data.intensity ? String(data.intensity).trim() : 'Moderada',
      weatherVal,
      popularityVal,
      data.category ? String(data.category).trim() : 'Unisex',
      data.featured ? 1 : 0
    ]
  );

  if (imageVal) {
    try {
      await addProductImage(id, {
        url: imageVal,
        alt_text: `${String(data.brand).trim()} ${String(data.name).trim()}`,
        is_primary: true
      });
    } catch (e) { /* ignore if product_images does not exist yet */ }
  }

  return getProductByIdAdmin(id);
}

async function updateProduct(id, data) {
  const db = getPool();
  const payload = { ...data };

  // Keep isActive and is_visible synchronized during transition
  if (payload.is_visible !== undefined && payload.isActive === undefined) {
    payload.isActive = !!payload.is_visible;
  } else if (payload.isActive !== undefined && payload.is_visible === undefined) {
    payload.is_visible = !!payload.isActive;
  }

  // Keep legacy `notes` synchronized from pyramid notes if notes is not explicitly sent
  if (payload.notes === undefined && (payload.top_notes !== undefined || payload.heart_notes !== undefined || payload.base_notes !== undefined)) {
    const combined = [
      ...parseNotesArray(payload.top_notes),
      ...parseNotesArray(payload.heart_notes),
      ...parseNotesArray(payload.base_notes)
    ];
    const uniqueNotes = [...new Set(combined.map(n => String(n).trim()).filter(Boolean))].slice(0, 6);
    payload.notes = JSON.stringify(uniqueNotes);
  }

  const fields = [];
  const params = [];

  const boolFields = new Set(['isActive', 'is_visible', 'is_out_of_stock', 'featured']);
  const jsonFields = new Set(['notes', 'top_notes', 'heart_notes', 'base_notes']);
  const nullableIntFields = new Set(['compare_at_price', ...VOLUME_PRICE_FIELDS]);
  const nullableStrFields = new Set(['slug', 'description', 'weather', 'popularity']);

  const allowed = [
    'name', 'brand', 'price', 'compare_at_price', ...VOLUME_PRICE_FIELDS, 'slug', 'description',
    'image', 'isActive', 'is_visible', 'is_out_of_stock', 'size', 'type',
    'family', 'notes', 'top_notes', 'heart_notes', 'base_notes',
    'occasion', 'intensity', 'weather', 'popularity', 'category', 'featured'
  ];

  for (const key of allowed) {
    if (payload[key] !== undefined) {
      fields.push(`\`${key}\` = ?`);
      if (boolFields.has(key)) {
        params.push(payload[key] ? 1 : 0);
      } else if (jsonFields.has(key)) {
        params.push(normalizeJsonArrayField(payload[key]));
      } else if (nullableIntFields.has(key)) {
        params.push(parseNullableInt(payload[key]));
      } else if (nullableStrFields.has(key)) {
        const str = payload[key] === null ? '' : String(payload[key]).trim();
        params.push(str === '' ? null : str);
      } else {
        params.push(payload[key]);
      }
    }
  }

  if (fields.length === 0) return getProductByIdAdmin(id);
  fields.push('`updatedAt` = NOW()');
  params.push(id);

  await db.execute(`UPDATE \`Product\` SET ${fields.join(', ')} WHERE \`id\` = ?`, params);
  return getProductByIdAdmin(id);
}

// ── Product Images ───────────────────────────────────────────────────────────

async function getProductImages(productId, fallbackImage = '') {
  const db = getPool();
  try {
    const [rows] = await db.execute(
      'SELECT * FROM `product_images` WHERE `product_id` = ? ORDER BY `is_primary` DESC, `sort_order` ASC, `id` ASC',
      [productId]
    );
    if (rows.length > 0) {
      return rows.map(r => ({ ...r, is_primary: !!r.is_primary }));
    }
    return fallbackImage ? [{ id: null, product_id: productId, url: fallbackImage, alt_text: '', sort_order: 0, is_primary: true }] : [];
  } catch (err) {
    // Graceful fallback if product_images table is not created yet
    return fallbackImage ? [{ id: null, product_id: productId, url: fallbackImage, alt_text: '', sort_order: 0, is_primary: true }] : [];
  }
}

async function attachImagesToProducts(products) {
  const db = getPool();
  try {
    const [rows] = await db.execute(
      'SELECT * FROM `product_images` ORDER BY `is_primary` DESC, `sort_order` ASC, `id` ASC'
    );
    const map = new Map();
    for (const r of rows) {
      if (!map.has(r.product_id)) map.set(r.product_id, []);
      map.get(r.product_id).push({ ...r, is_primary: !!r.is_primary });
    }
    return products.map(p => {
      const imgs = map.get(p.id);
      if (imgs && imgs.length > 0) return { ...p, images: imgs };
      return {
        ...p,
        images: p.image ? [{ id: null, product_id: p.id, url: p.image, alt_text: `${p.brand} ${p.name}`, sort_order: 0, is_primary: true }] : []
      };
    });
  } catch (err) {
    return products.map(p => ({
      ...p,
      images: p.image ? [{ id: null, product_id: p.id, url: p.image, alt_text: `${p.brand} ${p.name}`, sort_order: 0, is_primary: true }] : []
    }));
  }
}

async function addProductImage(productId, { url, alt_text = '', is_primary = false }) {
  const db = getPool();
  const [existing] = await db.execute(
    'SELECT COUNT(*) AS cnt, COALESCE(MAX(`sort_order`), -1) AS maxOrder FROM `product_images` WHERE `product_id` = ?',
    [productId]
  );
  const makePrimary = is_primary || existing[0].cnt === 0;
  const nextOrder = Number(existing[0].maxOrder) + 1;

  if (makePrimary) {
    await db.execute('UPDATE `product_images` SET `is_primary` = 0 WHERE `product_id` = ?', [productId]);
  }

  await db.execute(
    'INSERT INTO `product_images` (`product_id`, `url`, `alt_text`, `sort_order`, `is_primary`) VALUES (?, ?, ?, ?, ?)',
    [productId, url, alt_text, makePrimary ? 0 : nextOrder, makePrimary ? 1 : 0]
  );

  if (makePrimary) {
    await db.execute('UPDATE `Product` SET `image` = ?, `updatedAt` = NOW() WHERE `id` = ?', [url, productId]);
  }

  return getProductImages(productId);
}

async function setPrimaryProductImage(productId, imageId) {
  const db = getPool();
  const [rows] = await db.execute(
    'SELECT * FROM `product_images` WHERE `id` = ? AND `product_id` = ? LIMIT 1',
    [imageId, productId]
  );
  if (rows.length === 0) return null;

  await db.execute('UPDATE `product_images` SET `is_primary` = 0 WHERE `product_id` = ?', [productId]);
  await db.execute('UPDATE `product_images` SET `is_primary` = 1 WHERE `id` = ? AND `product_id` = ?', [imageId, productId]);
  await db.execute('UPDATE `Product` SET `image` = ?, `updatedAt` = NOW() WHERE `id` = ?', [rows[0].url, productId]);

  return getProductImages(productId);
}

async function deleteProductImage(productId, imageId) {
  const db = getPool();
  const [rows] = await db.execute(
    'SELECT * FROM `product_images` WHERE `id` = ? AND `product_id` = ? LIMIT 1',
    [imageId, productId]
  );
  if (rows.length === 0) return null;

  const wasPrimary = !!rows[0].is_primary;
  await db.execute('DELETE FROM `product_images` WHERE `id` = ? AND `product_id` = ?', [imageId, productId]);

  if (wasPrimary) {
    const [nextRows] = await db.execute(
      'SELECT * FROM `product_images` WHERE `product_id` = ? ORDER BY `sort_order` ASC, `id` ASC LIMIT 1',
      [productId]
    );
    if (nextRows.length > 0) {
      await db.execute('UPDATE `product_images` SET `is_primary` = 1 WHERE `id` = ?', [nextRows[0].id]);
      await db.execute('UPDATE `Product` SET `image` = ?, `updatedAt` = NOW() WHERE `id` = ?', [nextRows[0].url, productId]);
    } else {
      await db.execute('UPDATE `Product` SET `image` = ?, `updatedAt` = NOW() WHERE `id` = ?', ['', productId]);
    }
  }

  return getProductImages(productId);
}

async function updateProductsByIds(ids, data) {
  if (!ids.length) return 0;
  const db = getPool();
  const fields = [];
  const params = [];

  if (data.price !== undefined) { fields.push('`price` = ?'); params.push(data.price); }
  if (data.isActive !== undefined) { fields.push('`isActive` = ?'); params.push(data.isActive ? 1 : 0); }
  if (data.image !== undefined) { fields.push('`image` = ?'); params.push(data.image); }

  if (!fields.length) return 0;
  fields.push('`updatedAt` = NOW()');

  const placeholders = ids.map(() => '?').join(',');
  params.push(...ids);

  const [result] = await db.execute(
    `UPDATE \`Product\` SET ${fields.join(', ')} WHERE \`id\` IN (${placeholders})`,
    params
  );
  return result.affectedRows;
}

// ── Orders ───────────────────────────────────────────────────────────────────

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
}

async function createOrder({ customerName, customerPhone, total, status = 'NUEVA' }) {
  const db = getPool();
  const id = generateId();
  const now = new Date();

  await db.execute(
    'INSERT INTO `Order` (`id`, `customerName`, `customerPhone`, `total`, `status`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, customerName, customerPhone, total, status, now, now]
  );
  return { id, customerName, customerPhone, total, status, createdAt: now, updatedAt: now };
}

async function getOrders() {
  const db = getPool();
  const [rows] = await db.execute('SELECT * FROM `Order` ORDER BY `createdAt` DESC');
  return rows;
}

// ── Helper ───────────────────────────────────────────────────────────────────

function mapProduct(row) {
  return {
    ...row,
    price_2: row.price_2 !== undefined && row.price_2 !== null ? Number(row.price_2) : null,
    price_3: row.price_3 !== undefined && row.price_3 !== null ? Number(row.price_3) : null,
    price_4: row.price_4 !== undefined && row.price_4 !== null ? Number(row.price_4) : null,
    price_6: row.price_6 !== undefined && row.price_6 !== null ? Number(row.price_6) : null,
    price_12: row.price_12 !== undefined && row.price_12 !== null ? Number(row.price_12) : null,
    price_30: row.price_30 !== undefined && row.price_30 !== null ? Number(row.price_30) : null,
    isActive: !!row.isActive,
    is_visible: row.is_visible !== undefined ? !!row.is_visible : !!row.isActive,
    is_out_of_stock: !!row.is_out_of_stock,
    featured: !!row.featured
  };
}

async function createLead({ nombre, telefono, origen, respuestas, perfil, productosRecomendados }) {
  const db = getPool();
  const id = generateId();
  const now = new Date();
  await db.execute(
    'INSERT INTO `Lead` (`id`, `nombre`, `telefono`, `origen`, `respuestas`, `perfil`, `productosRecomendados`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, nombre, telefono, origen, JSON.stringify(respuestas), perfil, JSON.stringify(productosRecomendados), now]
  );
  return { id, nombre, telefono, origen, perfil, createdAt: now };
}

async function getLeads() {
  const db = getPool();
  const [rows] = await db.execute('SELECT * FROM `Lead` ORDER BY `createdAt` DESC');
  return rows;
}
module.exports = {
  getProducts, getProductById, getProductByIdAdmin, searchProducts,
  createProduct, updateProduct, updateProductsByIds,
  getProductImages, addProductImage, setPrimaryProductImage, deleteProductImage,
  createOrder, getOrders,
  createLead, getLeads
};
