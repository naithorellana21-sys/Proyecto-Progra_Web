const express = require('express');
const { registro, login, me, actualizarMe } = require('../controllers/authController');
const { autenticar } = require('../middlewares/autenticacion');
const envolver = require('../utils/envolver');

const router = express.Router();

router.post('/registro', envolver(registro));
router.post('/login', envolver(login));
router.get('/me', autenticar, envolver(me));
router.put('/me', autenticar, envolver(actualizarMe));

module.exports = router;