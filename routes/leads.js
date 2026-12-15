const router = require('express').Router();
const mysql = require('mysql2/promise');

// Reuse pool from db.js
const { createLead } = require('../lib/db');

// POST /api/leads — Save quiz lead
router.post('/', async (req, res) => {
  try {
    const { nombre, telefono, respuestas, perfil, productosRecomendados, origen } = req.body;

    // Validations
    if (!nombre || typeof nombre !== 'string' || nombre.trim().length < 2) {
      return res.status(400).json({ success: false, error: 'Nombre inválido.' });
    }
    if (!telefono || typeof telefono !== 'string' || telefono.trim().length < 7) {
      return res.status(400).json({ success: false, error: 'Teléfono inválido.' });
    }

    const lead = await createLead({
      nombre: nombre.trim().substring(0, 100),
      telefono: telefono.trim().substring(0, 20),
      origen: (origen || 'quiz-aroma-ideal').substring(0, 50),
      respuestas: respuestas || {},
      perfil: (perfil || '').substring(0, 100),
      productosRecomendados: productosRecomendados || []
    });

    res.json({ success: true, leadId: lead.id });
  } catch (err) {
    console.error('[Leads]', err.message);
    res.status(500).json({ success: false, error: 'Error al guardar los datos.' });
  }
});

module.exports = router;
