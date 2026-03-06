const express = require('express');
const db = require('../config/database');

const router = express.Router();

// Scan/record attendance
router.post('/scan', async (req, res) => {
    try {
        const { nis, jenis_absen_id } = req.body;
        if (!nis || !jenis_absen_id) {
            return res.status(400).json({ success: false, message: 'NIS dan jenis absen wajib' });
        }

        const [santri] = await db.execute('SELECT * FROM santri WHERE nis = ?', [nis]);
        if (santri.length === 0) {
            return res.status(404).json({ success: false, message: 'Santri tidak ditemukan' });
        }

        const today = new Date().toISOString().split('T')[0];
        const now = new Date().toTimeString().split(' ')[0];

        // Check if already scanned today
        const [existing] = await db.execute(
            'SELECT id FROM absensi WHERE nis = ? AND jenis_absen_id = ? AND tanggal = ?',
            [nis, jenis_absen_id, today]
        );
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Santri sudah melakukan absen hari ini',
                santri: santri[0]
            });
        }

        await db.execute(
            'INSERT INTO absensi (nis, jenis_absen_id, tanggal, waktu, status) VALUES (?, ?, ?, ?, ?)',
            [nis, jenis_absen_id, today, now, 'hadir']
        );

        res.json({
            success: true,
            message: 'Absensi berhasil dicatat',
            santri: santri[0],
            waktu: now,
            tanggal: today
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get today's attendance by jenis
router.get('/today/:jenisAbsenId', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const [rows] = await db.execute(
            `SELECT s.*, a.waktu, a.status 
             FROM absensi a 
             JOIN santri s ON a.nis = s.nis 
             WHERE a.jenis_absen_id = ? AND a.tanggal = ?
             ORDER BY a.waktu DESC`,
            [req.params.jenisAbsenId, today]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get attendance summary for today (for scanner view)
router.get('/today-summary/:jenisAbsenId', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const jenisId = req.params.jenisAbsenId;

        const [rowsL] = await db.execute(
            'SELECT COUNT(*) as total FROM santri WHERE jenis_kelamin = ?',
            ['L']
        );
        const [rowsP] = await db.execute(
            'SELECT COUNT(*) as total FROM santri WHERE jenis_kelamin = ?',
            ['P']
        );
        const totalL = rowsL[0].total;
        const totalP = rowsP[0].total;

        const [hadirL] = await db.execute(
            `SELECT COUNT(DISTINCT a.nis) as hadir FROM absensi a 
             JOIN santri s ON a.nis = s.nis 
             WHERE a.jenis_absen_id = ? AND a.tanggal = ? AND s.jenis_kelamin = ?`,
            [jenisId, today, 'L']
        );
        const [hadirP] = await db.execute(
            `SELECT COUNT(DISTINCT a.nis) as hadir FROM absensi a 
             JOIN santri s ON a.nis = s.nis 
             WHERE a.jenis_absen_id = ? AND a.tanggal = ? AND s.jenis_kelamin = ?`,
            [jenisId, today, 'P']
        );

        const [recent] = await db.execute(
            `SELECT s.*, a.waktu FROM absensi a 
             JOIN santri s ON a.nis = s.nis 
             WHERE a.jenis_absen_id = ? AND a.tanggal = ?
             ORDER BY a.waktu DESC LIMIT 20`,
            [jenisId, today]
        );

        // Daftar lengkap santri (L) dengan status absen hari ini
        const [allSantriL] = await db.execute(
            `SELECT s.nis, s.nama, s.kelas, s.jenis_kelamin, s.foto, s.status as student_status, s.keterangan, a.waktu, a.status
             FROM santri s
             LEFT JOIN absensi a ON s.nis = a.nis AND a.jenis_absen_id = ? AND a.tanggal = ?
             WHERE s.jenis_kelamin = 'L'
             ORDER BY (a.waktu IS NOT NULL) DESC, a.waktu DESC, s.nama ASC`,
            [jenisId, today]
        );

        // Daftar lengkap santriwati (P) dengan status absen hari ini
        const [allSantriP] = await db.execute(
            `SELECT s.nis, s.nama, s.kelas, s.jenis_kelamin, s.foto, s.status as student_status, s.keterangan, a.waktu, a.status
             FROM santri s
             LEFT JOIN absensi a ON s.nis = a.nis AND a.jenis_absen_id = ? AND a.tanggal = ?
             WHERE s.jenis_kelamin = 'P'
             ORDER BY (a.waktu IS NOT NULL) DESC, a.waktu DESC, s.nama ASC`,
            [jenisId, today]
        );

        res.json({
            success: true,
            santri: { total: totalL, hadir: hadirL[0]?.hadir || 0 },
            santriwati: { total: totalP, hadir: hadirP[0]?.hadir || 0 },
            recent: recent,
            listSantri: allSantriL || [],
            listSantriwati: allSantriP || []
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;
