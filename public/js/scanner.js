let html5QrCode;
let currentJenisId = 1;
let summaryInterval;
let jenisAbsenList = [{ id: 1, nama: 'Sholat 5 Waktu' }, { id: 2, nama: 'Ngaji' }];

// Debounce mechanism untuk mencegah scan duplikat
let lastScannedCode = null;
let lastScannedTime = 0;
const SCAN_COOLDOWN = 3000; // 3 detik cooldown

function initClock() {
    function update() {
        const now = new Date();
        const h = String(now.getHours()).padStart(2, '0');
        const m = String(now.getMinutes()).padStart(2, '0');
        const s = String(now.getSeconds()).padStart(2, '0');
        const elH = document.getElementById('clock-h');
        const elM = document.getElementById('clock-m');
        const elS = document.getElementById('clock-s');
        if (elH) elH.textContent = h;
        if (elM) elM.textContent = m;
        if (elS) elS.textContent = s;
    }
    update();
    setInterval(update, 1000);
}

function showNotification(message, type = 'info', title = '', duration = 4000) {
    const container = document.getElementById('notificationContainer');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;

    // Set default titles based on type
    if (!title) {
        switch (type) {
            case 'success':
                title = 'Berhasil!';
                break;
            case 'error':
                title = 'Perhatian!';
                break;
            case 'warning':
                title = 'Peringatan!';
                break;
            case 'info':
                title = 'Informasi';
                break;
        }
    }

    // Icon mapping
    const icons = {
        success: 'check_circle',
        error: 'error',
        warning: 'warning',
        info: 'info'
    };

    notification.innerHTML = `
        <div class="notification-icon">
            <span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1">${icons[type]}</span>
        </div>
        <div class="notification-content">
            <div class="notification-title">${escapeHtml(title)}</div>
            <div class="notification-message">${escapeHtml(message)}</div>
        </div>
        <div class="notification-close">
            <span class="material-symbols-outlined" style="font-size: 18px">close</span>
        </div>
        <div class="notification-progress" style="width: 100%; transition-duration: ${duration}ms"></div>
    `;

    container.appendChild(notification);

    // Animate in
    setTimeout(() => notification.classList.add('show'), 10);

    // Start progress bar
    setTimeout(() => {
        const progress = notification.querySelector('.notification-progress');
        if (progress) progress.style.width = '0%';
    }, 50);

    // Close button functionality
    const closeBtn = notification.querySelector('.notification-close');
    closeBtn.addEventListener('click', () => {
        removeNotification(notification);
    });

    // Auto remove
    const timeout = setTimeout(() => {
        removeNotification(notification);
    }, duration);

    // Store timeout so we can clear it if manually closed
    notification._timeout = timeout;

    function removeNotification(notif) {
        clearTimeout(notif._timeout);
        notif.classList.remove('show');
        notif.classList.add('hide');
        setTimeout(() => notif.remove(), 400);
    }
}


