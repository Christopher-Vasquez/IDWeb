// public/js/auth.js - Página de Login / Registro
const API = '/api';

const $ = (id) => document.getElementById(id);
const formLogin = $('form-login');
const formRegistro = $('form-registro');
const mensajeAuth = $('mensaje-auth');
const tabLogin = $('tab-login');
const tabRegistro = $('tab-registro');

const llamarApi = async (ruta, opciones = {}) => {
  try {
    const respuesta = await fetch(`${API}${ruta}`, {
      ...opciones,
      headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) }
    });
    const datos = await respuesta.json();
    return { ok: respuesta.ok, status: respuesta.status, datos };
  } catch {
    return { ok: false, status: 0, datos: { message: 'No se pudo conectar con el servidor' } };
  }
};

const mostrarMensaje = (texto, tipo) => {
  mensajeAuth.textContent = texto;
  mensajeAuth.className = tipo ? `mensaje mensaje--${tipo}` : 'mensaje';
};

// Si ya hay sesión, redirigir al catálogo
(async () => {
  const { ok, datos } = await llamarApi('/perfil');
  if (ok && datos.data) {
    window.location.href = '/';
  }
})();

tabLogin.addEventListener('click', () => {
  tabLogin.setAttribute('aria-pressed', 'true');
  tabRegistro.setAttribute('aria-pressed', 'false');
  formLogin.hidden = false;
  formRegistro.hidden = true;
  mostrarMensaje('', '');
});

tabRegistro.addEventListener('click', () => {
  tabRegistro.setAttribute('aria-pressed', 'true');
  tabLogin.setAttribute('aria-pressed', 'false');
  formRegistro.hidden = false;
  formLogin.hidden = true;
  mostrarMensaje('', '');
});

formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('login-email').value.trim();
  const password = $('login-password').value;

  const { ok, datos } = await llamarApi('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });

  if (ok) {
    mostrarMensaje('Sesión iniciada. Redirigiendo al catálogo…', 'exito');
    setTimeout(() => { window.location.href = '/'; }, 800);
  } else {
    mostrarMensaje(datos.message || 'No se pudo iniciar sesión', 'error');
  }
});

formRegistro.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('reg-email').value.trim();
  const password = $('reg-password').value;
  const rol = $('reg-rol').value;

  const { ok, status, datos } = await llamarApi('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, rol })
  });

  if (ok) {
    mostrarMensaje('Cuenta creada. Ahora inicia sesión.', 'exito');
    tabLogin.click();
    $('login-email').value = email;
  } else {
    mostrarMensaje(datos.message || 'No se pudo registrar', 'error');
  }
});
