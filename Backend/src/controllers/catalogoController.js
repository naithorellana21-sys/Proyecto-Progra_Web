const asignaturaService = require('../services/asignaturaService');
const seccionService = require('../services/seccionService');
const carreraService = require('../services/carreraService');
const periodoService = require('../services/periodoService');

const listarAsignaturas = async (req, res) => {
  const asignaturas = await asignaturaService.listar(req.query, false);
  res.status(200).json({ exito: true, asignaturas });
};

const listarSecciones = async (req, res) => {
  const secciones = await seccionService.listar(req.query, false);
  res.status(200).json({ exito: true, secciones });
};

const listarCarreras = async (req, res) => {
  const carreras = await carreraService.listarActivas();
  res.status(200).json({ exito: true, carreras });
};

const periodoActual = async (req, res) => {
  const periodo = await periodoService.obtenerAbierto();
  res.status(200).json({ exito: true, periodo });
};

module.exports = { listarAsignaturas, listarSecciones, listarCarreras, periodoActual };