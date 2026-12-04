'use strict';
dibujarMenu();

var formRegistro = document.getElementById('form');
formRegistro.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (formRegistro.password.value !== formRegistro.confirm.value) {
        mostrarMensaje('Las contraseñas no coinciden.', 'error');
        return;
    }
    var r = await llamarApi('/api/auth/register', {
        method: 'POST',
        body: {
            email: formRegistro.email.value.trim(),
            password: formRegistro.password.value,
            companyName: formRegistro.companyName.value,
            contactName: formRegistro.contactName.value,
            address: formRegistro.address.value,
            city: formRegistro.city.value,
            country: formRegistro.country.value,
            phone: formRegistro.phone.value
        }
    });
    if (!r.ok) { mostrarMensaje(r.message, 'error'); return; }
    guardarMensajeSiguientePagina('Registro exitoso. Ya puedes iniciar sesión.', 'ok');
    location.href = 'login.html';
});
