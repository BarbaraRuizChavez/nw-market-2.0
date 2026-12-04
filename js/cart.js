'use strict';
dibujarMenu();

var usuarioCarrito = exigirRol(['Customer']);
var contenido = document.getElementById('content');
var paqueteriasGuardadas = null;   // Las paqueterías se piden una sola vez


/* ================= PANTALLAS ================= */

function dibujarCarritoVacio() {
    var seccion = crearElemento('section', 'tarjeta centro');
    seccion.appendChild(crearElemento('h2', '', 'Tu carrito está vacío'));
    seccion.appendChild(crearElemento('p', 'subtitulo', 'Agrega productos desde el catálogo.'));
    seccion.appendChild(crearEnlace('index.html', 'Ver catálogo', 'boton grande'));
    contenido.replaceChildren(seccion);
}


/* ================= ACCIONES DEL CARRITO ================= */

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


/* ================= DATOS DE LA API ================= */

async function obtenerPaqueterias() {
    if (paqueteriasGuardadas !== null) return paqueteriasGuardadas;
    var r = await llamarApi('/api/shippers');
    if (!r.ok) {
        mostrarMensaje(r.message || 'No se pudieron cargar las paqueterías.', 'error');
        return [];
    }
    paqueteriasGuardadas = r.data;
    return paqueteriasGuardadas;
}

// Revisa precio y stock actuales. Devuelve { error, avisos }
async function refrescarStockCarrito() {
    var carrito = leerCarrito(), avisos = [], vigentes = [];

    // Pide todos los productos al mismo tiempo (más rápido)
    var respuestas = await Promise.all(carrito.map(function (item) {
        return llamarApi('/api/products/' + item.productId);
    }));

    for (var k = 0; k < carrito.length; k++) {
        var item = carrito[k], r = respuestas[k];

        // Producto ya no existe: se quita del carrito
        if (r.status === 404 || (r.ok && !r.data)) {
            avisos.push("El producto '" + item.name + "' ya no está disponible y se quitó del carrito.");
            continue;
        }
        // Error de red o servidor: NO se toca el carrito
        if (!r.ok) {
            return { error: r.message || 'No se pudo verificar el stock. Intenta de nuevo.', avisos: [] };
        }

        var p = r.data;
        if (Number(p.price) !== Number(item.price)) {
            avisos.push("El precio de '" + item.name + "' cambió de " + formatoMoneda(item.price) + " a " + formatoMoneda(p.price) + ".");
        }
        item.price = p.price;
        item.stock = typeof p.unitsInStock === 'number' ? p.unitsInStock : null;
        if (typeof item.stock === 'number' && item.quantity > item.stock) {
            avisos.push("'" + item.name + "' solo tiene " + item.stock + " disponible(s); la cantidad se ajustó a " + item.stock + ".");
            item.quantity = item.stock;
        }
        vigentes.push(item);
    }
    guardarCarrito(vigentes);
    return { error: null, avisos: avisos };
}


/* ================= PIEZAS DE LA PANTALLA ================= */

function crearCampo(etiqueta, id, maximo) {
    var div = document.createElement('div');
    var label = crearElemento('label', '', etiqueta);
    label.htmlFor = id;
    var input = document.createElement('input');
    input.id = id; input.name = id; input.maxLength = maximo;
    div.appendChild(label); div.appendChild(input);
    return div;
}

function crearTablaCarrito(carrito) {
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

    return t.envoltorio;
}

