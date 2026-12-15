const router = require('express').Router();
const { getProducts, getProductById } = require('../lib/db');

// GET /api/products — All active products
router.get('/', async (req, res) => {
  try {
    const { featured } = req.query;
    const filters = { isActive: true };
    if (featured === 'true') filters.featured = true;

    const products = await getProducts(filters);
    res.json({ success: true, data: products });
  } catch (err) {
    console.error('[Products]', err.message);
    res.status(500).json({ success: false, error: 'Error al obtener productos.' });
  }
});

// GET /api/products/:id — Single product
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate id - only allow alphanumeric and dash
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      return res.status(400).json({ success: false, error: 'ID inválido.' });
    }

    const product = await getProductById(id);
    if (!product) {
      return res.status(404).json({ success: false, error: 'Producto no encontrado.' });
    }

    res.json({ success: true, data: product });
  } catch (err) {
    console.error('[Product]', err.message);
    res.status(500).json({ success: false, error: 'Error al obtener el producto.' });
  }
});

module.exports = router;
