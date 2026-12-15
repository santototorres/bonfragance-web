/**
 * Admin auth middleware
 * Checks for a valid Bearer token in the Authorization header.
 * Set ADMIN_TOKEN in .env to a long random string.
 */
function adminAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Acceso no autorizado.' });
  }

  const token = authHeader.split(' ')[1];
  const validToken = process.env.ADMIN_TOKEN;

  if (!validToken) {
    console.error('[Auth] ADMIN_TOKEN not set in environment variables!');
    return res.status(500).json({ error: 'Configuración de seguridad incompleta.' });
  }

  if (token !== validToken) {
    return res.status(403).json({ error: 'Token inválido.' });
  }

  next();
}

module.exports = { adminAuth };
