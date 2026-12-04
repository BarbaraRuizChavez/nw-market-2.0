'use strict';
dibujarMenu();

var usuarioEmpleados = exigirRol(['Admin']);

async function cargarEmpleados() {
    var lista = document.getElementById('list');

    // Spinner espera la API
    mostrarCargando(lista, 'Cargando empleados...');
    var r = await llamarApi('/api/employees');

    // quitarlo spinner y avisar
    if (!r.ok) { lista.replaceChildren(); mostrarMensaje(r.message, 'error'); return; }

    // Tabla de empleados
    var t = crearTabla(['Id', 'Nombre', 'Puesto']);
    r.data.forEach(function (emp) {
        var fila = document.createElement('tr');
        agregarCelda(fila, emp.id);
        agregarCelda(fila, emp.firstName + ' ' + emp.lastName);
        agregarCelda(fila, emp.title);
        t.cuerpo.appendChild(fila);
    });
    lista.replaceChildren(t.envoltorio);
}
if (usuarioEmpleados) cargarEmpleados();