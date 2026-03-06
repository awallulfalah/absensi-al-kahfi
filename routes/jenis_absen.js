const express = require('express');
const db = require('../config/database');

const router = express.Router();

// Get all jenis absen
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM jenis_absen ORDER BY id');
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Create jenis absen
router.post('/', async (req, res) => {
    try {
        const { nama, deskripsi } = req.body;
        if (!nama) {
            return res.status(400).json({ success: false, message: 'Nama wajib diisi' });
        }
        const [result] = await db.execute(
            'INSERT INTO jenis_absen (nama, deskripsi) VALUES (?, ?) RETURNING id',
            [nama, deskripsi || null]
        );
        res.json({ success: true, message: 'Jenis absen berhasil ditambahkan', id: result[0].id });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Update jenis absen
router.put('/:id', async (req, res) => {
    try {
        const { nama, deskripsi } = req.body;
        const { id } = req.params;
        const [updatedRows] = await db.execute(
            'UPDATE jenis_absen SET nama = ?, deskripsi = ? WHERE id = ? RETURNING id',
            [nama, deskripsi || null, id]
        );
        if (updatedRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jenis absen tidak ditemukan' });
        }
        res.json({ success: true, message: 'Jenis absen berhasil diupdate' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Delete jenis absen
router.delete('/:id', async (req, res) => {
    try {
        const [deletedRows] = await db.execute('DELETE FROM jenis_absen WHERE id = ? RETURNING id', [req.params.id]);
        if (deletedRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jenis absen tidak ditemukan' });
        }
        res.json({ success: true, message: 'Jenis absen berhasil dihapus' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;
