const router = require('express').Router();
const path = require('path');
const multer = require('multer');
const { adminAuth } = require('../middleware/auth');
const {
  getOrders, getProducts, getProductByIdAdmin, createProduct, updateProduct, getLeads,
  addProductImage, setPrimaryProductImage, deleteProductImage
} = require('../lib/db');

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
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9.]/g, '-');
    cb(null, `${Date.now()}-${cleanName}`);
  }
});

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg']);
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (allowedMime.has(file.mimetype)) return cb(null, true);
    cb(new Error('Solo se permiten imágenes JPG, PNG o WEBP.'));
  }
});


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

// GET /api/admin/products — All products (including inactive, with images)
router.get('/products', async (req, res) => {
  try {
    const products = await getProducts({ includeImages: true });
    res.json({ success: true, data: products });
  } catch (err) {
    console.error('[Admin:Products]', err.message);
    res.status(500).json({ success: false, error: 'Error al obtener productos.' });
  }
});

const VOLUME_PRICE_FIELDS = ['price_2', 'price_3', 'price_4', 'price_6', 'price_12', 'price_30'];

function validateVolumePrices(body) {
  for (const field of VOLUME_PRICE_FIELDS) {
    const val = body[field];
    if (val === undefined || val === null || String(val).trim() === '') continue;
    const num = Number(val);
    if (!Number.isInteger(num) || num < 0) {
      return `El campo ${field} debe ser un entero mayor o igual a 0.`;
    }
  }
  return null;
}

// POST /api/admin/products — Create product (v2 + legacy fields)
router.post('/products', async (req, res) => {
  try {
    const { name, brand, price, compare_at_price, slug } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, error: 'El nombre es obligatorio.' });
    }
    if (!brand || typeof brand !== 'string' || !brand.trim()) {
      return res.status(400).json({ success: false, error: 'La marca es obligatoria.' });
    }
    if (price === undefined || isNaN(price) || Number(price) < 0) {
      return res.status(400).json({ success: false, error: 'Precio inválido.' });
    }
    if (compare_at_price !== undefined && compare_at_price !== null && compare_at_price !== '' && (isNaN(compare_at_price) || Number(compare_at_price) < 0)) {
      return res.status(400).json({ success: false, error: 'Precio anterior inválido.' });
    }
    const volErr = validateVolumePrices(req.body);
    if (volErr) {
      return res.status(400).json({ success: false, error: volErr });
    }
    if (slug !== undefined && slug !== null && String(slug).trim() !== '') {
      const slugClean = String(slug).trim().toLowerCase();
      if (!/^[a-z0-9-]+$/.test(slugClean)) {
        return res.status(400).json({ success: false, error: 'Slug inválido. Usa solo minúsculas, números y guiones.' });
      }
      req.body.slug = slugClean;
    }

    const created = await createProduct(req.body);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, error: 'El slug ya está en uso por otro producto.' });
    }
    console.error('[Admin:CreateProduct]', err.message);
    res.status(500).json({ success: false, error: 'Error al crear el producto.' });
  }
});

// PUT /api/admin/products/:id — Update product (v2 + legacy fields)
router.put('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      return res.status(400).json({ success: false, error: 'ID inválido.' });
    }

    const price = req.body.price;
    if (price !== undefined && (isNaN(price) || Number(price) < 0)) {
      return res.status(400).json({ success: false, error: 'Precio inválido.' });
    }

    const compareAt = req.body.compare_at_price;
    if (compareAt !== undefined && compareAt !== null && compareAt !== '' && (isNaN(compareAt) || Number(compareAt) < 0)) {
      return res.status(400).json({ success: false, error: 'Precio anterior inválido.' });
    }

    const volErr = validateVolumePrices(req.body);
    if (volErr) {
      return res.status(400).json({ success: false, error: volErr });
    }

    if (req.body.slug !== undefined && req.body.slug !== null && String(req.body.slug).trim() !== '') {
      const slugClean = String(req.body.slug).trim().toLowerCase();
      if (!/^[a-z0-9-]+$/.test(slugClean)) {
        return res.status(400).json({ success: false, error: 'Slug inválido. Usa solo minúsculas, números y guiones.' });
      }
      req.body.slug = slugClean;
    }

    const updated = await updateProduct(id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Producto no encontrado.' });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, error: 'El slug ya está en uso por otro producto.' });
    }
    console.error('[Admin:UpdateProduct]', err.message);
    res.status(500).json({ success: false, error: 'Error al actualizar el producto.' });
  }
});

