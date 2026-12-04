'use strict';
dibujarMenu();

var TAMANO_CLIENTES = 20, paginaClientes = 1;
var usuarioClientes = exigirRol(['Admin', 'Employee']);
var esAdmin = !!usuarioClientes && usuarioClientes.role === 'Admin';
var listaClientes = document.getElementById('list');
var paginadorClientes = document.getElementById('pager');
var casillaInactivos = document.getElementById('inactive');

async function cambiarEstadoCliente(metodo, ruta, confirmacion) {
    if (confirmacion && !window.confirm(confirmacion)) return;
    var r = await llamarApi(ruta, { method: metodo });
    mostrarMensaje(r.message || (r.ok ? 'Operación realizada.' : 'No se pudo completar.'), r.ok ? 'ok' : 'error');
    cargarClientes();
}

function crearBotonCliente(c) {
    var id = encodeURIComponent(c.id);
    var boton;
    if (c.isActive) {
        boton = crearElemento('button', 'boton-enlace peligro', 'Dar de baja');
        boton.addEventListener('click', function () { cambiarEstadoCliente('DELETE', '/api/customers/' + id, '¿Dar de baja a este cliente?'); });
    } else {
        boton = crearElemento('button', 'boton-enlace', 'Reactivar');
        boton.addEventListener('click', function () { cambiarEstadoCliente('POST', '/api/customers/' + id + '/reactivate'); });
    }
    return boton;
}

async function cargarClientes() {
    var incluirInactivos = esAdmin && casillaInactivos.checked;

    mostrarCargando(listaClientes, 'Cargando clientes...');
    var r = await llamarApi('/api/customers?page=' + paginaClientes + '&pageSize=' + TAMANO_CLIENTES + '&includeInactive=' + incluirInactivos);

    if (!r.ok) { listaClientes.replaceChildren(); mostrarMensaje(r.message, 'error'); return; }

    if (r.data.length === 0) {
        listaClientes.replaceChildren(crearElemento('p', 'vacio', 'No hay clientes para mostrar.'));
        paginadorClientes.replaceChildren();
        return;
    }

    var t = crearTabla(['Id', 'Cliente', 'Contacto', 'Ciudad', 'País', 'Estado', '']);
    r.data.forEach(function (c) {
        var fila = document.createElement('tr');
        agregarCelda(fila, c.id); agregarCelda(fila, c.companyName); agregarCelda(fila, c.contactName);
        agregarCelda(fila, c.city); agregarCelda(fila, c.country);
        agregarCelda(fila, c.isActive ? crearEstado('Activo', 'ok') : crearEstado('Baja', 'baja'));
        agregarCelda(fila, esAdmin ? crearBotonCliente(c) : '');
        t.cuerpo.appendChild(fila);
    });
    listaClientes.replaceChildren(t.envoltorio);
    dibujarPaginador(paginadorClientes, paginaClientes, r.data.length, TAMANO_CLIENTES, function (nueva) {
        paginaClientes = nueva; cargarClientes();
    });
}

if (usuarioClientes) {
    if (esAdmin) {
        document.getElementById('inactive-row').hidden = false;
        casillaInactivos.addEventListener('change', function () { paginaClientes = 1; cargarClientes(); });
    }
    cargarClientes();
}