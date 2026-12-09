// app.js - Artesanías Full Stack (Lab 09: Integración, Pruebas y Despliegue)
require('dotenv').config({ quiet: true });

const path = require('path');
const express = require('express');
const session = require('express-session');
const db = require('./db');
const authRoutes = require('./routes/authRoutes');
const perfilRoutes = require('./routes/perfilRoutes');
const productoRoutes = require('./routes/productoRoutes');
const logger = require('./middlewares/logger');
const errorHandler = require('./middlewares/errorHandler');

if (!process.env.SESSION_SECRET) {
  console.error('Falta SESSION_SECRET. Copia .env.example a .env y vuelve a ejecutar.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Detrás de proxy (Render, Railway, etc.) para que secure cookies y req.ip funcionen
if (isProd) {
  app.set('trust proxy', 1);
}

app.disable('x-powered-by');

// Archivos estáticos (HTML, CSS, JS del frontend)
app.use(express.static(path.join(__dirname, 'public')));

app.use(logger);
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax', // 'none' + secure permite cookies cross-site si hace falta
    secure: isProd,                    // Solo HTTPS en producción
    maxAge: 1000 * 60 * 60             // 1 hora
  }
}));

// API
app.use('/api/auth', authRoutes);
app.use('/api/perfil', perfilRoutes);
app.use('/api/productos', productoRoutes);

// 404 de API
app.use('/api', (req, res) => {
  res.status(404).json({ status: 'fail', message: `La ruta ${req.originalUrl} no existe` });
});

// 404 de páginas: redirige al catálogo (Express 5 no acepta app.get('*'))
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use(errorHandler);

// Verificar conexión a PostgreSQL y arrancar
db.query('SELECT NOW()')
  .then(() => {
    console.log('Conexión a PostgreSQL correcta');
    app.listen(PORT, () => {
      console.log(`Artesanías Full Stack en http://localhost:${PORT}`);
      console.log(`  Login/Registro : http://localhost:${PORT}/login.html`);
      console.log(`  Catálogo       : http://localhost:${PORT}/`);
    });
  })
  .catch((err) => {
    console.error('No se pudo conectar a PostgreSQL. Revisa DATABASE_URL o las variables DB_* del .env:', err.message);
    process.exit(1);
  });
