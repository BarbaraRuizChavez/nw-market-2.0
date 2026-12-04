'use strict';
dibujarMenu();

var TAMANO_PAGINA = 12;
var paginaActual = 1, textoBusqueda = '';
var usuarioCatalogo = usuarioActual();
var cuadricula = document.getElementById('grid');
var zonaPaginador = document.getElementById('pager');
var cajaBusqueda = document.getElementById('q');

function agregarAlCarrito(producto, cantidad) {
    cantidad = parseInt(cantidad, 10);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 100) {
        mostrarMensaje('La cantidad debe estar entre 1 y 100.', 'error');
        return;
    }
    var existencias = producto.unitsInStock;
    var carrito = leerCarrito();
    var linea = carrito.find(function (i) { return i.productId === producto.id; });
    var enCarrito = linea ? linea.quantity : 0;

    // Si se pasa del stock: mensaje y no se agrega
    if (typeof existencias === 'number' && enCarrito + cantidad > existencias) {
        var disponibles = Math.max(0, existencias - enCarrito);
        mostrarMensaje("No hay esa cantidad de '" + producto.name + "'. Solo quedan " + disponibles + " disponible(s).", 'error');
        return;
    }

    if (linea) { linea.quantity = Math.min(100, linea.quantity + cantidad); linea.price = producto.price; linea.stock = existencias; }
    else carrito.push({ productId: producto.id, name: producto.name, price: producto.price, quantity: cantidad, stock: existencias });
    guardarCarrito(carrito);
    mostrarMensaje("'" + producto.name + "' agregado al carrito.", 'ok');
}

function crearTarjetaProducto(p) {
    var tarjeta = crearElemento('article', 'producto');
    tarjeta.appendChild(crearElemento('h3', '', p.name));
    tarjeta.appendChild(crearElemento('p', 'ayuda', p.quantityPerUnit || ''));
    tarjeta.appendChild(crearElemento('p', 'precio', formatoMoneda(p.price)));

    if (!p.inStock) {
        tarjeta.appendChild(crearElemento('p', 'ayuda', 'Agotado'));
    } else if (usuarioCatalogo && usuarioCatalogo.role === 'Customer') {
        var zona = crearElemento('div', 'agregar');
        var cantidad = document.createElement('input');
        cantidad.type = 'number'; cantidad.value = '1'; cantidad.min = '1'; cantidad.max = '100';
        cantidad.setAttribute('aria-label', 'Cantidad');
        var boton = crearElemento('button', 'boton chico', 'Agregar');
        boton.addEventListener('click', function () { agregarAlCarrito(p, cantidad.value); });
        zona.appendChild(cantidad); zona.appendChild(boton);
        tarjeta.appendChild(zona);
    }
    return tarjeta;
}

async function cargarProductos() {
    var ruta = textoBusqueda
        ? '/api/products/filtrar?q=' + encodeURIComponent(textoBusqueda) + '&p=' + paginaActual
        : '/api/products?page=' + paginaActual + '&pageSize=' + TAMANO_PAGINA;

    // Spinner espera la API
    mostrarCargando(cuadricula, 'Cargando productos...');
    var r = await llamarApi(ruta);

    // Si falla quitar spinner y avisar
    if (!r.ok) { cuadricula.replaceChildren(); mostrarMensaje(r.message, 'error'); return; }

    // Dibujar productos
    var productos = Array.isArray(r.data) ? r.data : ((r.data && (r.data.items || r.data.data)) || []);
    // /filtrar devuelve ProductFilterDto (productId/productName/unitPrice)
    productos = productos.map(function (p) {
        if (p.id === undefined && p.productId !== undefined) {
            return {
                id: p.productId, name: p.productName, quantityPerUnit: p.quantityPerUnit,
                price: p.unitPrice, inStock: (p.unitsInStock || 0) > 0, unitsInStock: p.unitsInStock
            };
        }
        return p;
    });
    cuadricula.replaceChildren();
    if (productos.length === 0) cuadricula.appendChild(crearElemento('p', 'vacio', 'No se encontraron productos.'));
    productos.forEach(function (p) { cuadricula.appendChild(crearTarjetaProducto(p)); });

    dibujarPaginador(zonaPaginador, paginaActual, productos.length, TAMANO_PAGINA, function (nueva) {
        paginaActual = nueva; cargarProductos(); window.scrollTo(0, 0);
    });
}

cajaBusqueda.addEventListener('change', function () {
    textoBusqueda = cajaBusqueda.value.replace(/[<>]/g, '').trim();
    paginaActual = 1;
    cargarProductos();
});
cargarProductos();