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
  const { nombres, apellidos, correo, numeroCuenta, carreraId, contrasena } = datos || {};

  if (!nombres || !apellidos || !correo || !numeroCuenta || !carreraId || !contrasena) {
    throw new ErrorApp('Todos los campos son obligatorios', 400);
  }

  const correoLimpio = String(correo).toLowerCase().trim();
  if (!/^\S+@\S+\.\S+$/.test(correoLimpio)) {
    throw new ErrorApp('El correo no tiene un formato válido', 400);
  }

  if (String(contrasena).length < 8) {
    throw new ErrorApp('La contraseña debe tener al menos 8 caracteres', 400);
  }

  const carrera = await Carrera.findById(carreraId);
  if (!carrera || carrera.estado !== 'activo') {
    throw new ErrorApp('La carrera seleccionada no existe o no está activa', 400);
  }

  const contrasenaHash = await bcrypt.hash(String(contrasena), 10);

  const usuario = await Usuario.create({
    nombres,
    apellidos,
    correo: correoLimpio,
    numeroCuenta,
    carreraId,
    contrasenaHash,
    rol: 'estudiante'
  });

  return { usuario, token: generarToken(usuario) };
};

const iniciarSesion = async ({ correo, contrasena } = {}) => {
  if (!correo || !contrasena) {
    throw new ErrorApp('Correo y contraseña son obligatorios', 400);
  }

  const usuario = await Usuario.findOne({ correo: String(correo).toLowerCase().trim() });
  const coincide = usuario && await bcrypt.compare(String(contrasena), usuario.contrasenaHash);

  if (!coincide) {
    throw new ErrorApp('Credenciales incorrectas', 401);
  }

  if (usuario.estado !== 'activo') {
    throw new ErrorApp('Tu cuenta está inactiva', 403);
  }

  return { usuario, token: generarToken(usuario) };
};

const poblar = (usuario) =>
  usuario.populate([
    { path: 'carreraId', select: 'nombre codigo' },
    { path: 'asignaturasAprobadasIds', select: 'codigo nombre creditos' }
  ]);

const actualizarPerfil = async (usuario, { nombres, apellidos } = {}) => {
  if (!nombres || String(nombres).trim().length < 2 || !apellidos || String(apellidos).trim().length < 2) {
    throw new ErrorApp('Los nombres y apellidos son obligatorios', 400);
  }

  usuario.nombres = String(nombres).trim();
  usuario.apellidos = String(apellidos).trim();
  await usuario.save();

  return poblar(usuario);
};

module.exports = { registrar, iniciarSesion, actualizarPerfil, poblar };