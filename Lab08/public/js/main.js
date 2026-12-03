// public/js/main.js - Interfaz web de Artesanías (consume la API del servidor con Fetch API)
const API = '/api';

const CATEGORIAS = {
  'alfareria': 'Alfarería',
  'ceramica': 'Cerámica',
  'ebanisteria': 'Ebanistería',
  'hilados-tejidos': 'Hilados y tejidos',
  'muebleria-rustica': 'Mueblería rústica'
};

// ===== Referencias al DOM =====
const $ = (id) => document.getElementById(id);
const filtros = $('filtros');
const listaProductos = $('lista-productos');
const mensajeCatalogo = $('mensaje-catalogo');
const panelAuth = $('panel-auth');
const panelSesion = $('panel-sesion');
const panelPublicar = $('panel-publicar');
const seccionGestion = $('seccion-gestion');
const tablaMisProductos = $('tabla-mis-productos');
const avisoCliente = $('aviso-cliente');
const formLogin = $('form-login');
const formRegistro = $('form-registro');
const formPublicar = $('form-publicar');
const mensajeAuth = $('mensaje-auth');
const mensajePublicar = $('mensaje-publicar');
const mensajeTabla = $('mensaje-tabla');

// ===== Estado de la interfaz =====
let usuarioActual = null; // datos del usuario si hay sesión iniciada, o null
let categoriaActual = ''; // '' = todas
let misProductos = [];    // piezas del artesano con sesión (para la tabla)
let idEditando = null;    // id de la pieza en edición, o null si el formulario crea una nueva

// ===== Utilidades =====
// Llama a la API y devuelve siempre { ok, status, datos }, aunque falle la conexión
const llamarApi = async (ruta, opciones = {}) => {
  try {
    const respuesta = await fetch(`${API}${ruta}`, {
      ...opciones,
      headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) }
    });
    const datos = await respuesta.json();
    return { ok: respuesta.ok, status: respuesta.status, datos };
  } catch (error) {
    return { ok: false, status: 0, datos: { message: 'No se pudo conectar con el servidor' } };
  }
};

// tipo: 'error' | 'exito' | 'info' | '' (limpia el mensaje)
const mostrarMensaje = (elemento, texto, tipo) => {
  elemento.textContent = texto;
  elemento.className = tipo ? `mensaje mensaje--${tipo}` : 'mensaje';
};

// Si el servidor responde 401 la sesión expiró: se vuelve a la vista de visitante
const sesionExpirada = () => {
  usuarioActual = null;
  cancelarEdicion();
  actualizarVista();
  mostrarMensaje(mensajeAuth, 'Tu sesión expiró. Inicia sesión de nuevo.', 'error');
};

// ===== Catálogo (cards) =====
// Se construye con createElement y textContent: los datos nunca se interpretan como HTML (previene XSS)
const crearTarjeta = (producto) => {
  const tarjeta = document.createElement('article');
  tarjeta.className = 'producto';
  tarjeta.dataset.categoria = producto.categoria;

  const etiqueta = document.createElement('span');
  etiqueta.className = 'etiqueta';
  etiqueta.textContent = CATEGORIAS[producto.categoria] || producto.categoria;

  const titulo = document.createElement('h3');
  titulo.textContent = producto.nombre;

  const precio = document.createElement('p');
  precio.className = 'producto__precio';
  precio.textContent = `S/ ${Number(producto.precio).toFixed(2)}`;

  const origen = document.createElement('p');
  origen.className = 'producto__origen';
  origen.textContent = producto.artesanoId === null ? 'Catálogo de muestra' : 'Publicado por un artesano';

  tarjeta.append(etiqueta, titulo);
  if (producto.descripcion) {
    const descripcion = document.createElement('p');
    descripcion.className = 'producto__descripcion';
    descripcion.textContent = producto.descripcion;
    tarjeta.append(descripcion);
  }
  tarjeta.append(precio, origen);
  return tarjeta;
};

// GET /api/productos[?categoria=...]
const cargarProductos = async () => {
  const consulta = categoriaActual ? `?categoria=${encodeURIComponent(categoriaActual)}` : '';
  const { ok, datos } = await llamarApi(`/productos${consulta}`);

  listaProductos.textContent = '';
  if (!ok) {
    mostrarMensaje(mensajeCatalogo, datos.message, 'error');
    return;
  }
  if (datos.data.length === 0) {
    mostrarMensaje(mensajeCatalogo, 'Todavía no hay artesanías en esta categoría.', 'info');
    return;
  }
  mostrarMensaje(mensajeCatalogo, '', '');
  datos.data.forEach((producto) => listaProductos.appendChild(crearTarjeta(producto)));
};

