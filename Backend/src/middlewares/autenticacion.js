const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const ErrorApp = require('../utils/ErrorApp');

const autenticar = async (req, res, next) => {
  try {
    // 1. Leer req.headers.authorization; debe empezar con 'Bearer '
    //    Si no, throw new ErrorApp('Debes iniciar sesión', 401)
    // 2. Sacar el token (lo que va después de 'Bearer ')
    // 3. jwt.verify(token, process.env.JWT_SECRET) devuelve el payload
    // 4. Buscar el usuario con Usuario.findById(payload.id)
    // 5. Si no existe o su estado no es 'activo', error 401
    // 6. Guardarlo en req.usuario y llamar next()
  } catch (error) {
    next(error);
  }
};

const autorizarRoles = (...rolesPermitidos) => (req, res, next) => {
  // Si req.usuario.rol no está en rolesPermitidos:
  //   return next(new ErrorApp('No tienes permiso para esta acción', 403))
  // Si sí está, next()
};

module.exports = { autenticar, autorizarRoles };