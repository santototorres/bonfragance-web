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

async function getProducts({ isActive, featured } = {}) {
  const db = getPool();
  const conditions = [];
  const params = [];

  if (isActive !== undefined) { conditions.push('`isActive` = ?'); params.push(isActive ? 1 : 0); }
  if (featured !== undefined) { conditions.push('`featured` = ?'); params.push(featured ? 1 : 0); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const [rows] = await db.execute(`SELECT * FROM \`Product\` ${where}`, params);
  return rows.map(mapProduct);
}

async function getProductById(id) {
  const db = getPool();
  const [rows] = await db.execute(
    'SELECT * FROM `Product` WHERE `id` = ? AND `isActive` = 1 LIMIT 1',
    [id]
  );
  return rows.length > 0 ? mapProduct(rows[0]) : null;
}

async function searchProducts(query) {
  const db = getPool();
  const like = `%${query}%`;
  const [rows] = await db.execute(
    'SELECT * FROM `Product` WHERE `name` LIKE ? OR `brand` LIKE ? OR `family` LIKE ? OR `notes` LIKE ? OR `category` LIKE ?',
    [like, like, like, like, like]
  );
  return rows.map(mapProduct);
}

async function updateProduct(id, data) {
  const db = getPool();
  const fields = [];
  const params = [];

  const allowed = ['name', 'brand', 'price', 'image', 'isActive', 'size', 'type', 'family', 'notes', 'occasion', 'intensity', 'category'];
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields.push(`\`${key}\` = ?`);
      params.push(key === 'isActive' ? (data[key] ? 1 : 0) : data[key]);
    }
  }

  if (fields.length === 0) return null;
  fields.push('`updatedAt` = NOW()');
  params.push(id);

  await db.execute(`UPDATE \`Product\` SET ${fields.join(', ')} WHERE \`id\` = ?`, params);
  return getProductById(id);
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
  return { ...row, isActive: !!row.isActive, featured: !!row.featured };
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
  getProducts, getProductById, searchProducts,
  updateProduct, updateProductsByIds,
  createOrder, getOrders,
  createLead, getLeads
};
