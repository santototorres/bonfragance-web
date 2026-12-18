const router = require('express').Router();
const { createOrder } = require('../lib/db');

// POST /api/checkout
router.post('/', async (req, res) => {
  try {
    const { items, groups, customerName = 'Cliente Web', customerPhone = '000' } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'El carrito está vacío.' });
    }

    if (items.length > 50) {
      return res.status(400).json({ success: false, error: 'Demasiados items en el carrito.' });
    }

    // Sanitize and compute total from grouped items (or flat items fallback)
    let total = 0;
    let msg = `¡Hola! Soy ${customerName} y quisiera realizar el siguiente pedido:\n\n`;

    if (Array.isArray(groups) && groups.length > 0) {
      for (const g of groups) {
        const gItems = Array.isArray(g.items) ? g.items : [];
        if (gItems.length === 0) continue;
        const gUnitPrice = parseInt(g.unitPrice, 10) || 0;
        const gTotal = parseInt(g.groupTotal, 10) || 0;
        const gSavings = Math.max(0, parseInt(g.groupSavings, 10) || 0);

        msg += `Grupo precio unitario $${gUnitPrice.toLocaleString('es-CO')}:\n`;
        for (const item of gItems) {
          if (!item.name || !item.quantity) continue;
          const qty = Math.max(1, Math.min(99, parseInt(item.quantity, 10) || 1));
          const subtotal = parseInt(item.subtotal, 10) || (parseInt(item.price, 10) || 0) * qty;
          msg += `- ${String(item.name).substring(0, 100)} (${String(item.brand || '').substring(0, 50)}) ${String(item.size || '').substring(0, 20)} x${qty} ($${subtotal.toLocaleString('es-CO')})\n`;
        }
        if (gSavings > 0) {
          msg += `  Ahorro del grupo: $${gSavings.toLocaleString('es-CO')}\n`;
        }
        msg += `  Subtotal grupo: $${gTotal.toLocaleString('es-CO')}\n\n`;
        total += gTotal;
      }
    } else {
      for (const item of items) {
        if (!item.name || !item.price || !item.quantity) continue;
        const qty = Math.max(1, Math.min(99, parseInt(item.quantity) || 1));
        const price = parseInt(item.price) || 0;
        const lineTotal = price * qty;

        msg += `- ${String(item.name).substring(0, 100)} (${String(item.brand || '').substring(0, 50)}) ${String(item.size || '').substring(0, 20)} x${qty} ($${price.toLocaleString('es-CO')} c/u = $${lineTotal.toLocaleString('es-CO')})\n`;
        total += lineTotal;
      }
      msg += '\n';
    }

    msg += `Total: $${total.toLocaleString('es-CO')}`;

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
