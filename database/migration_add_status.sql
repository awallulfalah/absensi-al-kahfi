-- Migration: Tambah kolom status dan keterangan pada tabel santri (PostgreSQL / Supabase)
-- Jalankan di SQL Editor Supabase jika tabel santri sudah ada sebelumnya

ALTER TABLE santri
ADD COLUMN IF NOT EXISTS status VARCHAR(10) NOT NULL DEFAULT 'aktif',
ADD COLUMN IF NOT EXISTS keterangan TEXT DEFAULT NULL;

-- Tambah CHECK constraint untuk status
ALTER TABLE santri
DROP CONSTRAINT IF EXISTS santri_status_check;

ALTER TABLE santri
ADD CONSTRAINT santri_status_check CHECK (status IN ('aktif', 'izin'));

SELECT 'Migration selesai: kolom status dan keterangan berhasil ditambahkan' AS message;
