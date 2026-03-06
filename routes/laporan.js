const express = require('express');
const db = require('../config/database');

const router = express.Router();

// Get report by date range and jenis absen
router.get('/', async (req, res) => {
    try {
        const { tanggal_awal, tanggal_akhir, jenis_absen_id, jenis_kelamin } = req.query;
        console.log('===== LAPORAN API DEBUG =====');
        console.log('Query params received:', req.query);
        console.log('jenis_kelamin value:', jenis_kelamin, 'Type:', typeof jenis_kelamin);

        if (!tanggal_awal || !tanggal_akhir || !jenis_absen_id) {
            return res.status(400).json({ success: false, message: 'Parameter tanggal_awal, tanggal_akhir, dan jenis_absen_id wajib' });
        }

        // Build query with optional gender filter
        let query = `SELECT a.*, s.nama, s.nis, s.kelas, s.jenis_kelamin, j.nama as jenis_absen_nama
             FROM absensi a
             JOIN santri s ON a.nis = s.nis
             JOIN jenis_absen j ON a.jenis_absen_id = j.id
             WHERE a.tanggal BETWEEN ? AND ? AND a.jenis_absen_id = ?`;

        const params = [tanggal_awal, tanggal_akhir, jenis_absen_id];

        // Add gender filter if provided
        if (jenis_kelamin && (jenis_kelamin === 'L' || jenis_kelamin === 'P')) {
            query += ` AND s.jenis_kelamin = ?`;
            params.push(jenis_kelamin);
            console.log('✓ Gender filter APPLIED:', jenis_kelamin);
        } else {
            console.log('✗ Gender filter NOT applied. Reason: jenis_kelamin =', jenis_kelamin);
        }

        query += ` ORDER BY a.tanggal DESC, a.waktu DESC`;

        console.log('Final SQL:', query);
        console.log('Params:', params);
        console.log('=============================');

        const [rows] = await db.execute(query, params);
        console.log('Rows returned:', rows.length);

        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get daily report - semua santri dengan status hadir/izin/alpha
router.get('/harian', async (req, res) => {
    try {
        const { tanggal, jenis_absen_id, jenis_kelamin } = req.query;
        if (!tanggal || !jenis_absen_id) {
            return res.status(400).json({ success: false, message: 'Parameter tanggal dan jenis_absen_id wajib' });
        }

        let query = `SELECT s.nis, s.nama, s.kelas, s.jenis_kelamin,
                     a.waktu, a.tanggal,
                     s.status as student_status, s.keterangan,
                     CASE 
                       WHEN a.id IS NOT NULL THEN 'hadir'
                       WHEN s.status = 'izin' THEN 'izin'
                       ELSE 'alpha'
                     END as status_kehadiran
              FROM santri s
              LEFT JOIN absensi a ON s.nis = a.nis 
                AND a.jenis_absen_id = ? AND a.tanggal = ?`;

        const params = [jenis_absen_id, tanggal];

        if (jenis_kelamin && (jenis_kelamin === 'L' || jenis_kelamin === 'P')) {
            query += ` WHERE s.jenis_kelamin = ?`;
            params.push(jenis_kelamin);
        }

        query += ` ORDER BY s.kelas, s.nama`;

        const [rows] = await db.execute(query, params);
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get monthly report - rekap bulanan per santri
router.get('/bulanan', async (req, res) => {
    try {
        const { bulan, jenis_absen_id, jenis_kelamin } = req.query;
        if (!bulan || !jenis_absen_id) {
            return res.status(400).json({ success: false, message: 'Parameter bulan dan jenis_absen_id wajib' });
        }

        // Calculate date range for the month
        const [year, month] = bulan.split('-');
        const tanggalAwal = `${year}-${month}-01`;
        const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
        const tanggalAkhir = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;

        // Count effective days (days where at least one attendance record exists)
        const [hariRows] = await db.execute(
            `SELECT COUNT(DISTINCT tanggal) as total_hari FROM absensi WHERE jenis_absen_id = ? AND tanggal BETWEEN ? AND ?`,
            [jenis_absen_id, tanggalAwal, tanggalAkhir]
        );
        const totalHari = hariRows[0].total_hari;

        // Get per-student attendance count
        let query = `SELECT s.nis, s.nama, s.kelas, s.jenis_kelamin,
                     s.status as student_status,
                     COUNT(a.id) as hadir
              FROM santri s
              LEFT JOIN absensi a ON s.nis = a.nis 
                AND a.jenis_absen_id = ? AND a.tanggal BETWEEN ? AND ?`;

        const params = [jenis_absen_id, tanggalAwal, tanggalAkhir];

        if (jenis_kelamin && (jenis_kelamin === 'L' || jenis_kelamin === 'P')) {
            query += ` WHERE s.jenis_kelamin = ?`;
            params.push(jenis_kelamin);
        }

        query += ` GROUP BY s.nis, s.nama, s.kelas, s.jenis_kelamin, s.status
                   ORDER BY s.kelas, s.nama`;

        const [rows] = await db.execute(query, params);

        // Calculate izin and alpha for each student
        const data = rows.map(r => {
            const izin = r.student_status === 'izin' ? (totalHari - r.hadir) : 0;
            const alpha = totalHari - r.hadir - izin;
            return {
                nis: r.nis,
                nama: r.nama,
                kelas: r.kelas,
                jenis_kelamin: r.jenis_kelamin,
                hadir: r.hadir,
                izin: izin,
                alpha: Math.max(0, alpha)
            };
        });

        res.json({ success: true, data, total_hari: totalHari });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get summary report
router.get('/summary', async (req, res) => {
    try {
        const { tanggal, jenis_absen_id } = req.query;
        if (!tanggal || !jenis_absen_id) {
            return res.status(400).json({ success: false, message: 'Parameter tanggal dan jenis_absen_id wajib' });
        }

        const [statsRows] = await db.execute(
            `SELECT 
                COUNT(DISTINCT CASE WHEN s.jenis_kelamin = 'L' THEN a.nis END) as hadir_l,
                COUNT(DISTINCT CASE WHEN s.jenis_kelamin = 'P' THEN a.nis END) as hadir_p,
                (SELECT COUNT(*) FROM santri WHERE jenis_kelamin = 'L') as total_l,
                (SELECT COUNT(*) FROM santri WHERE jenis_kelamin = 'P') as total_p
             FROM absensi a
             JOIN santri s ON a.nis = s.nis
             WHERE a.tanggal = ? AND a.jenis_absen_id = ?`,
            [tanggal, jenis_absen_id]
        );

        res.json({ success: true, data: statsRows[0] });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;
