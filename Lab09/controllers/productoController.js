// controllers/productoController.js - CRUD del catálogo de artesanías (PostgreSQL)
// Todas las consultas son PARAMETRIZADAS ($1, $2, ...): los datos del usuario nunca se concatenan al SQL.
const db = require('../db');

const CATEGORIAS = ['alfareria', 'ceramica', 'ebanisteria', 'hilados-tejidos', 'muebleria-rustica'];

// Lista fija de columnas (constante del código, no viene del cliente).
// precio::float8 -> NUMERIC llega como texto desde pg; así el JSON devuelve un número.
const COLUMNAS = `id, nombre, descripcion, categoria, precio::float8 AS precio,
  artesano_id AS "artesanoId", creado_en AS "creadoEn"`;

// El :id llega como texto; si no es un entero positivo se responde 400 antes de consultar la BD
const leerId = (valor) => {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Valida el body de POST y PUT. Devuelve { error } o { datos } ya limpios.
const validarProducto = (body) => {
  const { nombre, descripcion, categoria, precio } = body || {};

  if (typeof nombre !== 'string' || nombre.trim() === '') {
    return { error: 'El nombre es obligatorio' };
  }
  if (nombre.trim().length > 80) {
    return { error: 'El nombre no puede superar 80 caracteres' };
  }
  if (descripcion !== undefined && descripcion !== null && typeof descripcion !== 'string') {
    return { error: 'La descripción debe ser texto' };
  }
  if (typeof descripcion === 'string' && descripcion.trim().length > 255) {
    return { error: 'La descripción no puede superar 255 caracteres' };
  }
  if (!CATEGORIAS.includes(categoria)) {
    return { error: `La categoría debe ser una de: ${CATEGORIAS.join(', ')}` };
  }
  const numPrecio = Number(precio);
  if (precio === undefined || precio === null || precio === '' || !Number.isFinite(numPrecio) || numPrecio <= 0 || numPrecio > 99999999.99) {
    return { error: 'El precio debe ser un número mayor que 0' };
  }

  return {
    datos: {
      nombre: nombre.trim(),
      descripcion: descripcion && descripcion.trim() !== '' ? descripcion.trim() : null,
      categoria,
      precio: numPrecio
    }
  };
};

// GET /api/productos?categoria=ceramica -> público (no requiere sesión)
exports.getAllProductos = async (req, res, next) => {
  try {
    const { categoria } = req.query;
    let resultado;

    if (categoria !== undefined) {
      if (!CATEGORIAS.includes(categoria)) {
        return res.status(400).json({ status: 'fail', message: `La categoría debe ser una de: ${CATEGORIAS.join(', ')}` });
      }
      resultado = await db.query(`SELECT ${COLUMNAS} FROM productos WHERE categoria = $1 ORDER BY id`, [categoria]);
    } else {
      resultado = await db.query(`SELECT ${COLUMNAS} FROM productos ORDER BY id`);
    }

    res.status(200).json({ status: 'success', results: resultado.rowCount, data: resultado.rows });
  } catch (error) {
    next(error);
  }
};

// GET /api/productos/:id -> público
// GET /api/productos/mios -> piezas del artesano autenticado
exports.getMisProductos = async (req, res, next) => {
  try {
    const resultado = await db.query(
      `SELECT ${COLUMNAS} FROM productos WHERE artesano_id = $1 ORDER BY creado_en DESC`,
      [req.usuario.id]
    );
    res.status(200).json({ status: 'success', data: resultado.rows });
  } catch (error) {
    next(error);
  }
};

exports.getProductoById = async (req, res, next) => {
  try {
    const id = leerId(req.params.id);
    if (id === null) {
      return res.status(400).json({ status: 'fail', message: 'El id debe ser un entero positivo' });
    }

    const resultado = await db.query(`SELECT ${COLUMNAS} FROM productos WHERE id = $1`, [id]);
    if (resultado.rows.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'Producto no encontrado' });
    }

    res.status(200).json({ status: 'success', data: resultado.rows[0] });
  } catch (error) {
    next(error);
  }
};

// POST /api/productos -> solo artesanos autenticados (authMiddleware + requireRol)
exports.createProducto = async (req, res, next) => {
  try {
    const { error, datos } = validarProducto(req.body);
    if (error) return res.status(400).json({ status: 'fail', message: error });

    // El artesano se toma de la SESIÓN, no del body: el cliente no puede publicar a nombre de otro
    const resultado = await db.query(
      `INSERT INTO productos (nombre, descripcion, categoria, precio, artesano_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNAS}`,
      [datos.nombre, datos.descripcion, datos.categoria, datos.precio, req.usuario.id]
    );

    res.status(201).json({ status: 'success', data: resultado.rows[0] });
  } catch (error) {
    next(error);
  }
};

// PUT /api/productos/:id -> solo el artesano dueño de la pieza
exports.updateProducto = async (req, res, next) => {
  try {
    const id = leerId(req.params.id);
    if (id === null) {
      return res.status(400).json({ status: 'fail', message: 'El id debe ser un entero positivo' });
    }
    const { error, datos } = validarProducto(req.body);
    if (error) return res.status(400).json({ status: 'fail', message: error });

    const existente = await db.query('SELECT artesano_id AS "artesanoId" FROM productos WHERE id = $1', [id]);
    if (existente.rows.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'Producto no encontrado' });
    }
    // Autorización a nivel de recurso: un artesano no puede editar piezas de otro (ni las de muestra)
    if (existente.rows[0].artesanoId !== req.usuario.id) {
      return res.status(403).json({ status: 'fail', message: 'Solo puedes modificar tus propias artesanías' });
    }

    // AND artesano_id = $6 refuerza la regla dentro de la propia sentencia SQL
    const resultado = await db.query(
      `UPDATE productos SET nombre = $1, descripcion = $2, categoria = $3, precio = $4
       WHERE id = $5 AND artesano_id = $6 RETURNING ${COLUMNAS}`,
      [datos.nombre, datos.descripcion, datos.categoria, datos.precio, id, req.usuario.id]
    );
    if (resultado.rows.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'Producto no encontrado' });
    }

    res.status(200).json({ status: 'success', data: resultado.rows[0] });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/productos/:id -> solo el artesano dueño de la pieza
exports.deleteProducto = async (req, res, next) => {
  try {
    const id = leerId(req.params.id);
    if (id === null) {
      return res.status(400).json({ status: 'fail', message: 'El id debe ser un entero positivo' });
    }

    const existente = await db.query('SELECT artesano_id AS "artesanoId" FROM productos WHERE id = $1', [id]);
    if (existente.rows.length === 0) {
      return res.status(404).json({ status: 'fail', message: 'Producto no encontrado' });
    }
    if (existente.rows[0].artesanoId !== req.usuario.id) {
      return res.status(403).json({ status: 'fail', message: 'Solo puedes eliminar tus propias artesanías' });
    }

    await db.query('DELETE FROM productos WHERE id = $1 AND artesano_id = $2', [id, req.usuario.id]);

    // Se responde 200 con JSON (no 204) para que el cliente siempre pueda leer la respuesta
    res.status(200).json({ status: 'success', message: 'Artesanía eliminada correctamente' });
  } catch (error) {
    next(error);
  }
};
