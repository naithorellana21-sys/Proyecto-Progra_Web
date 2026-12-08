const API_URL = 'http://localhost:3000/api';

const Api = (() => {
  'use strict';

  const guardarSesion = (token, usuario) => {
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', JSON.stringify(usuario));
  };
  const token = () => localStorage.getItem('token');
  const usuarioGuardado = () => {
    try { return JSON.parse(localStorage.getItem('usuario')); } catch (e) { return null; }
  };
  const cerrarSesion = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
  };

  const exigirSesion = (rol) => {
    const usuario = usuarioGuardado();
    if (!token() || !usuario) {
      window.location.href = 'login.html';
      return false;
    }
    if (rol && usuario.rol !== rol) {
      window.location.href = usuario.rol === 'administrador' ? 'admin.html' : 'dashboard.html';
      return false;
    }
    return true;
  };

  const llamar = async (ruta, { metodo = 'GET', cuerpo, publica = false } = {}) => {
    const cabeceras = { 'Content-Type': 'application/json' };
    if (!publica && token()) cabeceras.Authorization = `Bearer ${token()}`;

    let respuesta;
    try {
      respuesta = await fetch(`${API_URL}${ruta}`, {
        method: metodo,
        headers: cabeceras,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined
      });
    } catch (error) {
      throw new Error('No se pudo conectar con el servidor. Verifica que el backend este encendido.');
    }

    const datos = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
      if (respuesta.status === 401 && !publica) {
        cerrarSesion();
        window.location.href = 'login.html';
      }
      throw new Error(datos.mensaje || 'Ocurrio un error inesperado');
    }
    return datos;
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const fmtFecha = (f) => (f
    ? new Date(f).toLocaleDateString('es-HN', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '')
    : '—');
  const fmtHora = (f) => (f
    ? new Date(f).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit', hour12: false })
    : '');
  const fmtFechaHora = (f) => (f ? `${fmtFecha(f)}, ${fmtHora(f)}` : '—');

  const ORDEN_DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const ABREV_DIAS = { lunes: 'Lun', martes: 'Mar', miercoles: 'Mié', jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb' };

  const unirDias = (dias) => {
    const nombres = dias.map((d, i) => (i === 0 ? ABREV_DIAS[d] : ABREV_DIAS[d].toLowerCase()));
    if (nombres.length <= 1) return nombres.join('');
    return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
  };

  const formatearHorario = (horario = []) => {
    const grupos = new Map();
    [...horario]
      .sort((a, b) => ORDEN_DIAS.indexOf(a.dia) - ORDEN_DIAS.indexOf(b.dia))
      .forEach((b) => {
        const clave = `${b.horaInicio}–${b.horaFin}`;
        if (!grupos.has(clave)) grupos.set(clave, []);
        grupos.get(clave).push(b.dia);
      });
    return [...grupos.entries()].map(([horas, dias]) => `${unirDias(dias)} · ${horas}`).join('; ');
  };

  const TANDAS = { manana: 'Mañana', tarde: 'Tarde', personalizada: 'Horario especial' };
  const MOMENTOS = {
    pendiente: ['pill-info', 'Pendiente'],
    abierta: ['pill-ok', 'Abierta'],
    finalizada: ['pill-muted', 'Finalizada']
  };

  const fmtDiaTexto = (texto) => fmtFecha(`${texto}T12:00:00`);

  const describirVentana = (r) => {
    const v = r.ventana;
    switch (r.estado) {
      case 'abierta':
        return {
          abierta: true,
          pill: ['pill-ok', 'Ventana abierta'],
          aviso: 'ok',
          titulo: 'Tu ventana de matrícula está abierta.',
          detalle: `Puedes matricular hasta el ${fmtFechaHora(v.fin)}.`
        };
      case 'pendiente':
        return {
          abierta: false,
          pill: ['pill-info', 'Ventana pendiente'],
          aviso: 'info',
          titulo: `Tu ventana de matrícula abre el ${fmtFecha(v.inicio)} a las ${fmtHora(v.inicio)}.`,
          detalle: `Podrás matricular hasta el ${fmtFechaHora(v.fin)}.`
        };
      case 'finalizada':
        return {
          abierta: false,
          pill: ['pill-muted', 'Ventana finalizada'],
          aviso: 'bad',
          titulo: 'Tu ventana de matrícula ya terminó.',
          detalle: `Terminó el ${fmtFechaHora(v.fin)}. Comunícate con el administrador académico si necesitas matricular.`
        };
      case 'sin_ventana':
        return {
          abierta: false,
          pill: ['pill-bad', 'Sin ventana'],
          aviso: 'bad',
          titulo: 'No tienes una ventana de matrícula asignada.',
          detalle: `Tu índice (${r.indice}) no está dentro de ninguna ventana activa. Comunícate con el administrador académico.`
        };
      default:
        return {
          abierta: false,
          pill: ['pill-muted', 'Sin período'],
          aviso: 'info',
          titulo: 'No hay un período de matrícula abierto.',
          detalle: ''
        };
    }
  };

  const pintarTopbar = (usuario, periodo) => {
    const poner = (id, texto) => {
      const el = document.getElementById(id);
      if (el) el.textContent = texto;
    };
    poner('topCarrera', usuario.carreraId && usuario.carreraId.nombre ? usuario.carreraId.nombre : '—');
    poner('topNombre', `${usuario.nombres} ${usuario.apellidos}`);
    poner('topCuenta', `Cuenta ${usuario.numeroCuenta}`);
    poner('topAvatar', usuario.nombres.charAt(0).toUpperCase());
    poner('topPeriodo', periodo ? periodo.nombre : 'Sin período abierto');
  };

  document.querySelectorAll('.sidebar-footer a').forEach((enlace) => {
    enlace.addEventListener('click', cerrarSesion);
  });

  return {
    guardarSesion, token, usuarioGuardado, cerrarSesion, exigirSesion, llamar,
    esc, fmtFecha, fmtHora, fmtFechaHora, fmtDiaTexto, formatearHorario, ORDEN_DIAS, ABREV_DIAS,
    TANDAS, MOMENTOS, describirVentana, pintarTopbar
  };
})();
