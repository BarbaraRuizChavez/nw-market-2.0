'use strict';
dibujarMenu();

var usuarioAdmin = exigirRol(['Admin', 'Employee']);
if (usuarioAdmin) {
    document.getElementById('sesion').textContent = 'Sesión de ' + nombreRol(usuarioAdmin.role).toLowerCase() + ': ' + usuarioAdmin.email;
    if (usuarioAdmin.role === 'Admin') {
        document.querySelectorAll('[data-admin]').forEach(function (el) { el.hidden = false; });
    }
}
