const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/database');

const router = express.Router();

router.get('/check', (req, res) => {
    if (req.session.adminId) {
        return res.json({ success: true, nama: req.session.adminName });
    }
    res.status(401).json({ success: false });
});

router.post('/login', async (req, res) => {
    try {
        const username = req.body?.username?.trim();
        const password = req.body?.password;
        if (!username || !password) {
            return res.status(400).json({ success: false, message: 'Username dan password wajib diisi' });
        }
        const [rows] = await db.execute('SELECT * FROM admin WHERE username = ?', [username]);
        if (rows.length === 0) {
            return res.status(401).json({ success: false, message: 'Username atau password salah' });
        }
        const valid = await bcrypt.compare(password, rows[0].password);
        if (!valid) {
            return res.status(401).json({ success: false, message: 'Username atau password salah' });
        }
        req.session.adminId = rows[0].id;
        req.session.adminName = rows[0].nama;
        res.json({ success: true, redirect: '/' });
    } catch (err) {
        console.error('Login error:', err);
        const msg = err.code === 'ECONNREFUSED' || err.code === '28P01' || err.code === '3D000'
            ? 'Database tidak dapat diakses. Periksa konfigurasi DATABASE_URL.'
            : err.message;
        res.status(500).json({ success: false, message: msg });
    }
});

router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

module.exports = router;
