const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const Carrera = require('../models/Carrera');
const ErrorApp = require('../utils/ErrorApp');

const generarToken = (usuario) =>
  jwt.sign(
    { id: usuario._id, rol: usuario.rol },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );

const registrar = async (datos) => {
  // 1. Sacar nombres, apellidos, correo, numeroCuenta, carreraId y contrasena de "datos"
  // 2. Si falta alguno, lanzar: throw new ErrorApp('mensaje', 400)
  // 3. Validar que la contraseña tenga mínimo 8 caracteres
  // 4. Buscar la carrera con Carrera.findById; si no existe o no está activa, error 400
  // 5. Generar el hash: await bcrypt.hash(contrasena, 10)
  // 6. Crear el usuario con Usuario.create({... contrasenaHash, rol: 'estudiante' })
  // 7. Devolver { usuario, token: generarToken(usuario) }
};

const iniciarSesion = async ({ correo, contrasena }) => {
  // 1. Si falta correo o contraseña, error 400
  // 2. Buscar el usuario por correo (en minúsculas y sin espacios)
  // 3. Si no existe, o la contraseña no coincide (bcrypt.compare), error 401
  //    con el MISMO mensaje en ambos casos: 'Credenciales incorrectas'
  // 4. Si usuario.estado no es 'activo', error 403
  // 5. Devolver { usuario, token: generarToken(usuario) }
};

module.exports = { registrar, iniciarSesion };