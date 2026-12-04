'use strict';
dibujarMenu();

var usuarioCarrito = exigirRol(['Customer']);
var contenido = document.getElementById('content');

function crearCampo(etiqueta, id, maximo) {
    var div = document.createElement('div');
    var label = crearElemento('label', '', etiqueta);
    label.htmlFor = id;
    var input = document.createElement('input');
    input.id = id; input.name = id; input.maxLength = maximo;
    div.appendChild(label); div.appendChild(input);
    return div;
}

function dibujarCarritoVacio() {
    var seccion = crearElemento('section', 'tarjeta centro');
    seccion.appendChild(crearElemento('h2', '', 'Tu carrito está vacío'));
    seccion.appendChild(crearElemento('p', 'subtitulo', 'Agrega productos desde el catálogo.'));
    seccion.appendChild(crearEnlace('index.html', 'Ver catálogo', 'boton grande'));
    contenido.replaceChildren(seccion);
}

function cambiarCantidad(idProducto, valor) {
    var cantidad = Math.min(100, Math.max(1, parseInt(valor, 10) || 1));
    var carrito = leerCarrito();
    var aviso = '';
    carrito.forEach(function (i) {
        if (i.productId !== idProducto) return;
        if (typeof i.stock === 'number' && cantidad > i.stock) {
            aviso = "No hay esa cantidad de '" + i.name + "'. Solo hay " + i.stock + " disponible(s).";
            cantidad = i.stock;
        }
        i.quantity = cantidad;
    });
    guardarCarrito(carrito);
    dibujarCarrito();
    if (aviso) mostrarMensaje(aviso, 'error');
}

function quitarDelCarrito(idProducto) {
    guardarCarrito(leerCarrito().filter(function (i) { return i.productId !== idProducto; }));
    dibujarCarrito();
}

// refresca stock y precio desde la API, Devuelve avisos para el usuario
async function refrescarStockCarrito() {
    var carrito = leerCarrito(), avisos = [];
    for (var k = 0; k < carrito.length; k++) {
        var item = carrito[k];
        var r = await llamarApi('/api/products/' + item.productId);
        if (!r.ok || !r.data) {
            avisos.push("El producto '" + item.name + "' ya no está disponible y se quitó del carrito.");
            carrito.splice(k, 1); k--;
            continue;
        }
        var p = r.data;
        item.price = p.price;
        item.stock = typeof p.unitsInStock === 'number' ? p.unitsInStock : null;
        if (typeof item.stock === 'number' && item.quantity > item.stock) {
            avisos.push("'" + item.name + "' solo tiene " + item.stock + " disponible(s); la cantidad se ajustó a " + item.stock + ".");
            item.quantity = item.stock;
        }
    }
    guardarCarrito(carrito);
    return avisos;
}

async function dibujarCarrito() {
    var carrito = leerCarrito();
    if (carrito.length === 0) { dibujarCarritoVacio(); return; }

    var rp = await llamarApi('/api/shippers');
    var paqueterias = rp.ok ? rp.data : [];
    var total = 0;

    var t = crearTabla(['Producto', 'Precio', 'Cantidad', 'Subtotal', '']);
    carrito.forEach(function (item) {
        total += item.price * item.quantity;
        var fila = document.createElement('tr');
        agregarCelda(fila, item.name);
        agregarCelda(fila, formatoMoneda(item.price));

        var entrada = document.createElement('input');
        entrada.type = 'number'; entrada.min = '1'; entrada.max = '100'; entrada.value = String(item.quantity);
        entrada.setAttribute('aria-label', 'Cantidad de ' + item.name);
        entrada.addEventListener('change', function () { cambiarCantidad(item.productId, entrada.value); });
        agregarCelda(fila, entrada);

        agregarCelda(fila, formatoMoneda(item.price * item.quantity));
        var quitar = crearElemento('button', 'boton-enlace peligro', 'Quitar');
        quitar.addEventListener('click', function () { quitarDelCarrito(item.productId); });
        agregarCelda(fila, quitar);
        t.cuerpo.appendChild(fila);
    });
    var filaTotal = document.createElement('tr');
    var celdaEtiqueta = agregarCelda(filaTotal, crearElemento('b', '', 'Total estimado')); celdaEtiqueta.colSpan = 3;
    var celdaTotal = agregarCelda(filaTotal, crearElemento('b', '', formatoMoneda(total))); celdaTotal.colSpan = 2;
    t.cuerpo.appendChild(filaTotal);

    // Formulario de envío
    var form = document.createElement('form');
    form.autocomplete = 'off';
    var caja = crearElemento('div', 'caja');
    caja.appendChild(crearElemento('h3', '', 'Datos de envío'));
    var etiquetaPaq = crearElemento('label', '', 'Paquetería'); etiquetaPaq.htmlFor = 'shipVia';
    var selector = document.createElement('select'); selector.id = 'shipVia'; selector.name = 'shipVia';
    paqueterias.forEach(function (p) {
        var op = document.createElement('option'); op.value = String(p.id); op.textContent = p.name;
        selector.appendChild(op);
    });
    caja.appendChild(etiquetaPaq); caja.appendChild(selector);
    var etiquetaDir = crearElemento('label', '', 'Dirección (opcional)'); etiquetaDir.htmlFor = 'shipAddress';
    var dir = document.createElement('input'); dir.id = 'shipAddress'; dir.name = 'shipAddress'; dir.maxLength = 60;
    caja.appendChild(etiquetaDir); caja.appendChild(dir);
    var fila2 = crearElemento('div', 'fila');
    fila2.appendChild(crearCampo('Ciudad (opcional)', 'shipCity', 15));
    fila2.appendChild(crearCampo('País (opcional)', 'shipCountry', 15));
    caja.appendChild(fila2);
    form.appendChild(caja);
    form.appendChild(crearElemento('button', 'boton grande', 'Confirmar compra')).type = 'submit';

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var avisos = await refrescarStockCarrito();
        if (avisos.length) { dibujarCarrito(); avisos.forEach(function (a) { mostrarMensaje(a, 'error'); }); }
        if (leerCarrito().length === 0) return;
        // Solo viajan ids y cantidades. NUNCA precios: la API los toma de la base de datos.
        var r = await llamarApi('/api/orders', {
            method: 'POST',
            body: {
                shipVia: parseInt(form.shipVia.value, 10),
                shipAddress: form.shipAddress.value || null,
                shipCity: form.shipCity.value || null,
                shipCountry: form.shipCountry.value || null,
                items: leerCarrito().map(function (i) { return { productId: i.productId, quantity: i.quantity }; })
            }
        });
        if (!r.ok) {
            // 409 (stock insuficiente, producto descontinuado, duplicados)
            mostrarMensaje(r.message, 'error');
            dibujarCarrito();
            return;
        }
        if (r.status !== 201) { mostrarMensaje(r.message, 'error'); return; }
        vaciarCarrito();
        guardarMensajeSiguientePagina('Compra registrada correctamente.', 'ok');
        location.href = 'orders.html';
    });

    var seccion = crearElemento('section', 'tarjeta completa');
    seccion.appendChild(crearElemento('h2', '', 'Resumen del pedido'));
    seccion.appendChild(t.envoltorio);
    seccion.appendChild(crearElemento('p', 'ayuda', 'El importe final lo calcula el servidor con los precios vigentes.'));
    seccion.appendChild(form);
    contenido.replaceChildren(seccion);
}

if (usuarioCarrito) dibujarCarrito();
