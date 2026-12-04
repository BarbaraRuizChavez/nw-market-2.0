'use strict';
dibujarMenu();

var formLogin = document.getElementById('form');
var botonLogin = formLogin.querySelector('button[type="submit"]');
var ayudaCaptcha = document.getElementById('captcha-help');
var tokenCaptcha = '';
var idWidget = null;
var claveTurnstile = String(TURNSTILE_SITEKEY || '').trim();

function errorCaptcha(mensaje) {
    tokenCaptcha = '';
    botonLogin.disabled = true;
    mostrarMensaje(mensaje, 'error');
}

function iniciarTurnstile() {
    if (!claveTurnstile) {
        botonLogin.disabled = true;
        ayudaCaptcha.textContent = 'Falta configurar la clave pública de Turnstile en js/config.js.';
        return;
    }
    if (!window.turnstile) {
        errorCaptcha('No se pudo cargar la verificación de seguridad. Recarga la página e inténtalo de nuevo.');
        return;
    }
    idWidget = window.turnstile.render('#turnstile-widget', {
        sitekey: claveTurnstile,
        action: 'login',
        callback: function (token) { tokenCaptcha = token; botonLogin.disabled = !tokenCaptcha; },
        'expired-callback': function () { errorCaptcha('La verificación expiró. Complétala de nuevo.'); },
        'error-callback': function () { errorCaptcha('No se pudo completar la verificación. Inténtalo de nuevo.'); }
    });
}

botonLogin.disabled = true;
var scriptTurnstile = document.getElementById('turnstile-api');
if (window.turnstile) iniciarTurnstile();
else {
    scriptTurnstile.addEventListener('load', iniciarTurnstile, { once: true });
    scriptTurnstile.addEventListener('error', function () {
        errorCaptcha('No se pudo cargar la verificación de seguridad. Recarga la página e inténtalo de nuevo.');
    }, { once: true });
}

formLogin.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!tokenCaptcha) { mostrarMensaje('Completa la verificación CAPTCHA para continuar.', 'error'); return; }

    // 3 intentos fallidos = 1 minuto de espera
    var bloqueoHasta = parseInt(sessionStorage.getItem('nw_lock') || '0', 10);
    if (Date.now() < bloqueoHasta) {
        mostrarMensaje('Demasiados intentos. Espera ' + Math.ceil((bloqueoHasta - Date.now()) / 1000) + ' s.', 'error');
        return;
    }

    botonLogin.disabled = true;
    var token = tokenCaptcha;
    tokenCaptcha = '';
    try {
        var r = await llamarApi('/api/auth/login', {
            method: 'POST',
            body: { email: formLogin.email.value.trim(), password: formLogin.password.value, turnstileToken: token }
        });
        formLogin.password.value = '';
        if (idWidget !== null && window.turnstile) window.turnstile.reset(idWidget);

        if (!r.ok) {
            var fallos = parseInt(sessionStorage.getItem('nw_fails') || '0', 10) + 1;
            if (r.status === 400 || r.status === 401 || r.status === 429) {
                if (fallos >= 3) { sessionStorage.setItem('nw_lock', String(Date.now() + 60000)); fallos = 0; }
                sessionStorage.setItem('nw_fails', String(fallos));
            }
            mostrarMensaje(r.message || 'Correo o contraseña incorrectos.', 'error');
            return;
        }
        sessionStorage.removeItem('nw_fails'); sessionStorage.removeItem('nw_lock');
        guardarToken(r.data.token);
        var siguiente = new URLSearchParams(location.search).get('next');
        location.href = /^[a-z-]+\.html$/.test(siguiente || '') ? siguiente : (r.data.role === 'Customer' ? 'index.html' : 'admin.html');
    } finally {
        botonLogin.disabled = !tokenCaptcha;
    }
});
