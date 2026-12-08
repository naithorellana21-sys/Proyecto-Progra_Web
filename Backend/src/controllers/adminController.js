const asignaturaService = require('../services/asignaturaService');
const seccionService = require('../services/seccionService');
const periodoService = require('../services/periodoService');
const estudianteService = require('../services/estudianteService');
const ventanaService = require('../services/ventanaService');

const listarAsignaturas = async (req, res) => {
  const asignaturas = await asignaturaService.listar(req.query, true);
  res.status(200).json({ exito: true, asignaturas });
};

const crearAsignatura = async (req, res) => {
  const asignatura = await asignaturaService.crear(req.body);
  res.status(201).json({ exito: true, asignatura });
};

const actualizarAsignatura = async (req, res) => {
  const asignatura = await asignaturaService.actualizar(req.params.id, req.body);
  res.status(200).json({ exito: true, asignatura });
};

const estadoAsignatura = async (req, res) => {
  const asignatura = await asignaturaService.cambiarEstado(req.params.id, req.body?.estado);
  res.status(200).json({ exito: true, asignatura });
};

const listarSecciones = async (req, res) => {
  const secciones = await seccionService.listar(req.query, true);
  res.status(200).json({ exito: true, secciones });
};

const crearSeccion = async (req, res) => {
  const seccion = await seccionService.crear(req.body);
  res.status(201).json({ exito: true, seccion });
};

const actualizarSeccion = async (req, res) => {
  const seccion = await seccionService.actualizar(req.params.id, req.body);
  res.status(200).json({ exito: true, seccion });
};

const estadoSeccion = async (req, res) => {
  const seccion = await seccionService.cambiarEstado(req.params.id, req.body?.estado);
  res.status(200).json({ exito: true, seccion });
};

const listarPeriodos = async (req, res) => {
  const periodos = await periodoService.listar();
  res.status(200).json({ exito: true, periodos });
};

const crearPeriodo = async (req, res) => {
  const periodo = await periodoService.crear(req.body);
  res.status(201).json({ exito: true, periodo });
};

const actualizarPeriodo = async (req, res) => {
  const periodo = await periodoService.actualizar(req.params.id, req.body);
  res.status(200).json({ exito: true, periodo });
};

const estadoPeriodo = async (req, res) => {
  const periodo = await periodoService.cambiarEstado(req.params.id, req.body?.estado);
  res.status(200).json({ exito: true, periodo });
};

const listarVentanas = async (req, res) => {
  const ventanas = await ventanaService.listar(req.query);
  res.status(200).json({ exito: true, ventanas });
};

const crearVentana = async (req, res) => {
  const ventana = await ventanaService.crear(req.body);
  res.status(201).json({ exito: true, ventana });
};

const actualizarVentana = async (req, res) => {
  const ventana = await ventanaService.actualizar(req.params.id, req.body);
  res.status(200).json({ exito: true, ventana });
};

const estadoVentana = async (req, res) => {
  const ventana = await ventanaService.cambiarEstado(req.params.id, req.body?.estado);
  res.status(200).json({ exito: true, ventana });
};

const eliminarVentana = async (req, res) => {
  await ventanaService.eliminar(req.params.id);
  res.status(200).json({ exito: true, mensaje: 'Ventana eliminada' });
};

const asignarIndice = async (req, res) => {
  const estudiante = await estudianteService.asignarIndice(req.params.id, req.body?.indice);
  res.status(200).json({ exito: true, estudiante });
};

const reporteSecciones = async (req, res) => {
  const reporte = await seccionService.reporteOcupacion(req.query);
  res.status(200).json({ exito: true, reporte });
};

const listarEstudiantes = async (req, res) => {
  const estudiantes = await estudianteService.listar();
  res.status(200).json({ exito: true, estudiantes });
};

module.exports = {
  listarEstudiantes, asignarIndice,
  listarVentanas, crearVentana, actualizarVentana, estadoVentana, eliminarVentana,
  listarAsignaturas, crearAsignatura, actualizarAsignatura, estadoAsignatura,
  listarSecciones, crearSeccion, actualizarSeccion, estadoSeccion,
  listarPeriodos, crearPeriodo, actualizarPeriodo, estadoPeriodo,
  reporteSecciones
};