async function loadSummary() {
    try {
        const res = await fetch(`/api/absensi/today-summary/${currentJenisId}`);
        if (res.status === 401) { window.location.href = '/login'; return; }
        const data = await res.json();
        if (!data.success) return;

        document.getElementById('count-santri').textContent =
            `${data.santri.hadir}/${data.santri.total}`;
        document.getElementById('count-santriwati').textContent =
            `${data.santriwati.hadir}/${data.santriwati.total}`;

        const santriList = document.getElementById('list-santri');
        const santriwatiList = document.getElementById('list-santriwati');

        const listSantri = data.listSantri || [];
        const listSantriwati = data.listSantriwati || [];

        function renderItem(s, i) {
            const hadir = s.status === 'hadir' || s.waktu;
            const isIzin = s.student_status === 'izin';
            let nisDetail = s.nis ? `NIS: ${s.nis}` : '-';
            let keteranganDetail = '';
            if (isIzin && s.keterangan) {
                keteranganDetail = `Izin: ${s.keterangan}`;
            } else if (isIzin) {
                keteranganDetail = 'Izin';
            }
            const statusClass = hadir ? 'text-primary' : (isIzin ? 'text-orange-500' : 'text-red-500');
            const statusIcon = hadir ? 'check_circle' : (isIzin ? 'cancel' : 'cancel');
            const initials = (n) => (n || '').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
            const avatar = s.foto
                ? `<img src="/uploads/${s.foto}" alt="" class="w-full h-full object-cover">`
                : `<span class="material-symbols-outlined text-primary text-lg">person</span>`;

            // Manual check-in button (only for absent students)
            const manualButton = !hadir ? `
                <button 
                    data-action="manual-checkin" 
                    data-nis="${escapeHtml(s.nis)}" 
                    data-nama="${escapeHtml(s.nama)}"
                    class="p-1.5 rounded-lg bg-primary/10 hover:bg-primary hover:text-white text-primary transition-all shrink-0"
                    title="Check-in manual">
                    <span class="material-symbols-outlined text-lg">add_circle</span>
                </button>
            ` : '';

            const keteranganLine = keteranganDetail
                ? `<p class="text-[10px] text-orange-500 truncate">📋 ${escapeHtml(keteranganDetail)}</p>`
                : '';

            return `
            <div class="flex items-center gap-3 rounded-xl border ${hadir && i === 0 ? 'border-2 border-primary bg-primary/5 shadow-inner' : (isIzin ? 'border-orange-200 bg-orange-50' : 'border-primary/5')} p-3">
                <div class="h-10 w-10 shrink-0 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                    ${avatar}
                </div>
                <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-semibold text-[#0d1b11]">${escapeHtml(s.nama)}</p>
                    <p class="text-[10px] ${statusClass}">${nisDetail}</p>
                    ${keteranganLine}
                </div>
                ${manualButton}
                <span class="material-symbols-outlined ${statusClass} text-xl shrink-0">${statusIcon}</span>
            </div>
        `;
        }

        santriList.innerHTML = listSantri.length > 0
            ? listSantri.slice(0, 15).map((s, i) => renderItem(s, i)).join('')
            : '<div class="text-center py-8 text-[#4c9a5f] text-sm">Belum ada data santri</div>';

        santriwatiList.innerHTML = listSantriwati.length > 0
            ? listSantriwati.slice(0, 15).map((s, i) => renderItem(s, i)).join('')
            : '<div class="text-center py-8 text-[#4c9a5f] text-sm">Belum ada data santriwati</div>';
    } catch (e) {
        console.error(e);
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

function showScanResult(santri, waktu) {
    const card = document.getElementById('scanResult');
    document.getElementById('resultName').textContent = santri.nama;
    document.getElementById('resultId').textContent = `ID: ${santri.nis}`;
    document.getElementById('resultClass').textContent = santri.kelas || '-';
    document.getElementById('resultAsrama').textContent = santri.asrama ? `Gedung ${santri.asrama}` : '-';
    document.getElementById('resultTime').textContent = waktu ? `TODAY ${waktu}` : 'TODAY -';
    card.classList.add('visible');
    loadSummary();
}

async function onScanSuccess(decodedText) {
    // Debounce check: ignore jika scan code yang sama dalam waktu cooldown
    const now = Date.now();
    if (decodedText === lastScannedCode && (now - lastScannedTime) < SCAN_COOLDOWN) {
        return; // Skip scan duplikat
    }

    // Update last scanned info
    lastScannedCode = decodedText;
    lastScannedTime = now;

    try {
        const res = await fetch('/api/absensi/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nis: decodedText, jenis_absen_id: currentJenisId })
        });
        if (res.status === 401) { window.location.href = '/login'; return; }
        const data = await res.json();

        if (data.success) {
            const now = new Date();
            const waktu = now.toTimeString().slice(0, 8);
            showScanResult(data.santri, waktu);
        } else {
            if (data.santri) {
                showScanResult(data.santri, '-');
                showNotification(data.message || 'Santri sudah melakukan absen hari ini', 'warning', 'Duplikat Absensi');
            } else {
                showNotification(data.message || 'Scan gagal', 'error', 'Scan Gagal');
            }
        }
    } catch (e) {
        showNotification('Gagal menyimpan absensi. Periksa koneksi server.', 'error', 'Koneksi Gagal');
    }
}

async function manualCheckin(nis, nama) {
    try {
        const res = await fetch('/api/absensi/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nis: nis, jenis_absen_id: currentJenisId })
        });
        if (res.status === 401) { window.location.href = '/login'; return; }
        const data = await res.json();

        if (data.success) {
            showNotification(`${nama} berhasil di-check-in secara manual`, 'success', 'Check-in Berhasil');
            loadSummary(); // Refresh the list
        } else {
            showNotification(data.message || 'Gagal melakukan check-in manual', 'warning', 'Check-in Gagal');
        }
    } catch (e) {
        showNotification('Gagal menyimpan absensi. Periksa koneksi server.', 'error', 'Koneksi Gagal');
    }
}

async function startScanner() {
    try {
        html5QrCode = new Html5Qrcode("reader");
        await html5QrCode.start(
            { facingMode: "environment" },
            { fps: 10, qrbox: { width: 300, height: 300 } },
            onScanSuccess,
            () => { }
        );
    } catch (e) {
        document.getElementById('reader').innerHTML =
            '<div class="absolute inset-0 flex items-center justify-center text-white p-8 text-center">Akses kamera ditolak. Izinkan akses kamera untuk scan QR code.</div>';
    }
}

function stopScanner() {
    if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop();
    }
}

async function loadJenisAbsen() {
    try {
        const res = await fetch('/api/jenis-absen');
        if (res.status === 401) { window.location.href = '/login'; return; }
        const data = await res.json();
        if (data.success && data.data.length > 0) {
            jenisAbsenList = data.data;
            const select = document.getElementById('jenisAbsenSelect');
            select.innerHTML = jenisAbsenList.map(j => `
                <option value="${j.id}">${escapeHtml(j.nama)}</option>
            `).join('');
            if (jenisAbsenList[0]) currentJenisId = jenisAbsenList[0].id;
        } else {
            // Default options jika API gagal
            document.getElementById('jenisAbsenSelect').innerHTML = `
                <option value="1">Sholat 5 Waktu</option>
                <option value="2">Ngaji</option>
            `;
        }
    } catch (e) {
        // Default options jika API error
        document.getElementById('jenisAbsenSelect').innerHTML = `
            <option value="1">Sholat 5 Waktu</option>
            <option value="2">Ngaji</option>
        `;
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    initClock();
    await loadJenisAbsen();
    loadSummary();
    summaryInterval = setInterval(loadSummary, 5000);

    // Event listener untuk dropdown jenis absen
    document.getElementById('jenisAbsenSelect').addEventListener('change', (e) => {
        currentJenisId = parseInt(e.target.value);
        loadSummary();
    });

    // Event listeners for manual check-in buttons
    document.getElementById('list-santri').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="manual-checkin"]');
        if (btn) {
            const nis = btn.dataset.nis;
            const nama = btn.dataset.nama;
            manualCheckin(nis, nama);
        }
    });

    document.getElementById('list-santriwati').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="manual-checkin"]');
        if (btn) {
            const nis = btn.dataset.nis;
            const nama = btn.dataset.nama;
            manualCheckin(nis, nama);
        }
    });

    startScanner();
});

window.addEventListener('beforeunload', stopScanner);
