const { Client } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function seed() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
    });
    await client.connect();

    const hashedPassword = await bcrypt.hash('admin123', 10);

    // Upsert admin (insert or update if already exists)
    await client.query(
        `INSERT INTO admin (username, password, nama)
         VALUES ($1, $2, $3)
         ON CONFLICT (username) DO UPDATE SET password = $4`,
        ['admin', hashedPassword, 'Administrator', hashedPassword]
    );
    console.log('Admin seeded: username=admin, password=admin123');

    // Sample santri (insert if not exists)
    const samples = [
        ['2024-098812', 'Ahmad Rizky Pratama', 'L', '11 - Tahfidz A', 'Al-Fath'],
        ['2024-098813', 'Muhammad Yusuf', 'L', '12-B', 'Al-Fath'],
        ['2024-098814', 'Siti Fatimah', 'P', '12-A', 'Aisyah']
    ];
    for (const [nis, nama, jk, kelas, asrama] of samples) {
        await client.query(
            `INSERT INTO santri (nis, nama, jenis_kelamin, kelas, asrama)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (nis) DO NOTHING`,
            [nis, nama, jk, kelas, asrama]
        );
    }
    console.log('Sample santri added (if not exists)');

    await client.end();
}

seed().catch(console.error);
