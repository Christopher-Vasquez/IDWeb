// db.js - Pool de conexiones a PostgreSQL
// Soporta DATABASE_URL (Render / Railway / Supabase) o variables DB_* separadas (local)
const { Pool } = require('pg');

let config;

const databaseUrl = process.env.DATABASE_URL || process.env.SUPABASE_DATABASE_URL;

if (databaseUrl) {
  // Producción en la nube: una sola URI de conexión
  config = {
    connectionString: databaseUrl,
    ssl: process.env.DB_SSL === 'false'
      ? false
      : { rejectUnauthorized: false },
    max: 10
  };
} else {
  // Desarrollo local: variables individuales
  config = {
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'artesanias_db',
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT) || 5432,
    max: 10
  };
}

const pool = new Pool(config);

pool.on('error', (err) => console.error('[DB] Error en el pool:', err.message));

module.exports = {
  query: (text, params) => pool.query(text, params)
};
