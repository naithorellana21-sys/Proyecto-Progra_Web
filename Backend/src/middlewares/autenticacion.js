const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const ErrorApp = require('../utils/ErrorApp');

const autenticar = async (req, res, next) => {
  try {
    const cabecera = req.headers.authorization;

    if (!cabecera || !cabecera.startsWith('Bearer ')) {
      throw new ErrorApp('Debes iniciar sesión', 401);
    }

    const token = cabecera.split(' ')[1];
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const usuario = await Usuario.findById(payload.id);
    if (!usuario || usuario.estado !== 'activo') {
      throw new ErrorApp('Sesión no válida', 401);
    }

    req.usuario = usuario;
    next();
  } catch (error) {
    next(error);
  }
};

const autorizarRoles = (...rolesPermitidos) => (req, res, next) => {
  if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
    return next(new ErrorApp('No tienes permiso para esta acción', 403));
  }
  next();
};

module.exports = { autenticar, autorizarRoles };