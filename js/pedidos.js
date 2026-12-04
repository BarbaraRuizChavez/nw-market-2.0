'use strict';
dibujarMenu();

var TAMANO_PEDIDOS = 20, paginaPedidos = 1;
var usuarioPedidosAdmin = exigirRol(['Admin', 'Employee']);
var listaPedidos = document.getElementById('list');
var paginadorPedidos = document.getElementById('pager');

async function cargarPedidos() {
    mostrarCargando(listaPedidos, 'Cargando pedidos...');
    var r = await llamarApi('/api/orders?page=' + paginaPedidos + '&pageSize=' + TAMANO_PEDIDOS);

    if (!r.ok) { listaPedidos.replaceChildren(); mostrarMensaje(r.message, 'error'); return; }

    if (r.data.length === 0) {
        listaPedidos.replaceChildren(crearElemento('p', 'vacio', 'No hay pedidos para mostrar.'));
        paginadorPedidos.replaceChildren();
        return;
    }
    var t = crearTabla(['#', 'Cliente', 'Fecha', 'Estado', 'Productos', 'Total']);
    r.data.forEach(function (o) {
        var fila = document.createElement('tr');
        agregarCelda(fila, o.orderId); agregarCelda(fila, o.customerId); agregarCelda(fila, formatoFecha(o.orderDate));
        agregarCelda(fila, o.shippedDate ? crearEstado('Enviado', 'ok') : crearEstado('Pendiente de envío', 'pend'));
        var productos = document.createElement('div');
        (o.items || []).forEach(function (i) {
            productos.appendChild(crearElemento('div', '', i.quantity + ' × ' + (i.productName || i.productId)));
        });
        agregarCelda(fila, productos);
        agregarCelda(fila, formatoMoneda(o.total));
        t.cuerpo.appendChild(fila);
    });
    listaPedidos.replaceChildren(t.envoltorio);
    dibujarPaginador(paginadorPedidos, paginaPedidos, r.data.length, TAMANO_PEDIDOS, function (nueva) {
        paginaPedidos = nueva; cargarPedidos();
    });
}
if (usuarioPedidosAdmin) cargarPedidos();