// POST /api/admin/products/:id/image — Upload single primary image (legacy compatible)
router.post('/products/:id/image', upload.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      return res.status(400).json({ success: false, error: 'ID inválido.' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No se subió ninguna imagen.' });
    }

    const existing = await getProductByIdAdmin(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Producto no encontrado.' });
    }

    const imagePath = `/productos/${req.file.filename}`;
    await addProductImage(id, {
      url: imagePath,
      alt_text: `${existing.brand} ${existing.name}`,
      is_primary: true
    });

    const updated = await getProductByIdAdmin(id);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Admin:UploadImage]', err.message);
    res.status(500).json({ success: false, error: 'Error al subir la imagen.' });
  }
});

// POST /api/admin/products/:id/images — Upload multiple images or add by URL
router.post('/products/:id/images', upload.array('images', 10), async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      return res.status(400).json({ success: false, error: 'ID inválido.' });
    }

    const existing = await getProductByIdAdmin(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Producto no encontrado.' });
    }

    const files = req.files || [];
    const urlInput = req.body && req.body.url ? String(req.body.url).trim() : '';
    if (files.length === 0 && !urlInput) {
      return res.status(400).json({ success: false, error: 'No se envió ninguna imagen ni URL.' });
    }

    for (const file of files) {
      await addProductImage(id, {
        url: `/productos/${file.filename}`,
        alt_text: `${existing.brand} ${existing.name}`,
        is_primary: false
      });
    }

    if (urlInput) {
      await addProductImage(id, {
        url: urlInput,
        alt_text: `${existing.brand} ${existing.name}`,
        is_primary: req.body.is_primary === true || req.body.is_primary === 'true'
      });
    }

    const updated = await getProductByIdAdmin(id);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Admin:UploadImages]', err.message);
    res.status(500).json({ success: false, error: 'Error al agregar imágenes.' });
  }
});

// PUT /api/admin/products/:id/images/:imageId/primary — Set primary image
router.put('/products/:id/images/:imageId/primary', async (req, res) => {
  try {
    const { id, imageId } = req.params;
    const numericImageId = parseInt(imageId, 10);
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || isNaN(numericImageId)) {
      return res.status(400).json({ success: false, error: 'Parámetros inválidos.' });
    }

    const images = await setPrimaryProductImage(id, numericImageId);
    if (!images) {
      return res.status(404).json({ success: false, error: 'Imagen no encontrada.' });
    }

    const updated = await getProductByIdAdmin(id);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Admin:SetPrimaryImage]', err.message);
    res.status(500).json({ success: false, error: 'Error al definir imagen principal.' });
  }
});

// DELETE /api/admin/products/:id/images/:imageId — Delete image
router.delete('/products/:id/images/:imageId', async (req, res) => {
  try {
    const { id, imageId } = req.params;
    const numericImageId = parseInt(imageId, 10);
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || isNaN(numericImageId)) {
      return res.status(400).json({ success: false, error: 'Parámetros inválidos.' });
    }

    const images = await deleteProductImage(id, numericImageId);
    if (!images) {
      return res.status(404).json({ success: false, error: 'Imagen no encontrada.' });
    }

    const updated = await getProductByIdAdmin(id);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Admin:DeleteImage]', err.message);
    res.status(500).json({ success: false, error: 'Error al eliminar la imagen.' });
  }
});

module.exports = router;
