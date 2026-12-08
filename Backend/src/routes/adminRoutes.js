const express = require('express');
const admin = require('../controllers/adminController');
const { autenticar, autorizarRoles } = require('../middlewares/autenticacion');
const envolver = require('../utils/envolver');

const router = express.Router();

router.use(autenticar, autorizarRoles('administrador'));

router.get('/asignaturas', envolver(admin.listarAsignaturas));
router.post('/asignaturas', envolver(admin.crearAsignatura));
router.put('/asignaturas/:id', envolver(admin.actualizarAsignatura));
router.patch('/asignaturas/:id/estado', envolver(admin.estadoAsignatura));

router.get('/secciones', envolver(admin.listarSecciones));
router.post('/secciones', envolver(admin.crearSeccion));
router.put('/secciones/:id', envolver(admin.actualizarSeccion));
router.patch('/secciones/:id/estado', envolver(admin.estadoSeccion));

router.get('/periodos', envolver(admin.listarPeriodos));
router.post('/periodos', envolver(admin.crearPeriodo));
router.put('/periodos/:id', envolver(admin.actualizarPeriodo));
router.patch('/periodos/:id/estado', envolver(admin.estadoPeriodo));

router.get('/ventanas', envolver(admin.listarVentanas));
router.post('/ventanas', envolver(admin.crearVentana));
router.put('/ventanas/:id', envolver(admin.actualizarVentana));
router.patch('/ventanas/:id/estado', envolver(admin.estadoVentana));
router.delete('/ventanas/:id', envolver(admin.eliminarVentana));

router.get('/estudiantes', envolver(admin.listarEstudiantes));
router.patch('/estudiantes/:id/indice', envolver(admin.asignarIndice));

router.get('/reportes/secciones', envolver(admin.reporteSecciones));

module.exports = router;