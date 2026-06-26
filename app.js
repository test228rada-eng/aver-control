let currentIP = '';
let token = '';
let presetMode = 'Go'; // Set / Go

const $ = (id) => document.getElementById(id);
const API = (path) => `http://${currentIP}${path}`;

// Автопоиск
async function autoDiscover() {
    const results = $('discover-results');
    results.innerHTML = '<p>Идёт поиск по локальной сети...</p>';

    const ranges = ['192.168.1', '192.168.0', '10.0.0', '172.16'];
    const found = [];

    for (let range of ranges) {
        for (let i = 100; i <= 200; i += 8) { // ускоренный скан
            const ip = `${range}.${i}`;
            try {
                const res = await fetch(`http://${ip}/login_option`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: '{}',
                    signal: AbortSignal.timeout(800)
                });
                if (res.ok) found.push(ip);
            } catch (_) {}
        }
    }

    if (found.length) {
        results.innerHTML = '<p><strong>Найдены устройства:</strong></p>';
        found.forEach(ip => {
            const b = document.createElement('button');
            b.textContent = ip;
            b.onclick = () => { $('ip').value = ip; results.innerHTML = ''; };
            results.appendChild(b);
        });
    } else {
        results.innerHTML = '<p>Камера не найдена. Введите IP вручную.</p>';
    }
}

// Логин
async function login() {
    currentIP = $('ip').value.trim();
    const user = $('username').value;
    const pass = $('password').value;

    if (!currentIP) return showStatus('Введите IP-адрес', 'red');

    try {
        const resp = await fetch(API('/login_name'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: user, password: pass })
        });

        const data = await resp.json();
        if (data.msg === 'ok') {
            token = data.data.token;
            $('device-name').textContent = 'AVer VC520 Pro2';
            showScreen('control-screen');
            initPresets();
            localStorage.setItem('aver_last_ip', currentIP);
        } else {
            showStatus('Неверный логин/пароль', 'red');
        }
    } catch (e) {
        showStatus('Не удалось подключиться к камере', 'red');
    }
}

function showStatus(text, color = 'white') {
    const el = $('status');
    el.textContent = text;
    el.style.color = color;
}

function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $(screenId).classList.add('active');
}

// PTZ
async function ptzMove(axis, dir, cmd = 1) { // 1 = Start, 2 = Stop
    await fetch(API('/camera_move'), {
        method: 'POST',
        headers: {
            'Authorization': `bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            method: 'SetPtzf',
            axis: axis,
            dir: dir,
            cmd: cmd
        })
    });
}

// Presets
async function presetClick(num) {
    const operate = presetMode === 'Set' ? 1 : 0;
    await fetch(API('/camera_preset'), {
        method: 'POST',
        headers: { 'Authorization': `bearer ${token}` },
        body: JSON.stringify({
            method: 'SetPreset',
            operate: operate,
            id: num
        })
    });
}

function initPresets() {
    const grid = $('preset-grid');
    grid.innerHTML = '';
    for (let i = 0; i <= 9; i++) {
        const btn = document.createElement('div');
        btn.className = 'preset-btn';
        btn.textContent = i;
        btn.onclick = () => presetClick(i);
        grid.appendChild(btn);
    }
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // Load last IP
    if (localStorage.getItem('aver_last_ip')) {
        $('ip').value = localStorage.getItem('aver_last_ip');
    }

    $('auto-discover').addEventListener('click', autoDiscover);
    $('login-btn').addEventListener('click', login);
    $('back-btn').addEventListener('click', () => showScreen('login-screen'));

    // PTZ buttons
    document.querySelectorAll('.ptz-btn').forEach(btn => {
        const dir = btn.dataset.dir;
        let axis, direction;

        if (dir === 'up' || dir === 'down') axis = 1; // Tilt
        if (dir === 'left' || dir === 'right') axis = 0; // Pan
        if (dir === 'up' || dir === 'right') direction = 0;
        if (dir === 'down' || dir === 'left') direction = 1;

        const start = () => ptzMove(axis, direction, 1);
        const stop = () => ptzMove(axis, direction, 2);

        btn.addEventListener('mousedown', start);
        btn.addEventListener('mouseup', stop);
        btn.addEventListener('mouseleave', stop);
        btn.addEventListener('touchstart', (e) => { e.preventDefault(); start(); });
        btn.addEventListener('touchend', stop);
    });

    // Zoom
    $('zoom-in').addEventListener('mousedown', () => ptzMove(2, 0, 1));
    $('zoom-in').addEventListener('mouseup', () => ptzMove(2, 0, 2));
    $('zoom-out').addEventListener('mousedown', () => ptzMove(2, 1, 1));
    $('zoom-out').addEventListener('mouseup', () => ptzMove(2, 1, 2));

    // Preset tabs
    $('tab-set').addEventListener('click', () => {
        presetMode = 'Set';
        $('tab-set').classList.add('active');
        $('tab-go').classList.remove('active');
    });
    $('tab-go').addEventListener('click', () => {
        presetMode = 'Go';
        $('tab-go').classList.add('active');
        $('tab-set').classList.remove('active');
    });
});