// public/js/catalogo.js - Página de catálogo de productos + gestión (artesanos)
const API = `${window.APP_CONFIG.apiBase}/api`;
const TOKEN_KEY = 'artesanias.session';

const CATEGORIAS = {
  'alfareria': 'Alfarería',
  'ceramica': 'Cerámica',
  'ebanisteria': 'Ebanistería',
  'hilados-tejidos': 'Hilados y tejidos',
  'muebleria-rustica': 'Mueblería rústica'
};

const $ = (id) => document.getElementById(id);
const filtros = $('filtros');
const listaProductos = $('lista-productos');
const mensajeCatalogo = $('mensaje-catalogo');
const seccionGestion = $('seccion-gestion');
const tablaMisProductos = $('tabla-mis-productos');
const panelPublicar = $('panel-publicar');
const avisoCliente = $('aviso-cliente');
const avisoVisitante = $('aviso-visitante');
const formPublicar = $('form-publicar');
const mensajePublicar = $('mensaje-publicar');
const mensajeTabla = $('mensaje-tabla');
const navCuenta = $('nav-cuenta');
const navSesion = $('nav-sesion');
const badgeUsuario = $('badge-usuario');
const btnLogout = $('btn-logout');

let usuarioActual = null;
let categoriaActual = '';
let misProductos = [];
let idEditando = null;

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

const mostrarMensaje = (elemento, texto, tipo) => {
  if (!elemento) return;
  elemento.textContent = texto;
  elemento.className = tipo ? `mensaje mensaje--${tipo}` : 'mensaje';
};

const sesionExpirada = () => {
  usuarioActual = null;
  cancelarEdicion();
  actualizarVista();
  localStorage.removeItem(TOKEN_KEY);
  window.location.href = './login.html';
};

// ===== Catálogo =====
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
  origen.textContent = producto.artesanoId == null ? 'Catálogo de muestra' : 'Publicado por un artesano';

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

const cargarProductos = async () => {
  const consulta = categoriaActual ? `?categoria=${encodeURIComponent(categoriaActual)}` : '';
  const { ok, datos } = await llamarApi(`/productos${consulta}`);

  listaProductos.textContent = '';
  if (!ok) {
    mostrarMensaje(mensajeCatalogo, datos.message, 'error');
    return;
  }
  if (!datos.data || datos.data.length === 0) {
    mostrarMensaje(mensajeCatalogo, 'Todavía no hay artesanías en esta categoría.', 'info');
    return;
  }
  mostrarMensaje(mensajeCatalogo, '', '');
  datos.data.forEach((p) => listaProductos.appendChild(crearTarjeta(p)));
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

filtros.addEventListener('click', (e) => {
  const boton = e.target.closest('button[data-categoria]');
  if (!boton) return;
  categoriaActual = boton.dataset.categoria;
  filtros.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
  cargarProductos();
});

// ===== Tabla mis productos =====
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
  celdaAcciones.append(acciones);
  fila.append(celdaNombre, celdaCategoria, celdaPrecio, celdaAcciones);
  return fila;
};

const cargarMisProductos = async () => {
  if (!usuarioActual || usuarioActual.rol !== 'artesano') {
    misProductos = [];
    tablaMisProductos.textContent = '';
    return;
  }
  const { ok, status, datos } = await llamarApi('/productos/mios');
  if (status === 401) return sesionExpirada();
  if (!ok) {
    mostrarMensaje(mensajeTabla, datos.message, 'error');
    return;
  }
  misProductos = datos.data || [];
  tablaMisProductos.textContent = '';
  misProductos.forEach((p) => tablaMisProductos.appendChild(crearFila(p)));
};

const refrescarListados = async () => {
  await Promise.all([cargarProductos(), cargarMisProductos()]);
};

const cancelarEdicion = () => {
  idEditando = null;
  formPublicar.reset();
  $('titulo-formulario').textContent = 'Publicar una artesanía';
  $('btn-guardar').textContent = 'Publicar';
  $('btn-cancelar').hidden = true;
};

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
  panelPublicar.scrollIntoView({ behavior: 'smooth' });
};

$('btn-cancelar').addEventListener('click', () => {
  cancelarEdicion();
  mostrarMensaje(mensajePublicar, '', '');
});

const eliminarProducto = async (id) => {
  const producto = misProductos.find((p) => p.id === id);
  if (!producto || !window.confirm(`¿Eliminar "${producto.nombre}"? Esta acción no se puede deshacer.`)) return;

  const { ok, status, datos } = await llamarApi(`/productos/${id}`, { method: 'DELETE' });
  if (status === 401) return sesionExpirada();
  if (!ok) return mostrarMensaje(mensajeTabla, datos.message, 'error');

  if (idEditando === id) cancelarEdicion();
  mostrarMensaje(mensajeTabla, datos.message || 'Eliminado', 'exito');
  await refrescarListados();
};

tablaMisProductos.addEventListener('click', (e) => {
  const boton = e.target.closest('button[data-accion]');
  if (!boton) return;
  const id = Number(boton.dataset.id);
  mostrarMensaje(mensajeTabla, '', '');
  if (boton.dataset.accion === 'editar') iniciarEdicion(id);
  if (boton.dataset.accion === 'eliminar') eliminarProducto(id);
});

formPublicar.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    nombre: $('pub-nombre').value.trim(),
    descripcion: $('pub-descripcion').value.trim() || null,
    categoria: $('pub-categoria').value,
    precio: Number($('pub-precio').value)
  };

  const ruta = idEditando ? `/productos/${idEditando}` : '/productos';
  const metodo = idEditando ? 'PUT' : 'POST';

  const { ok, status, datos } = await llamarApi(ruta, {
    method: metodo,
    body: JSON.stringify(body)
  });

  if (status === 401) return sesionExpirada();
  if (!ok) return mostrarMensaje(mensajePublicar, datos.message, 'error');

  mostrarMensaje(mensajePublicar, datos.message || (idEditando ? 'Actualizado' : 'Publicado'), 'exito');
  cancelarEdicion();
  await refrescarListados();
});

// ===== Sesión y vista =====
const actualizarVista = () => {
  const hayUsuario = usuarioActual !== null;
  const esArtesano = hayUsuario && usuarioActual.rol === 'artesano';
  const esCliente = hayUsuario && usuarioActual.rol === 'cliente';

  navCuenta.hidden = hayUsuario;
  navSesion.hidden = !hayUsuario;
  panelPublicar.hidden = !esArtesano;
  seccionGestion.hidden = !esArtesano;
  avisoCliente.hidden = !esCliente;
  avisoVisitante.hidden = hayUsuario;

  if (hayUsuario) {
    badgeUsuario.textContent = `${usuarioActual.email} (${esArtesano ? 'Artesano' : 'Cliente'})`;
  }
};

const cargarPerfil = async () => {
  if (!localStorage.getItem(TOKEN_KEY)) {
    usuarioActual = null;
    actualizarVista();
    return;
  }

  const res = await llamarApi('/perfil');
  if (res.status === 401) localStorage.removeItem(TOKEN_KEY);
  usuarioActual = res.ok && res.datos.data ? res.datos.data : null;
  actualizarVista();
  await cargarMisProductos();
};

btnLogout.addEventListener('click', async () => {
  await llamarApi('/auth/logout', { method: 'POST' });
  usuarioActual = null;
  cancelarEdicion();
  actualizarVista();
  localStorage.removeItem(TOKEN_KEY);
  window.location.href = './login.html';
});

// Arranque
construirFiltros();
cargarProductos();
cargarPerfil();
