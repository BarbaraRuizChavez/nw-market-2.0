'use strict';

// Anti-clickjacking de respaldo (la protección real son las cabeceras X-Frame-Options / CSP del hosting)
if (window.top !== window.self) { document.documentElement.style.display = 'none'; }

var API = String(API_URL).replace(/\/+$/, '');
var CLAVE_TOKEN = 'nw_token', CLAVE_CARRITO = 'nw_cart', CLAVE_FLASH = 'nw_flash';

/*Sesión*/
function obtenerToken() { return sessionStorage.getItem(CLAVE_TOKEN); }
function guardarToken(token) { sessionStorage.setItem(CLAVE_TOKEN, token); }
function cerrarSesion() { sessionStorage.removeItem(CLAVE_TOKEN); sessionStorage.removeItem(CLAVE_CARRITO); }

function decodificarJwt(token) {
    try {
        var base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        var texto = decodeURIComponent(atob(base64).split('').map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(texto);
    } catch (e) { return null; }
}

function usuarioActual() {
    var token = obtenerToken();
    if (!token) return null;
    var datos = decodificarJwt(token);
    if (!datos || datos.exp * 1000 < Date.now()) { cerrarSesion(); return null; }
    return { email: datos.email, role: datos.role, customerId: datos.customerId };
}

/* Carrito */
function leerCarrito() {
    try {
        var carrito = JSON.parse(sessionStorage.getItem(CLAVE_CARRITO) || '[]');
        return Array.isArray(carrito) ? carrito.filter(function (i) {
            return Number.isInteger(i.productId) && Number.isInteger(i.quantity);
        }) : [];
    } catch (e) { return []; }
}
function guardarCarrito(carrito) { sessionStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito)); }
function vaciarCarrito() { sessionStorage.removeItem(CLAVE_CARRITO); }

/* Mensajes */
function mostrarMensaje(texto, tipo) {
    var caja = document.getElementById('msg');
    if (!caja) return;
    caja.textContent = texto;                       
    caja.className = 'mensaje ' + (tipo === 'error' ? 'error' : 'ok');
    caja.hidden = false;
}
function guardarMensajeSiguientePagina(texto, tipo) {
    sessionStorage.setItem(CLAVE_FLASH, JSON.stringify({ texto: texto, tipo: tipo || 'ok' }));
}
function mostrarMensajeGuardado() {
    var crudo = sessionStorage.getItem(CLAVE_FLASH);
    if (!crudo) return;
    sessionStorage.removeItem(CLAVE_FLASH);
    try { var m = JSON.parse(crudo); mostrarMensaje(m.texto, m.tipo); } catch (e) { /* nada */ }
}

/* Llamadas a la API con fetch */
async function llamarApi(ruta, opciones) {
    opciones = opciones || {};
    var token = obtenerToken();
    var cabeceras = { 'Accept': 'application/json' };
    if (opciones.body !== undefined) cabeceras['Content-Type'] = 'application/json';
    if (token) cabeceras['Authorization'] = 'Bearer ' + token;

    var respuesta;
    try {
        respuesta = await fetch(API + ruta, {
            method: opciones.method || 'GET',
            headers: cabeceras,
            body: opciones.body !== undefined ? JSON.stringify(opciones.body) : undefined
        });
    } catch (e) {
        return { ok: false, status: 0, data: null, message: 'No se pudo contactar con el servidor. Intenta más tarde.' };
    }

    var data = null, texto = await respuesta.text();
    if (texto) { try { data = JSON.parse(texto); } catch (e) { data = null; } }

    if (respuesta.status === 401 && token) {
        cerrarSesion();
        guardarMensajeSiguientePagina('Tu sesión expiró. Inicia sesión de nuevo.', 'error');
        location.href = 'login.html';
    }
    var mensaje = data && data.message ? data.message : '';
    if (data && data.errors) mensaje = Object.values(data.errors).flat().join(' ') || mensaje;
    if (respuesta.status === 403 && !mensaje) mensaje = 'No tienes permiso para realizar esta acción.';
    if (!respuesta.ok && !mensaje) mensaje = 'No se pudo completar la solicitud (código ' + respuesta.status + ').';
    return { ok: respuesta.ok, status: respuesta.status, data: data, message: mensaje };
}

