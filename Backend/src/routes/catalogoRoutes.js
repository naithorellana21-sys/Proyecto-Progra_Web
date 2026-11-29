const express = require('express');
const { listarAsignaturas, listarSecciones } = require('../controllers/catalogoController');
const { autenticar } = require('../middlewares/autenticacion');
const envolver = require('../utils/envolver');

const router = express.Router();

router.get('/asignaturas', autenticar, envolver(listarAsignaturas));
router.get('/secciones', autenticar, envolver(listarSecciones));

module.exports = router;