const express = require('express');
const QRCode = require('qrcode');
const multer = require('multer');
const db = require('../config/database');
const { uploadFoto, deleteFoto } = require('../config/supabase');

const router = express.Router();

// Gunakan memoryStorage agar file tidak ditulis ke disk (kompatibel dengan Vercel)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (allowed.includes(file.mimetype)) cb(null, true);
        else cb(new Error('Format foto harus JPG, PNG, atau WebP'));
    }
});

// Get statistics
router.get('/stats', async (req, res) => {
    try {
        const [totalRows] = await db.execute('SELECT COUNT(*) as total FROM santri');
        const [maleRows] = await db.execute('SELECT COUNT(*) as male FROM santri WHERE jenis_kelamin = ?', ['L']);
        const [femaleRows] = await db.execute('SELECT COUNT(*) as female FROM santri WHERE jenis_kelamin = ?', ['P']);

        res.json({
            success: true,
            data: {
                total: totalRows[0].total,
                male: maleRows[0].male,
                female: femaleRows[0].female
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get all santri
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM santri ORDER BY kelas, nama');
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get santri by NIS
router.get('/:nis', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM santri WHERE nis = ?', [req.params.nis]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Santri tidak ditemukan' });
        }
        res.json({ success: true, data: rows[0] });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Get QR code for santri (JSON)
router.get('/:nis/qrcode', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT nis FROM santri WHERE nis = ?', [req.params.nis]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Santri tidak ditemukan' });
        }
        const qrData = await QRCode.toDataURL(req.params.nis, { margin: 2, width: 300 });
        res.json({ success: true, qrcode: qrData });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Download QR code as PNG
router.get('/:nis/qrcode/download', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT nis, nama FROM santri WHERE nis = ?', [req.params.nis]);
        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Santri tidak ditemukan' });
        }
        const buffer = await QRCode.toBuffer(req.params.nis, { margin: 2, width: 300, type: 'png' });
        const namaFile = `QR-${rows[0].nama.replace(/\s+/g, '-')}-${req.params.nis}.png`;
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Content-Disposition', `attachment; filename="${namaFile}"`);
        res.send(buffer);
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Create santri (with optional photo)
router.post('/', upload.single('foto'), async (req, res) => {
    try {
        const { nis, nama, jenis_kelamin, kelas, asrama } = req.body;
        if (!nis || !nama || !jenis_kelamin || !kelas) {
            return res.status(400).json({ success: false, message: 'NIS, nama, jenis kelamin, dan kelas wajib diisi' });
        }

        // Upload foto ke Supabase Storage jika ada
        let fotoUrl = null;
        if (req.file) {
            fotoUrl = await uploadFoto(req.file.buffer, req.file.mimetype, nis);
        }

        await db.execute(
            'INSERT INTO santri (nis, nama, jenis_kelamin, kelas, asrama, foto, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [nis, nama, jenis_kelamin, kelas || null, asrama || null, fotoUrl, 'aktif']
        );
        res.json({ success: true, message: 'Santri berhasil ditambahkan' });
    } catch (err) {
        if (err.code === '23505') { // PostgreSQL unique violation
            return res.status(400).json({ success: false, message: 'NIS sudah terdaftar' });
        }
        if (err.message && err.message.includes('foto')) {
            return res.status(400).json({ success: false, message: err.message });
        }
        res.status(500).json({ success: false, message: err.message });
    }
});

// Update santri (with optional photo)
router.put('/:nis', upload.single('foto'), async (req, res) => {
    try {
        const { nama, jenis_kelamin, kelas, asrama, status, keterangan } = req.body;
        const nis = req.params.nis;

        // Ambil foto lama untuk dihapus jika ada foto baru
        let fotoUrl = null;
        if (req.file) {
            const [oldRows] = await db.execute('SELECT foto FROM santri WHERE nis = ?', [nis]);
            // Hapus foto lama dari Supabase Storage
            if (oldRows[0]?.foto) {
                await deleteFoto(oldRows[0].foto);
            }
            // Upload foto baru ke Supabase Storage
            fotoUrl = await uploadFoto(req.file.buffer, req.file.mimetype, nis);
        }

        const [updatedRows] = await db.execute(
            fotoUrl !== null
                ? 'UPDATE santri SET nama = ?, jenis_kelamin = ?, kelas = ?, asrama = ?, foto = ?, status = ?, keterangan = ? WHERE nis = ? RETURNING nis'
                : 'UPDATE santri SET nama = ?, jenis_kelamin = ?, kelas = ?, asrama = ?, status = ?, keterangan = ? WHERE nis = ? RETURNING nis',
            fotoUrl !== null
                ? [nama, jenis_kelamin, kelas, asrama || null, fotoUrl, status || 'aktif', keterangan || null, nis]
                : [nama, jenis_kelamin, kelas, asrama || null, status || 'aktif', keterangan || null, nis]
        );

        if (updatedRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Santri tidak ditemukan' });
        }
        res.json({ success: true, message: 'Santri berhasil diupdate' });
    } catch (err) {
        if (err.message && err.message.includes('foto')) {
            return res.status(400).json({ success: false, message: err.message });
        }
        res.status(500).json({ success: false, message: err.message });
    }
});

// Delete santri (also delete photo from Supabase Storage)
router.delete('/:nis', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT foto FROM santri WHERE nis = ?', [req.params.nis]);
        const [deletedRows] = await db.execute('DELETE FROM santri WHERE nis = ? RETURNING nis', [req.params.nis]);
        if (deletedRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Santri tidak ditemukan' });
        }
        // Hapus foto dari Supabase Storage
        if (rows[0]?.foto) {
            await deleteFoto(rows[0].foto);
        }
        res.json({ success: true, message: 'Santri berhasil dihapus' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Update student status (aktif/izin)
router.patch('/:nis/status', async (req, res) => {
    try {
        const { status, keterangan } = req.body;
        const nis = req.params.nis;
        if (!status || !['aktif', 'izin'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status harus aktif atau izin' });
        }
        const [updatedRows] = await db.execute(
            'UPDATE santri SET status = ?, keterangan = ? WHERE nis = ? RETURNING nis',
            [status, status === 'izin' ? (keterangan || null) : null, nis]
        );
        if (updatedRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Santri tidak ditemukan' });
        }
        res.json({ success: true, message: 'Status berhasil diupdate' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;
