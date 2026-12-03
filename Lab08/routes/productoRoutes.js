// routes/productoRoutes.js - CRUD de artesanías (/api/productos)
const express = require('express');
const router = express.Router();
const productoController = require('../controllers/productoController');
const authMiddleware = require('../middlewares/authMiddleware');
const requireRol = require('../middlewares/roleMiddleware');

// Lectura pública
router.get('/', productoController.getAllProductos);
router.get('/:id', productoController.getProductoById);

// Escritura: primero autenticación (401) y luego autorización por rol (403)
router.post('/', authMiddleware, requireRol('artesano'), productoController.createProducto);
router.put('/:id', authMiddleware, requireRol('artesano'), productoController.updateProducto);
router.delete('/:id', authMiddleware, requireRol('artesano'), productoController.deleteProducto);

module.exports = router;
