-- Ejecutar en Supabase: SQL Editor -> New query -> Run

CREATE TABLE IF NOT EXISTS categorias (
    slug VARCHAR(30) PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'cliente'
        CHECK (rol IN ('cliente', 'artesano')),
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS productos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL,
    descripcion VARCHAR(255),
    categoria VARCHAR(30) NOT NULL REFERENCES categorias(slug),
    precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
    artesano_id INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria);
CREATE INDEX IF NOT EXISTS idx_productos_artesano ON productos(artesano_id);

INSERT INTO categorias (slug, nombre) VALUES
    ('alfareria', 'Alfarería'),
    ('ceramica', 'Cerámica'),
    ('ebanisteria', 'Ebanistería'),
    ('hilados-tejidos', 'Hilados y tejidos'),
    ('muebleria-rustica', 'Mueblería rústica')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO productos (nombre, descripcion, categoria, precio, artesano_id)
SELECT * FROM (VALUES
    ('Olla de barro cocido', 'Olla tradicional para cocina a leña', 'alfareria', 45::NUMERIC(10,2), NULL::INTEGER),
    ('Jarrón de cerámica esmaltada', 'Esmaltado a mano, acabado brillante', 'ceramica', 120::NUMERIC(10,2), NULL::INTEGER),
    ('Cofre de cedro tallado', 'Tallado a mano con tapa abisagrada', 'ebanisteria', 150::NUMERIC(10,2), NULL::INTEGER),
    ('Chompa de alpaca tejida a mano', 'Hilo de alpaca teñido con tintes naturales', 'hilados-tejidos', 180::NUMERIC(10,2), NULL::INTEGER),
    ('Banca de madera rústica', 'Banca de tres plazas en madera maciza', 'muebleria-rustica', 260::NUMERIC(10,2), NULL::INTEGER),
    ('Set de platos pintados a mano', 'Seis platos con motivos andinos', 'ceramica', 95::NUMERIC(10,2), NULL::INTEGER)
) AS muestra(nombre, descripcion, categoria, precio, artesano_id)
WHERE NOT EXISTS (SELECT 1 FROM productos);

ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura pública de categorías" ON categorias;
CREATE POLICY "Lectura pública de categorías"
ON categorias FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Lectura pública de productos" ON productos;
CREATE POLICY "Lectura pública de productos"
ON productos FOR SELECT
TO anon, authenticated
USING (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON categorias, productos TO anon, authenticated;
