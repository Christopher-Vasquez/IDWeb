// routes/productoRoutes.js - CRUD de artesanías (/api/productos)
const express = require('express');
const router = express.Router();
const productoController = require('../controllers/productoController');
const authMiddleware = require('../middlewares/authMiddleware');
const requireRol = require('../middlewares/roleMiddleware');

// Lectura pública
router.get('/', productoController.getAllProductos);

// Mis piezas (antes de /:id para que "mios" no se interprete como id)
router.get('/mios', authMiddleware, requireRol('artesano'), productoController.getMisProductos);

router.get('/:id', productoController.getProductoById);

// Escritura: autenticación + rol artesano
router.post('/', authMiddleware, requireRol('artesano'), productoController.createProducto);
router.put('/:id', authMiddleware, requireRol('artesano'), productoController.updateProducto);
router.delete('/:id', authMiddleware, requireRol('artesano'), productoController.deleteProducto);

module.exports = router;