const construirFiltros = () => {
  [['', 'Todas'], ...Object.entries(CATEGORIAS)].forEach(([valor, texto]) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'filtro';
    boton.dataset.categoria = valor;
    boton.textContent = texto;
    boton.setAttribute('aria-pressed', String(valor === categoriaActual));
    filtros.appendChild(boton);
  });
};

// Un solo listener para todos los botones de filtro (delegación de eventos)
filtros.addEventListener('click', (e) => {
  const boton = e.target.closest('button[data-categoria]');
  if (!boton) return;

  categoriaActual = boton.dataset.categoria;
  filtros.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
  cargarProductos();
});

// ===== Tabla "Mis artesanías" (solo artesanos) =====
const crearFila = (producto) => {
  const fila = document.createElement('tr');

  const celdaNombre = document.createElement('td');
  celdaNombre.textContent = producto.nombre;

  const celdaCategoria = document.createElement('td');
  celdaCategoria.textContent = CATEGORIAS[producto.categoria] || producto.categoria;

  const celdaPrecio = document.createElement('td');
  celdaPrecio.textContent = `S/ ${Number(producto.precio).toFixed(2)}`;

  const celdaAcciones = document.createElement('td');
  const acciones = document.createElement('div');
  acciones.className = 'acciones';

  const btnEditar = document.createElement('button');
  btnEditar.type = 'button';
  btnEditar.className = 'btn-mini';
  btnEditar.dataset.accion = 'editar';
  btnEditar.dataset.id = producto.id;
  btnEditar.textContent = 'Editar';

  const btnEliminar = document.createElement('button');
  btnEliminar.type = 'button';
  btnEliminar.className = 'btn-mini btn-mini--peligro';
  btnEliminar.dataset.accion = 'eliminar';
  btnEliminar.dataset.id = producto.id;
  btnEliminar.textContent = 'Eliminar';

  acciones.append(btnEditar, btnEliminar);
  celdaAcciones.appendChild(acciones);
  fila.append(celdaNombre, celdaCategoria, celdaPrecio, celdaAcciones);
  return fila;
};

const renderizarTabla = () => {
  tablaMisProductos.textContent = '';
  if (misProductos.length === 0) {
    const fila = document.createElement('tr');
    const celda = document.createElement('td');
    celda.colSpan = 4;
    celda.className = 'vacio';
    celda.textContent = 'Aún no has publicado artesanías. Usa el formulario para crear la primera.';
    fila.appendChild(celda);
    tablaMisProductos.appendChild(fila);
    return;
  }
  misProductos.forEach((producto) => tablaMisProductos.appendChild(crearFila(producto)));
};

// GET /api/productos y se filtran las piezas del artesano con sesión
const cargarMisProductos = async () => {
  if (!usuarioActual || usuarioActual.rol !== 'artesano') {
    misProductos = [];
    return;
  }
  const { ok, datos } = await llamarApi('/productos');
  if (!ok) return mostrarMensaje(mensajeTabla, datos.message, 'error');

  misProductos = datos.data.filter((p) => p.artesanoId === usuarioActual.id);
  renderizarTabla();
};

// Tras cada operación exitosa se refrescan ambas vistas sin recargar la página
const refrescarListados = async () => {
  await Promise.all([cargarProductos(), cargarMisProductos()]);
};

// ===== Edición: el mismo formulario sirve para crear y para modificar =====
const iniciarEdicion = (id) => {
  const producto = misProductos.find((p) => p.id === id);
  if (!producto) return;

  idEditando = id;
  $('pub-nombre').value = producto.nombre;
  $('pub-descripcion').value = producto.descripcion || '';
  $('pub-categoria').value = producto.categoria;
  $('pub-precio').value = producto.precio;

  $('titulo-formulario').textContent = 'Editar artesanía';
  $('btn-guardar').textContent = 'Guardar cambios';
  $('btn-cancelar').hidden = false;
  mostrarMensaje(mensajePublicar, '', '');
  $('pub-nombre').focus();
};

function cancelarEdicion() {
  idEditando = null;
  formPublicar.reset();
  $('titulo-formulario').textContent = 'Publicar una artesanía';
  $('btn-guardar').textContent = 'Publicar';
  $('btn-cancelar').hidden = true;
}

$('btn-cancelar').addEventListener('click', () => {
  cancelarEdicion();
  mostrarMensaje(mensajePublicar, '', '');
});

