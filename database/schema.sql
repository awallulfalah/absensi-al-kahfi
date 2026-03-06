-- E-Santri Attendance - Database Schema (PostgreSQL / Supabase)
-- Jalankan script ini di SQL Editor Supabase

-- Tabel Admin
CREATE TABLE IF NOT EXISTS admin (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    nama VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabel Santri (siswa)
CREATE TABLE IF NOT EXISTS santri (
    nis VARCHAR(20) PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    jenis_kelamin VARCHAR(1) NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
    kelas VARCHAR(50) NOT NULL,
    asrama VARCHAR(100) DEFAULT NULL,
    status VARCHAR(10) NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'izin')),
    keterangan TEXT DEFAULT NULL,
    foto VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger untuk update kolom updated_at secara otomatis
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_santri_updated_at
    BEFORE UPDATE ON santri
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Tabel Jenis Absen (Sholat 5 Waktu, Ngaji, dll)
CREATE TABLE IF NOT EXISTS jenis_absen (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    deskripsi TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabel Absensi
CREATE TABLE IF NOT EXISTS absensi (
    id SERIAL PRIMARY KEY,
    nis VARCHAR(20) NOT NULL,
    jenis_absen_id INT NOT NULL,
    tanggal DATE NOT NULL,
    waktu TIME NOT NULL,
    status VARCHAR(10) DEFAULT 'hadir' CHECK (status IN ('hadir', 'terlambat', 'izin', 'alfa')),
    keterangan TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (nis) REFERENCES santri(nis) ON DELETE CASCADE,
    FOREIGN KEY (jenis_absen_id) REFERENCES jenis_absen(id) ON DELETE CASCADE,
    UNIQUE (nis, jenis_absen_id, tanggal)
);

-- Insert data default jenis absen (hanya jika belum ada)
INSERT INTO jenis_absen (nama, deskripsi)
SELECT 'Sholat 5 Waktu', 'Absensi sholat wajib 5 waktu'
WHERE NOT EXISTS (SELECT 1 FROM jenis_absen WHERE nama = 'Sholat 5 Waktu');

INSERT INTO jenis_absen (nama, deskripsi)
SELECT 'Ngaji', 'Absensi kegiatan ngaji/belajar Al-Quran'
WHERE NOT EXISTS (SELECT 1 FROM jenis_absen WHERE nama = 'Ngaji');

-- Jalankan database/seed.js untuk membuat admin default (username: admin, password: admin123)
