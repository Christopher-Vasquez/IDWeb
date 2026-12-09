-- sql/schema.sql - Modelo relacional de Artesanías y Artes Manuales (Lab 08)
-- Antes de ejecutar este script, crear la base de datos (una sola vez):
--   psql -U postgres -c "CREATE DATABASE artesanias_db;"
-- Luego:
--   psql -U postgres -d artesanias_db -f sql/schema.sql

DROP TABLE IF EXISTS productos;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS categorias;

-- 1) Categorías del catálogo (tabla de referencia: garantiza integridad referencial)
CREATE TABLE categorias (
    slug   VARCHAR(30) PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL
);

-- 2) Usuarios (migra el arreglo en memoria del Lab 07). Solo se guarda el HASH.
CREATE TABLE usuarios (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    rol           VARCHAR(20)  NOT NULL DEFAULT 'cliente'
                  CHECK (rol IN ('cliente', 'artesano')),
    creado_en     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3) Productos (artesanías). artesano_id es NULL en los productos de muestra.
CREATE TABLE productos (
    id          SERIAL PRIMARY KEY,
    nombre      VARCHAR(80)   NOT NULL,
    descripcion VARCHAR(255),
    categoria   VARCHAR(30)   NOT NULL REFERENCES categorias(slug),
    precio      NUMERIC(10,2) NOT NULL CHECK (precio > 0),
    artesano_id INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
    creado_en   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_productos_categoria ON productos(categoria);
CREATE INDEX idx_productos_artesano  ON productos(artesano_id);

-- Datos iniciales
INSERT INTO categorias (slug, nombre) VALUES
    ('alfareria',         'Alfarería'),
    ('ceramica',          'Cerámica'),
    ('ebanisteria',       'Ebanistería'),
    ('hilados-tejidos',   'Hilados y tejidos'),
    ('muebleria-rustica', 'Mueblería rústica');

INSERT INTO productos (nombre, descripcion, categoria, precio, artesano_id) VALUES
    ('Olla de barro cocido',            'Olla tradicional para cocina a leña',        'alfareria',         45,  NULL),
    ('Jarrón de cerámica esmaltada',    'Esmaltado a mano, acabado brillante',        'ceramica',          120, NULL),
    ('Cofre de cedro tallado',          'Tallado a mano con tapa abisagrada',         'ebanisteria',       150, NULL),
    ('Chompa de alpaca tejida a mano',  'Hilo de alpaca teñido con tintes naturales', 'hilados-tejidos',   180, NULL),
    ('Banca de madera rústica',         'Banca de tres plazas en madera maciza',      'muebleria-rustica', 260, NULL),
    ('Set de platos pintados a mano',   'Seis platos con motivos andinos',            'ceramica',          95,  NULL);
