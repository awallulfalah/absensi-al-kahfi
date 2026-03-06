# E-Santri Attendance

Sistem absensi berbasis QR Code untuk Pondok Pesantren. Dibangun dengan Node.js, Express, MySQL, dan JavaScript.

## Fitur

- **Scan QR Code** – Setiap santri memiliki QR code unik (berbasis NIS) untuk absen
- **Jenis Absen** – Sholat 5 Waktu, Ngaji, dan jenis lainnya (CRUD di Pengaturan)
- **Manajemen Santri** – CRUD data santri (NIS, nama, jenis kelamin, kelas, asrama)
- **Laporan** – Laporan absensi berdasarkan tanggal dan jenis absen
- **Pengaturan** – CRUD jenis absen
- **Role Admin** – Satu role untuk pengelola

## Database

Struktur utama:

- **santri**: nis (PK), nama, jenis_kelamin (L/P), kelas, asrama
- **jenis_absen**: id, nama, deskripsi
- **absensi**: nis, jenis_absen_id, tanggal, waktu, status
- **admin**: username, password

## Instalasi

### 1. Clone dan install dependensi

```bash
cd "e:\sistem absensi"
npm install
```

### 2. Buat database MySQL

```bash
mysql -u root -p < database/schema.sql
```

Atau jalankan isi file `database/schema.sql` di phpMyAdmin / MySQL Workbench.

### 3. Konfigurasi

Salin `.env.example` ke `.env` dan sesuaikan:

```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=e_santri_attendance
PORT=3000
SESSION_SECRET=ubah-ini-di-production
```

### 4. Buat admin default

```bash
node database/seed.js
```

Login default: **username** `admin`, **password** `admin123`

### 5. Jalankan server

```bash
npm start
```

Buka http://localhost:3000

## Cara Menggunakan

1. Login dengan akun admin
2. **Data Santri** – Tambah santri. Setiap santri punya NIS unik. Klik "QR" untuk melihat/cetak QR code (NIS dikodekan di QR)
3. **Scanner** – Buka halaman Scanner, pilih jenis absen (Sholat 5 Waktu / Ngaji), arahkan kamera ke QR code santri
4. **Laporan** – Pilih jenis absen dan rentang tanggal, klik Tampilkan
5. **Pengaturan** – Tambah/edit/hapus jenis absen

## Generate QR Code Santri

QR code berisi NIS santri. Cetak dari halaman Data Santri dengan mengeklik tombol "QR" pada baris santri yang bersangkutan.
