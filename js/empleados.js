'use strict';
dibujarMenu();

var usuarioEmpleados = exigirRol(['Admin']);

async function cargarEmpleados() {
    var r = await llamarApi('/api/employees');
    if (!r.ok) { mostrarMensaje(r.message, 'error'); return; }
    var t = crearTabla(['Id', 'Nombre', 'Puesto']);
    r.data.forEach(function (emp) {
        var fila = document.createElement('tr');
        agregarCelda(fila, emp.id);
        agregarCelda(fila, emp.firstName + ' ' + emp.lastName);
        agregarCelda(fila, emp.title);
        t.cuerpo.appendChild(fila);
    });
    document.getElementById('list').replaceChildren(t.envoltorio);
}
if (usuarioEmpleados) cargarEmpleados();
