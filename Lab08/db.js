// db.js - Pool de conexiones a PostgreSQL (credenciales desde .env)
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 5432,
  max: 10 // máximo de conexiones reutilizables simultáneas
});

// Un error en una conexión inactiva del pool no debe tumbar el servidor
pool.on('error', (err) => console.error('[DB] Error en el pool:', err.message));

module.exports = {
  // Siempre se llama como query(texto, [parametros]): los valores viajan separados del SQL
  query: (text, params) => pool.query(text, params)
};
