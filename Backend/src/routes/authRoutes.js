const express = require('express');
const { registro, login, me } = require('../controllers/authController');
const { autenticar } = require('../middlewares/autenticacion');
const envolver = require('../utils/envolver');

const router = express.Router();

router.post('/registro', envolver(registro));
router.post('/login', envolver(login));
router.get('/me', autenticar, envolver(me));

module.exports = router;