// DELETE /api/productos/:id
const eliminarProducto = async (id) => {
  const producto = misProductos.find((p) => p.id === id);
  if (!producto || !window.confirm(`¿Eliminar "${producto.nombre}"? Esta acción no se puede deshacer.`)) return;

  const { ok, status, datos } = await llamarApi(`/productos/${id}`, { method: 'DELETE' });

  if (status === 401) return sesionExpirada();
  if (!ok) return mostrarMensaje(mensajeTabla, datos.message, 'error');

  if (idEditando === id) cancelarEdicion();
  mostrarMensaje(mensajeTabla, datos.message, 'exito');
  await refrescarListados();
};

// Un solo listener para los botones Editar/Eliminar de toda la tabla (delegación de eventos)
tablaMisProductos.addEventListener('click', (e) => {
  const boton = e.target.closest('button[data-accion]');
  if (!boton) return;

  const id = Number(boton.dataset.id);
  mostrarMensaje(mensajeTabla, '', '');
  if (boton.dataset.accion === 'editar') iniciarEdicion(id);
  if (boton.dataset.accion === 'eliminar') eliminarProducto(id);
});

// ===== Sesión y paneles =====
const actualizarVista = () => {
  const hayUsuario = usuarioActual !== null;
  const esArtesano = hayUsuario && usuarioActual.rol === 'artesano';

  panelAuth.hidden = hayUsuario;
  panelSesion.hidden = !hayUsuario;
  panelPublicar.hidden = !esArtesano;
  seccionGestion.hidden = !esArtesano;
  avisoCliente.hidden = !(hayUsuario && usuarioActual.rol === 'cliente');

  if (hayUsuario) {
    $('sesion-email').textContent = usuarioActual.email;
    $('sesion-rol').textContent = esArtesano ? 'Artesano' : 'Cliente';
  }
};

// Pregunta al servidor si la cookie de sesión sigue siendo válida (GET /api/perfil)
const cargarPerfil = async () => {
  const { ok, datos } = await llamarApi('/perfil');
  usuarioActual = ok ? datos.data : null;
  actualizarVista();
  await cargarMisProductos();
};

const mostrarFormulario = (cual) => {
  const esLogin = cual === 'login';
  formLogin.hidden = !esLogin;
  formRegistro.hidden = esLogin;
  $('tab-login').setAttribute('aria-pressed', String(esLogin));
  $('tab-registro').setAttribute('aria-pressed', String(!esLogin));
  mostrarMensaje(mensajeAuth, '', '');
};

$('tab-login').addEventListener('click', () => mostrarFormulario('login'));
$('tab-registro').addEventListener('click', () => mostrarFormulario('registro'));

// ===== Registro =====
formRegistro.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('reg-email').value;

  const { ok, datos } = await llamarApi('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password: $('reg-password').value, rol: $('reg-rol').value })
  });

  if (!ok) return mostrarMensaje(mensajeAuth, datos.message, 'error');

  formRegistro.reset();
  mostrarFormulario('login');
  $('login-email').value = email;
  mostrarMensaje(mensajeAuth, 'Cuenta creada. Ahora inicia sesión.', 'exito');
});

// ===== Inicio de sesión =====
formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();

  const { ok, datos } = await llamarApi('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: $('login-email').value, password: $('login-password').value })
  });

  if (!ok) return mostrarMensaje(mensajeAuth, datos.message, 'error');

  formLogin.reset();
  mostrarMensaje(mensajeAuth, '', '');
  await cargarPerfil();
});

// ===== Cierre de sesión =====
$('btn-logout').addEventListener('click', async () => {
  await llamarApi('/auth/logout', { method: 'POST' });
  usuarioActual = null;
  misProductos = [];
  cancelarEdicion();
  mostrarMensaje(mensajePublicar, '', '');
  mostrarMensaje(mensajeTabla, '', '');
  actualizarVista();
});

// ===== Publicar (POST) o guardar cambios (PUT) =====
formPublicar.addEventListener('submit', async (e) => {
  e.preventDefault();

  const editando = idEditando !== null;
  const cuerpo = {
    nombre: $('pub-nombre').value,
    descripcion: $('pub-descripcion').value,
    categoria: $('pub-categoria').value,
    precio: $('pub-precio').value
  };

  const { ok, status, datos } = await llamarApi(editando ? `/productos/${idEditando}` : '/productos', {
    method: editando ? 'PUT' : 'POST',
    body: JSON.stringify(cuerpo)
  });

  if (status === 401) return sesionExpirada();
  if (!ok) return mostrarMensaje(mensajePublicar, datos.message, 'error');

  cancelarEdicion();
  mostrarMensaje(mensajePublicar, editando ? 'Artesanía actualizada correctamente.' : 'Artesanía publicada correctamente.', 'exito');
  await refrescarListados();
});

// ===== Inicio =====
document.addEventListener('DOMContentLoaded', () => {
  construirFiltros();
  cargarPerfil();
  cargarProductos();
});
