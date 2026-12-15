const router = require('express').Router();
const { createOrder } = require('../lib/db');

// POST /api/checkout
router.post('/', async (req, res) => {
  try {
    const { items, customerName = 'Cliente Web', customerPhone = '000' } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'El carrito está vacío.' });
    }

    if (items.length > 50) {
      return res.status(400).json({ success: false, error: 'Demasiados items en el carrito.' });
    }

    // Sanitize and compute total from the items
    let total = 0;
    let msg = `¡Hola! Soy ${customerName} y quisiera realizar el siguiente pedido:\n\n`;

    for (const item of items) {
      if (!item.name || !item.price || !item.quantity) continue;
      const qty = Math.max(1, Math.min(99, parseInt(item.quantity) || 1));
      const price = parseInt(item.price) || 0;
      const lineTotal = price * qty;

      msg += `- ${String(item.name).substring(0, 100)} (${String(item.brand || '').substring(0, 50)}) ${String(item.size || '').substring(0, 20)} x${qty} ($${price.toLocaleString('es-CO')} c/u = $${lineTotal.toLocaleString('es-CO')})\n`;
      total += lineTotal;
    }

    msg += `\nTotal: $${total.toLocaleString('es-CO')}`;

    // Persist order in DB
    const order = await createOrder({
      customerName: String(customerName).substring(0, 100),
      customerPhone: String(customerPhone).substring(0, 20),
      total,
      status: 'NUEVA',
    });

    const phone = process.env.WHATSAPP_PHONE || '573163358519';
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;

    res.json({ success: true, orderId: order.id, whatsappUrl });

  } catch (err) {
    console.error('[Checkout]', err.message);
    res.status(500).json({ success: false, error: 'Error al procesar el pedido.' });
  }
});

module.exports = router;
