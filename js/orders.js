'use strict';
dibujarMenu();

var usuarioPedidos = exigirRol(['Customer']);

async function cargarMisPedidos() {
    var contenedor = document.getElementById('content');

    // Spinner mientras espera la API
    mostrarCargando(contenedor, 'Cargando tus pedidos...');
    var r = await llamarApi('/api/orders/mine');

    // Quitar spinner si falla y avisar
    if (!r.ok) { contenedor.replaceChildren(); mostrarMensaje(r.message, 'error'); return; }

    // Sin pedidos
    if (r.data.length === 0) {
        var vacio = crearElemento('section', 'tarjeta centro');
        vacio.appendChild(crearElemento('h2', '', 'Aún no tienes pedidos'));
        vacio.appendChild(crearEnlace('index.html', 'Ir al catálogo', 'boton grande'));
        contenedor.replaceChildren(vacio);
        return;
    }

    // Tabla de pedidos
    var t = crearTabla(['#', 'Fecha', 'Estado', 'Productos', 'Total']);
    r.data.forEach(function (o) {
        var fila = document.createElement('tr');
        agregarCelda(fila, o.orderId);
        agregarCelda(fila, formatoFecha(o.orderDate));
        agregarCelda(fila, o.shippedDate ? crearEstado('Enviado', 'ok') : crearEstado('Pendiente de envío', 'pend'));
        var productos = document.createElement('div');
        (o.items || []).forEach(function (i) {
            productos.appendChild(crearElemento('div', '', i.quantity + ' × ' + (i.productName || 'Producto ' + i.productId)));
        });
        agregarCelda(fila, productos);
        agregarCelda(fila, formatoMoneda(o.total));
        t.cuerpo.appendChild(fila);
    });
    var seccion = crearElemento('section', 'tarjeta completa');
    seccion.appendChild(t.envoltorio);
    contenedor.replaceChildren(seccion);
}
if (usuarioPedidos) cargarMisPedidos();