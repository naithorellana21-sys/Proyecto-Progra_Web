const matriculaService = require('../services/matriculaService');
const ventanaService = require('../services/ventanaService');

const miMatricula = async (req, res) => {
  const matricula = await matriculaService.obtenerMia(req.usuario, req.query);
  res.status(200).json({ exito: true, matricula });
};

const historial = async (req, res) => {
  const movimientos = await matriculaService.historial(req.usuario);
  res.status(200).json({ exito: true, movimientos });
};

const miVentana = async (req, res) => {
  const resultado = await ventanaService.consultarEstudiante(req.usuario);
  res.status(200).json({ exito: true, ...resultado });
};

const validar = async (req, res) => {
  const resultado = await matriculaService.validarSeleccion(req.usuario, req.body?.seccionesIds);
  res.status(200).json({ exito: true, ...resultado });
};

const confirmar = async (req, res) => {
  const matricula = await matriculaService.confirmar(req.usuario, req.body?.seccionesIds);
  res.status(201).json({ exito: true, mensaje: 'Matrícula confirmada', matricula });
};

const retirar = async (req, res) => {
  const matricula = await matriculaService.retirar(req.usuario, req.params.id, req.body);
  res.status(200).json({ exito: true, mensaje: 'Asignatura retirada', matricula });
};

const comprobante = async (req, res) => {
  const datos = await matriculaService.comprobante(req.usuario, req.params.id);
  res.status(200).json({ exito: true, comprobante: datos });
};

module.exports = { miMatricula, historial, miVentana, validar, confirmar, retirar, comprobante };