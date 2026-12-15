require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');

const productsRouter = require('./routes/products');
const checkoutRouter = require('./routes/checkout');
const adminRouter = require('./routes/admin');
const aiRouter = require('./routes/ai');
const leadsRouter = require('./routes/leads');
const chatRouter = require('./routes/chat');

const app = express();

// cPanel uses Phusion Passenger as a reverse proxy — trust its headers
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// ── Security Middleware ──────────────────────────────────────────────────────

// CORS — only allow own domain in production
const corsOptions = {
  origin: process.env.NODE_ENV === 'production'
    ? ['https://bonfragance.store', 'https://www.bonfragance.store']
    : '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// Rate limiter — general API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes, intenta de nuevo en 15 minutos.' }
});

// Strict rate limiter — checkout & AI
const strictLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: { error: 'Límite de solicitudes alcanzado.' }
});

// ── Body Parser ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// ── Static Files — served by Express ────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
  etag: true
}));

// ── API Routes ───────────────────────────────────────────────────────────────
app.use('/api', apiLimiter);
app.use('/api/products', productsRouter);
app.use('/api/checkout', strictLimiter, checkoutRouter);
app.use('/api/leads', strictLimiter, leadsRouter);
app.use('/api/chat', strictLimiter, chatRouter);
app.use('/api/admin', adminRouter);
app.use('/api/admin/ai', strictLimiter, aiRouter);

app.get('/shop', (req, res) => res.sendFile(path.join(__dirname, 'public', 'shop.html')));
app.get('/producto', (req, res) => res.sendFile(path.join(__dirname, 'public', 'producto.html')));
app.get('/producto/:id', (req, res) => res.sendFile(path.join(__dirname, 'public', 'producto.html')));
app.get('/descubrimiento', (req, res) => res.sendFile(path.join(__dirname, 'public', 'descubrimiento.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html')));
app.get('/admin/productos', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'productos.html')));
app.get('/admin/leads', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'leads.html')));
app.get('/admin/ai', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'ai.html')));
// ── 404 ──────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint no encontrado' });
  }
  res.status(404).send('<h1 style="font-family:sans-serif;text-align:center;margin-top:10vh">404 — Página no encontrada</h1><p style="text-align:center"><a href="/">Volver al inicio</a></p>');
});

// ── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(500).json({ error: 'Error interno del servidor' });
});

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ Bon Fragance API corriendo en puerto ${PORT}`);
});
