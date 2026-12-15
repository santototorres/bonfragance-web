const router = require('express').Router();
const path = require('path');
const multer = require('multer');
const { adminAuth } = require('../middleware/auth');
const { getOrders, getProducts, updateProduct, getLeads } = require('../lib/db');

const fs = require('fs');

const uploadDir = path.join(__dirname, '..', 'public', 'productos');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate a clean filename: timestamp-original
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9.]/g, '-');
    cb(null, `${Date.now()}-${cleanName}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB limit


// All admin routes require Bearer token
router.use(adminAuth);

// GET /api/admin/orders
router.get('/orders', async (req, res) => {
  try {
    const orders = await getOrders();
    res.json({ success: true, data: orders });
  } catch (err) {
    console.error('[Admin:Orders]', err.message);
    res.status(500).json({ success: false, error: 'Error al obtener órdenes.' });
  }
});

// GET /api/admin/leads
router.get('/leads', async (req, res) => {
  try {
    const leads = await getLeads();
    res.json({ success: true, data: leads });
  } catch (err) {
    console.error('[Admin:Leads]', err.message);
    res.status(500).json({ success: false, error: 'Error al obtener leads.' });
  }
});

// GET /api/admin/products — All products (including inactive)
router.get('/products', async (req, res) => {
  try {
    const products = await getProducts();
    res.json({ success: true, data: products });
  } catch (err) {
    console.error('[Admin:Products]', err.message);
    res.status(500).json({ success: false, error: 'Error al obtener productos.' });
  }
});

// PUT /api/admin/products/:id — Update product
router.put('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      return res.status(400).json({ success: false, error: 'ID inválido.' });
    }

    // Allowed to pass req.body entirely since updateProduct filters it
    const price = req.body.price;
    if (price !== undefined && (isNaN(price) || price < 0)) {
      return res.status(400).json({ success: false, error: 'Precio inválido.' });
    }

    const updated = await updateProduct(id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Producto no encontrado.' });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Admin:UpdateProduct]', err.message);
    res.status(500).json({ success: false, error: 'Error al actualizar el producto.' });
  }
});

// POST /api/admin/products/:id/image — Upload image
router.post('/products/:id/image', upload.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No se subió ninguna imagen.' });
    }

    const imagePath = `/productos/${req.file.filename}`;
    const updated = await updateProduct(id, { image: imagePath });

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Producto no encontrado.' });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Admin:UploadImage]', err.message);
    res.status(500).json({ success: false, error: 'Error al subir la imagen.' });
  }
});

module.exports = router;
