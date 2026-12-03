// middlewares/authMiddleware.js - AUTENTICACIÓN: ¿quién eres?
// Verifica que exista req.session.userId; si no, interrumpe el flujo con 401 Unauthorized.
const db = require('../db');

const authMiddleware = async (req, res, next) => {
  try {
    if (req.session && req.session.userId) {
      const resultado = await db.query(
        'SELECT id, email, rol, creado_en AS "creadoEn" FROM usuarios WHERE id = $1',
        [req.session.userId]
      );
      if (resultado.rows.length > 0) {
        req.usuario = resultado.rows[0]; // queda disponible para los siguientes middlewares y controladores
        return next();
      }
    }
    return res.status(401).json({ status: 'fail', message: 'Acceso no autorizado: inicia sesión primero' });
  } catch (error) {
    next(error);
  }
};

module.exports = authMiddleware;
