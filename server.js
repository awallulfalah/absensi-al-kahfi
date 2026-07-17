const express = require('express');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const pool = require('./config/database');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const santriRoutes = require('./routes/santri');
const absensiRoutes = require('./routes/absensi');
const jenisAbsenRoutes = require('./routes/jenis_absen');
const laporanRoutes = require('./routes/laporan');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    store: new pgSession({
        pool: pool,
        tableName: 'session'
    }),
    secret: process.env.SESSION_SECRET || 'e-santri-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Auth middleware
const requireAuth = (req, res, next) => {
    if (!req.session.adminId) {
        if (req.path.startsWith('/api/')) {
            return res.status(401).json({ success: false, message: 'Unauthorized' });
        }
        return res.redirect('/login');
    }
    next();
};

// Login page - HARUS sebelum protected routes
app.get('/login', (req, res) => {
    if (req.session.adminId) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Auth API
app.use('/auth', authRoutes);

// Serve static files (CSS, JS, images) but NOT HTML pages from root
app.use(express.static(path.join(__dirname, 'public'), {
    index: false, // Prevent serving index.html automatically
}));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Protected routes
app.use('/api/santri', requireAuth, santriRoutes);
app.use('/api/absensi', requireAuth, absensiRoutes);
app.use('/api/jenis-absen', requireAuth, jenisAbsenRoutes);
app.use('/api/laporan', requireAuth, laporanRoutes);
app.use('/', requireAuth, dashboardRoutes);

// 404
app.use((req, res) => res.status(404).send('Halaman tidak ditemukan'));

if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`Server berjalan di http://localhost:${PORT}`);
    });
}

// Export for Vercel serverless function
module.exports = app;
