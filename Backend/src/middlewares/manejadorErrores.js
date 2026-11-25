const ErrorApp = require('../utils/ErrorApp');

const noEncontrada = (req, res, next) => {
  next(new ErrorApp(`Ruta no encontrada: ${req.method} ${req.originalUrl}`, 404));
};

const manejadorErrores = (error, req, res, next) => {
  let codigo = error.codigoHttp || 500;
  let mensaje = error.message;

  if (error.name === 'ValidationError') {
    codigo = 400;
    mensaje = Object.values(error.errors).map((e) => e.message).join('. ');
  } else if (error.code === 11000) {
    codigo = 409;
    const campo = Object.keys(error.keyPattern || {})[0];
    mensaje = `Ya existe un registro con ese valor de ${campo}`;
  } else if (error.name === 'CastError') {
    codigo = 400;
    mensaje = 'Identificador no válido';
  } else if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    codigo = 401;
    mensaje = 'Sesión no válida o expirada';
  }

  if (codigo >= 500) {
    console.error(error);
    mensaje = 'Error interno del servidor';
  }

  res.status(codigo).json({ exito: false, mensaje });
};

module.exports = { noEncontrada, manejadorErrores };