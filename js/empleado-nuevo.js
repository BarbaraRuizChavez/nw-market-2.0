'use strict';
dibujarMenu();

var usuarioNuevoEmpleado = exigirRol(['Admin']);
if (usuarioNuevoEmpleado) {
    var formEmpleado = document.getElementById('form');
    formEmpleado.addEventListener('submit', async function (e) {
        e.preventDefault();
        var cuerpo = {
            firstName: formEmpleado.firstName.value.trim(),
            lastName: formEmpleado.lastName.value.trim(),
            title: formEmpleado.title.value.trim() || null,
            email: formEmpleado.email.value.trim(),
            password: formEmpleado.password.value,
            role: formEmpleado.role.value
        };
        if (!cuerpo.firstName || !cuerpo.lastName || !cuerpo.email || !cuerpo.password) {
            mostrarMensaje('Completa nombre, apellido, correo y contraseña.', 'error');
            return;
        }
        var r = await llamarApi('/api/employees', { method: 'POST', body: cuerpo });
        if (!r.ok) { mostrarMensaje(r.message || 'No se pudo registrar al empleado.', 'error'); return; }
        guardarMensajeSiguientePagina(r.data && r.data.message ? r.data.message : 'Empleado registrado correctamente.', 'ok');
        location.href = 'empleados.html';
    });
}
