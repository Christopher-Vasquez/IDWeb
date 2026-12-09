// public/js/auth.js - Página de Login / Registro
const API = `${window.APP_CONFIG.apiBase}/api`;
const TOKEN_KEY = 'artesanias.session';

const $ = (id) => document.getElementById(id);
const formLogin = $('form-login');
const formRegistro = $('form-registro');
const mensajeAuth = $('mensaje-auth');
const tabLogin = $('tab-login');
const tabRegistro = $('tab-registro');

const llamarApi = async (ruta, opciones = {}) => {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const respuesta = await fetch(`${API}${ruta}`, {
      ...opciones,
      headers: {
        apikey: window.APP_CONFIG.publishableKey,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opciones.headers || {})
      }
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
  if (!localStorage.getItem(TOKEN_KEY)) return;
  const { ok, datos } = await llamarApi('/perfil');
  if (ok && datos.data) {
    window.location.href = './';
  } else {
    localStorage.removeItem(TOKEN_KEY);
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
    localStorage.setItem(TOKEN_KEY, datos.data.accessToken);
    mostrarMensaje('Sesión iniciada. Redirigiendo al catálogo…', 'exito');
    setTimeout(() => { window.location.href = './'; }, 800);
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
