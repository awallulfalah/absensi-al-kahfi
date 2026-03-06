const express = require('express');
const path = require('path');

const router = express.Router();

router.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

router.get('/scanner', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'scanner.html'));
});

router.get('/santri', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'santri.html'));
});

router.get('/laporan', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'laporan.html'));
});

router.get('/laporan-bulanan', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'laporan-bulanan.html'));
});

router.get('/pengaturan', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'pengaturan.html'));
});

module.exports = router;