function crearFormularioEnvio(paqueterias) {
    var form = document.createElement('form');
    form.autocomplete = 'off';
    var caja = crearElemento('div', 'caja');
    caja.appendChild(crearElemento('h3', '', 'Datos de envío'));

    // Paquetería
    var etiquetaPaq = crearElemento('label', '', 'Paquetería'); etiquetaPaq.htmlFor = 'shipVia';
    var selector = document.createElement('select'); selector.id = 'shipVia'; selector.name = 'shipVia';
    paqueterias.forEach(function (p) {
        var op = document.createElement('option'); op.value = String(p.id); op.textContent = p.name;
        selector.appendChild(op);
    });
    caja.appendChild(etiquetaPaq); caja.appendChild(selector);

    // Dirección, ciudad, país
    var etiquetaDir = crearElemento('label', '', 'Dirección (opcional)'); etiquetaDir.htmlFor = 'shipAddress';
    var dir = document.createElement('input'); dir.id = 'shipAddress'; dir.name = 'shipAddress'; dir.maxLength = 60;
    caja.appendChild(etiquetaDir); caja.appendChild(dir);
    var fila2 = crearElemento('div', 'fila');
    fila2.appendChild(crearCampo('Ciudad (opcional)', 'shipCity', 15));
    fila2.appendChild(crearCampo('País (opcional)', 'shipCountry', 15));
    caja.appendChild(fila2);
    form.appendChild(caja);

    // Botón de compra
    var boton = crearElemento('button', 'boton grande', 'Confirmar compra');
    boton.type = 'submit';
    form.appendChild(boton);

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        confirmarCompra(form);
    });
    return form;
}


/* ================= CONFIRMAR COMPRA ================= */

async function confirmarCompra(form) {
    var boton = form.querySelector('button[type="submit"]');
    function bloquearBoton(bloqueado) {
        boton.disabled = bloqueado;
        boton.textContent = bloqueado ? 'Procesando compra...' : 'Confirmar compra';
    }
    if (boton.disabled) return;   // ya se está procesando: ignorar el segundo clic
    bloquearBoton(true);          // evita pedidos duplicados

    // 1) Revisar stock y precios actuales
    var estado = await refrescarStockCarrito();
    if (estado.error) {
        bloquearBoton(false);
        mostrarMensaje(estado.error, 'error');
        return;
    }

    // 2) Si algo cambió: mostrar carrito actualizado y que el cliente confirme otra vez
    if (estado.avisos.length) {
        await dibujarCarrito();
        mostrarMensaje(estado.avisos.join(' ') + ' Revisa tu carrito y confirma de nuevo.', 'error');
        return;
    }
    if (leerCarrito().length === 0) { dibujarCarrito(); return; }

    // 3) Enviar pedido. Solo viajan ids y cantidades. NUNCA precios: la API los toma de la base de datos.
    var r = await llamarApi('/api/orders', {
        method: 'POST',
        body: {
            shipVia: parseInt(form.elements.shipVia.value, 10),
            shipAddress: form.elements.shipAddress.value || null,
            shipCity: form.elements.shipCity.value || null,
            shipCountry: form.elements.shipCountry.value || null,
            items: leerCarrito().map(function (i) { return { productId: i.productId, quantity: i.quantity }; })
        }
    });

    // 4) Si falla
    if (!r.ok) {
        if (r.status === 409) {
            // Stock insuficiente, producto descontinuado o duplicados: redibujar carrito
            await dibujarCarrito();
        } else {
            bloquearBoton(false);
        }
        mostrarMensaje(r.message, 'error');
        return;
    }

    // 5) Éxito
    vaciarCarrito();
    guardarMensajeSiguientePagina('Compra registrada correctamente.', 'ok');
    location.href = 'orders.html';
}


/* ================= DIBUJAR CARRITO ================= */

async function dibujarCarrito() {
    if (leerCarrito().length === 0) { dibujarCarritoVacio(); return; }

    // Spinner solo la primera vez (cuando todavía hay que pedir las paqueterías)
    if (paqueteriasGuardadas === null) mostrarCargando(contenido, 'Cargando carrito...');
    var paqueterias = await obtenerPaqueterias();

    var carrito = leerCarrito();
    if (carrito.length === 0) { dibujarCarritoVacio(); return; }

    var seccion = crearElemento('section', 'tarjeta completa');
    seccion.appendChild(crearElemento('h2', '', 'Resumen del pedido'));
    seccion.appendChild(crearTablaCarrito(carrito));
    seccion.appendChild(crearElemento('p', 'ayuda', 'El importe final lo calcula el servidor con los precios vigentes.'));
    seccion.appendChild(crearFormularioEnvio(paqueterias));
    contenido.replaceChildren(seccion);
}

if (usuarioCarrito) dibujarCarrito();