/*  Acceso por URL */
function exigirRol(roles) {
    var usuario = usuarioActual();
    if (!usuario) {
        location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop()));
        return null;
    }
    if (roles && roles.indexOf(usuario.role) === -1) { location.replace('denegado.html'); return null; }
    return usuario;
}

/* Formato */
function nombreRol(rol) { return rol === 'Admin' ? 'Administrador' : rol === 'Employee' ? 'Empleado' : 'Cliente'; }
function formatoMoneda(n) { return '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function formatoFecha(f) { return f ? new Date(f).toLocaleDateString('es-MX') : ''; }

/* DOM */
function crearElemento(etiqueta, clase, texto) {
    var el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined && texto !== null) el.textContent = texto;
    return el;
}
function crearEnlace(href, texto, clase) {
    var a = crearElemento('a', clase, texto);
    a.href = href;
    return a;
}
function crearTabla(encabezados) {
    var envoltorio = crearElemento('div', 'tabla-wrap');
    var tabla = crearElemento('table', 'tabla');
    var fila = document.createElement('tr');
    encabezados.forEach(function (t) { fila.appendChild(crearElemento('th', '', t)); });
    var thead = document.createElement('thead'); thead.appendChild(fila);
    var cuerpo = document.createElement('tbody');
    tabla.appendChild(thead); tabla.appendChild(cuerpo); envoltorio.appendChild(tabla);
    return { envoltorio: envoltorio, cuerpo: cuerpo };
}
function agregarCelda(fila, contenido) {
    var td = document.createElement('td');
    if (contenido instanceof Node) td.appendChild(contenido);
    else td.textContent = contenido === null || contenido === undefined ? '' : String(contenido);
    fila.appendChild(td);
    return td;
}
function crearEstado(texto, tipo) { return crearElemento('span', 'estado ' + tipo, texto); }

function dibujarPaginador(contenedor, pagina, cantidad, tamano, irA) {
    contenedor.replaceChildren();
    if (pagina > 1) {
        var anterior = crearElemento('button', 'boton secundario chico', '« Anterior');
        anterior.addEventListener('click', function () { irA(pagina - 1); });
        contenedor.appendChild(anterior);
    }
    contenedor.appendChild(crearElemento('span', '', 'Página ' + pagina));
    if (cantidad >= tamano) {
        var siguiente = crearElemento('button', 'boton secundario chico', 'Siguiente »');
        siguiente.addEventListener('click', function () { irA(pagina + 1); });
        contenedor.appendChild(siguiente);
    }
}

function dibujarMenu() {
    var barra = document.getElementById('nav'), usuario = usuarioActual();
    var enlaces = [['index.html', 'Catálogo']];
    if (usuario && usuario.role === 'Customer') enlaces.push(['cart.html', 'Carrito'], ['orders.html', 'Mis pedidos']);
    if (usuario && (usuario.role === 'Admin' || usuario.role === 'Employee')) enlaces.push(['admin.html', 'Administración']);

    var menu = crearElemento('nav', 'menu');
    enlaces.forEach(function (e) { menu.appendChild(crearEnlace(e[0], e[1])); });

    var zonaUsuario = crearElemento('div', 'usuario');
    if (usuario) {
        zonaUsuario.appendChild(crearElemento('span', '', usuario.email + ' · ' + nombreRol(usuario.role)));
        var salir = crearElemento('button', 'boton-enlace claro', 'Salir');
        salir.addEventListener('click', function () { cerrarSesion(); location.href = 'index.html'; });
        zonaUsuario.appendChild(salir);
    } else {
        zonaUsuario.appendChild(crearEnlace('login.html', 'Iniciar sesión'));
        zonaUsuario.appendChild(crearEnlace('register.html', 'Registrarse'));
    }
    barra.replaceChildren(crearEnlace('index.html', 'Northwind', 'marca'), menu, zonaUsuario);
    mostrarMensajeGuardado();
}
//Spinner de carga
function mostrarCargando(contenedor, texto) {
    contenedor.replaceChildren(crearElemento('p', 'cargando', texto || 'Cargando...'));
}