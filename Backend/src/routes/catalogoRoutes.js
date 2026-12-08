const express = require('express');
const { listarAsignaturas, listarSecciones, listarCarreras, periodoActual } = require('../controllers/catalogoController');
const { autenticar } = require('../middlewares/autenticacion');
const envolver = require('../utils/envolver');

const router = express.Router();

// Las carreras son públicas porque el registro las necesita antes de iniciar sesión
router.get('/carreras', envolver(listarCarreras));
router.get('/periodo-actual', autenticar, envolver(periodoActual));
router.get('/asignaturas', autenticar, envolver(listarAsignaturas));
router.get('/secciones', autenticar, envolver(listarSecciones));

module.exports = router;