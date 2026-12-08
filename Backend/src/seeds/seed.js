require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Carrera = require('../models/Carrera');
const Usuario = require('../models/Usuario');
const Asignatura = require('../models/Asignatura');
const Periodo = require('../models/Periodo');
const Seccion = require('../models/Seccion');
const VentanaMatricula = require('../models/VentanaMatricula');
const { aFechaLocal, partesLocales } = require('../utils/zonaHoraria');
const Matricula = require('../models/Matricula');
const EventoMatricula = require('../models/EventoMatricula');

const enDias = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const sembrar = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Conectado a MongoDB');

  await Promise.all([
    EventoMatricula.deleteMany({}),
    Matricula.deleteMany({}),
    VentanaMatricula.deleteMany({}),
    Seccion.deleteMany({}),
    Periodo.deleteMany({}),
    Asignatura.deleteMany({}),
    Usuario.deleteMany({}),
    Carrera.deleteMany({})
  ]);

  const carrera = await Carrera.create({
    nombre: 'Ingeniería en Sistemas',
    codigo: 'IS',
    descripcion: 'Carrera de prueba para la demostración'
  });

  const mat101 = await Asignatura.create({ codigo: 'MAT-101', nombre: 'Matemática I', creditos: 4, carreraId: carrera._id });
  const prg101 = await Asignatura.create({ codigo: 'PRG-101', nombre: 'Programación I', creditos: 4, carreraId: carrera._id });
  const prg201 = await Asignatura.create({ codigo: 'PRG-201', nombre: 'Programación II', creditos: 4, prerrequisitosIds: [prg101._id], carreraId: carrera._id });
  const bd201 = await Asignatura.create({ codigo: 'BD-201', nombre: 'Bases de Datos I', creditos: 4, prerrequisitosIds: [prg201._id], carreraId: carrera._id });
  const red101 = await Asignatura.create({ codigo: 'RED-101', nombre: 'Redes I', creditos: 3, carreraId: carrera._id });
  const fis101 = await Asignatura.create({ codigo: 'FIS-101', nombre: 'Física I', creditos: 4, carreraId: carrera._id });

  const periodo = await Periodo.create({
    nombre: 'Período 2027-I',
    fechaInicio: enDias(7),
    inicioMatricula: enDias(-1),
    finMatricula: enDias(30),
    fechaLimiteRetiro: enDias(45),
    maxCreditos: 18,
    estado: 'abierto'
  });

  const crearSeccion = (asignatura, codigoSeccion, docente, horario, aula, cupoMaximo, matriculados = 0) =>
    Seccion.create({
      asignaturaId: asignatura._id,
      periodoId: periodo._id,
      codigoSeccion,
      docente,
      horario,
      aula,
      cupoMaximo,
      matriculados
    });

  await crearSeccion(mat101, '01', 'Ana Morales', [
    { dia: 'lunes', horaInicio: '08:00', horaFin: '10:00' },
    { dia: 'miercoles', horaInicio: '08:00', horaFin: '10:00' }
  ], 'A-101', 30);

  await crearSeccion(prg101, '01', 'Carlos Pineda', [
    { dia: 'lunes', horaInicio: '10:00', horaFin: '12:00' },
    { dia: 'miercoles', horaInicio: '10:00', horaFin: '12:00' }
  ], 'LAB-1', 25);

  await crearSeccion(prg101, '02', 'Carlos Pineda', [
    { dia: 'martes', horaInicio: '14:00', horaFin: '16:00' },
    { dia: 'jueves', horaInicio: '14:00', horaFin: '16:00' }
  ], 'LAB-1', 25);

  await crearSeccion(prg201, '01', 'Laura Mejía', [
    { dia: 'martes', horaInicio: '08:00', horaFin: '10:00' },
    { dia: 'jueves', horaInicio: '08:00', horaFin: '10:00' }
  ], 'LAB-2', 25);

  await crearSeccion(bd201, '01', 'Roberto Castillo', [
    { dia: 'viernes', horaInicio: '08:00', horaFin: '12:00' }
  ], 'LAB-2', 25);

  await crearSeccion(red101, '01', 'Marta Ordóñez', [
    { dia: 'lunes', horaInicio: '08:00', horaFin: '10:00' }
  ], 'B-203', 25);

  await crearSeccion(fis101, '01', 'Jorge Rivera', [
    { dia: 'martes', horaInicio: '10:00', horaFin: '12:00' },
    { dia: 'jueves', horaInicio: '10:00', horaFin: '12:00' }
  ], 'A-204', 1, 1);

  const crearVentana = (indiceMinimo, indiceMaximo, inicio, fin) =>
    VentanaMatricula.create({ periodoId: periodo._id, indiceMinimo, indiceMaximo, inicio, fin });

  const diaLocal = (n) => partesLocales(new Date(Date.now() + n * 24 * 60 * 60 * 1000)).fecha;

  await crearVentana(90, 100, aFechaLocal(diaLocal(-1), '00:00:00'), aFechaLocal(diaLocal(-1), '23:59:59'));
  await crearVentana(75, 89.99, aFechaLocal(diaLocal(0), '00:00:00'), aFechaLocal(diaLocal(2), '23:59:59'));
  await crearVentana(0, 74.99, aFechaLocal(diaLocal(3), '09:00:00'), aFechaLocal(diaLocal(3), '23:59:59'));

  await Usuario.create({
    nombres: 'Administrador',
    apellidos: 'Académico',
    correo: 'admin@matricula.edu',
    numeroCuenta: 'ADM-0001',
    contrasenaHash: await bcrypt.hash('Admin123', 10),
    carreraId: carrera._id,
    rol: 'administrador'
  });

  await Usuario.create({
    nombres: 'Estudiante',
    apellidos: 'De Prueba',
    correo: 'estudiante@matricula.edu',
    numeroCuenta: '20260001',
    contrasenaHash: await bcrypt.hash('Estudiante123', 10),
    carreraId: carrera._id,
    rol: 'estudiante',
    indice: 85,
    asignaturasAprobadasIds: [prg101._id]
  });

  console.log('Datos de prueba creados');
  await mongoose.disconnect();
};

sembrar().catch(async (error) => {
  console.error('Error al sembrar datos:', error.message);
  await mongoose.disconnect();
  process.exit(1);
});