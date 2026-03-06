-- Migration: Tambah kolom foto pada tabel santri (PostgreSQL / Supabase)
-- Jalankan di SQL Editor Supabase jika tabel santri sudah ada sebelumnya

ALTER TABLE santri ADD COLUMN IF NOT EXISTS foto VARCHAR(255) DEFAULT NULL;
