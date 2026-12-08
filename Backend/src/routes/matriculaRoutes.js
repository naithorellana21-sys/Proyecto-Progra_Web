const express = require('express');
const matricula = require('../controllers/matriculaController');
const { autenticar, autorizarRoles } = require('../middlewares/autenticacion');
const envolver = require('../utils/envolver');

const router = express.Router();

router.use(autenticar, autorizarRoles('estudiante'));

router.get('/me', envolver(matricula.miMatricula));
router.get('/me/historial', envolver(matricula.historial));
router.get('/me/ventana', envolver(matricula.miVentana));
router.post('/validar', envolver(matricula.validar));
router.post('/', envolver(matricula.confirmar));
router.post('/:id/retiro', envolver(matricula.retirar));
router.get('/:id/comprobante', envolver(matricula.comprobante));

module.exports = router;