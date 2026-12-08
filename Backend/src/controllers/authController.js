const authService = require('../services/authService');

const registro = async (req, res) => {
  const { usuario, token } = await authService.registrar(req.body);
  res.status(201).json({ exito: true, usuario, token });
};

const login = async (req, res) => {
  const { usuario, token } = await authService.iniciarSesion(req.body);
  res.status(200).json({ exito: true, usuario, token });
};

const me = async (req, res) => {
  const usuario = await authService.poblar(req.usuario);
  res.status(200).json({ exito: true, usuario });
};

const actualizarMe = async (req, res) => {
  const usuario = await authService.actualizarPerfil(req.usuario, req.body);
  res.status(200).json({ exito: true, usuario });
};

module.exports = { registro, login, me, actualizarMe };