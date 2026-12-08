(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const CLAVE_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

  const feedbackDe = (campo) => campo.closest('.mb-3, .form-check')?.querySelector('.invalid-feedback');

  const marcarError = (campo, mensaje) => {
    campo.classList.add('is-invalid');
    campo.classList.remove('is-valid');
    const fb = feedbackDe(campo);
    if (fb) {
      if (mensaje) fb.textContent = mensaje;
      fb.classList.add('d-block');
    }
    return false;
  };

  const marcarOk = (campo) => {
    campo.classList.remove('is-invalid');
    campo.classList.add('is-valid');
    feedbackDe(campo)?.classList.remove('d-block');
    return true;
  };

  $$('.pw-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = btn.parentElement.querySelector('input');
      const mostrar = input.type === 'password';

      input.type = mostrar ? 'text' : 'password';

      btn.innerHTML = `<i class="bi bi-eye${mostrar ? '' : '-slash'}"></i>`;
      btn.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
    });
  });

  const formLogin = $('#formLogin');
  if (formLogin) {
    const email = $('#email');
    const password = $('#password');
    const alerta = $('#loginAlert');

    formLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      alerta.classList.add('d-none');

      let valido = true;
      const correo = email.value.trim().toLowerCase();

      if (!correo) valido = marcarError(email, 'Ingresa tu correo institucional.');
      else if (!EMAIL_RE.test(correo)) valido = marcarError(email, 'Ingresa un correo válido.');
      else marcarOk(email);

      if (!password.value) valido = marcarError(password, 'Ingresa tu contraseña.');
      else marcarOk(password);

      if (!valido) return;

      const boton = formLogin.querySelector('button[type="submit"]');
      boton.disabled = true;

      try {
        const datos = await Api.llamar('/auth/login', {
          metodo: 'POST',
          publica: true,
          cuerpo: { correo, contrasena: password.value }
        });

        Api.guardarSesion(datos.token, datos.usuario);
        window.location.href = datos.usuario.rol === 'administrador' ? 'admin.html' : 'dashboard.html';
      } catch (error) {
        $('#loginAlertText').textContent = error.message;
        alerta.classList.remove('d-none');
        boton.disabled = false;
      }
    });
  }

  const formRegistro = $('#formRegistro');
  if (formRegistro) {
    const campos = {
      nombres: $('#nombres'),
      apellidos: $('#apellidos'),
      correo: $('#correo'),
      cuenta: $('#cuenta'),
      carrera: $('#carrera'),
      clave: $('#clave'),
      clave2: $('#clave2'),
      terminos: $('#terminos')
    };
    const hintClave = $('#hintClave');
    const hintClaveBase = hintClave.textContent;

    const validadores = {
      nombres: (c) => (c.value.trim().length >= 2 ? marcarOk(c) : marcarError(c, 'Ingresa tus nombres.')),
      apellidos: (c) => (c.value.trim().length >= 2 ? marcarOk(c) : marcarError(c, 'Ingresa tus apellidos.')),
      correo: (c) => {
        const v = c.value.trim().toLowerCase();
        if (!EMAIL_RE.test(v)) return marcarError(c, 'Ingresa un correo institucional válido.');
        return marcarOk(c);
      },
      cuenta: (c) => {
        const v = c.value.trim();
        if (!/^\d{11}$/.test(v)) return marcarError(c, 'El número de cuenta debe tener 11 dígitos.');
        return marcarOk(c);
      },
      carrera: (c) => (c.value ? marcarOk(c) : marcarError(c, 'Selecciona tu carrera.')),
      clave: (c) => {
        const ok = CLAVE_RE.test(c.value);
        hintClave.textContent = ok ? 'Segura · 8 o más caracteres, una letra y un número.' : hintClaveBase;
        hintClave.classList.toggle('ok', ok);
        return ok ? marcarOk(c) : marcarError(c, 'Usa 8 o más caracteres, con al menos una letra y un número.');
      },
      clave2: (c) => (c.value && c.value === campos.clave.value ? marcarOk(c) : marcarError(c, 'Las contraseñas no coinciden.')),
      terminos: (c) => (c.checked ? marcarOk(c) : marcarError(c))
    };

    Object.entries(campos).forEach(([nombre, campo]) => {
      const evento = campo.type === 'checkbox' || campo.tagName === 'SELECT' ? 'change' : 'input';
      campo.addEventListener(evento, () => {
        if (campo.classList.contains('is-invalid') || campo.classList.contains('is-valid')) validadores[nombre](campo);
        if (nombre === 'clave' && campos.clave2.value) validadores.clave2(campos.clave2);
      });

      campo.addEventListener('blur', () => {
        if (campo.type !== 'checkbox' && (campo.value || campo.classList.contains('is-invalid'))) validadores[nombre](campo);
      });
    });

    const mostrarErrorGeneral = (texto) => {
      let aviso = $('#registroAlert');
      if (!aviso) {
        aviso = document.createElement('div');
        aviso.id = 'registroAlert';
        aviso.className = 'notice notice-bad mb-3';
        aviso.setAttribute('role', 'alert');
        aviso.innerHTML = '<i class="bi bi-exclamation-circle"></i><div></div>';
        formRegistro.prepend(aviso);
      }
      aviso.querySelector('div').textContent = texto;
    };

    const cargarCarreras = async () => {
      try {
        const { carreras } = await Api.llamar('/carreras', { publica: true });
        campos.carrera.innerHTML = '<option value="">Selecciona tu carrera</option>';
        carreras.forEach((c) => {
          const opcion = document.createElement('option');
          opcion.value = c._id;
          opcion.textContent = c.nombre;
          campos.carrera.appendChild(opcion);
        });
      } catch (error) {
        mostrarErrorGeneral(error.message);
      }
    };
    cargarCarreras();

    formRegistro.addEventListener('submit', async (e) => {
      e.preventDefault();

      const resultados = Object.entries(campos).map(([nombre, campo]) => validadores[nombre](campo));

      if (!resultados.every(Boolean)) {
        formRegistro.querySelector('.is-invalid')?.focus();
        return;
      }

      const boton = formRegistro.querySelector('button[type="submit"]');
      const textoBoton = boton.innerHTML;
      boton.disabled = true;
      boton.textContent = 'Creando cuenta...';

      try {
        const datos = await Api.llamar('/auth/registro', {
          metodo: 'POST',
          publica: true,
          cuerpo: {
            nombres: campos.nombres.value.trim(),
            apellidos: campos.apellidos.value.trim(),
            correo: campos.correo.value.trim().toLowerCase(),
            numeroCuenta: campos.cuenta.value.trim(),
            carreraId: campos.carrera.value,
            contrasena: campos.clave.value
          }
        });

        Api.guardarSesion(datos.token, datos.usuario);
        window.location.href = 'dashboard.html';
      } catch (error) {
        if (error.message.includes('correo')) {
          marcarError(campos.correo, 'Ese correo ya está registrado. Inicia sesión o usa otro.');
          campos.correo.focus();
        } else if (error.message.includes('numeroCuenta')) {
          marcarError(campos.cuenta, 'Ese número de cuenta ya está registrado.');
          campos.cuenta.focus();
        } else {
          mostrarErrorGeneral(error.message);
        }
        boton.disabled = false;
        boton.innerHTML = textoBoton;
      }
    });
  }
})();