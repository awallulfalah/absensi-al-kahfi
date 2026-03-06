const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const BUCKET = 'santri-foto';

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.warn('[Supabase] SUPABASE_URL atau SUPABASE_SERVICE_KEY belum dikonfigurasi di .env');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

/**
 * Upload foto santri ke Supabase Storage.
 * @param {Buffer} buffer  - Buffer file gambar
 * @param {string} mimetype - MIME type file (mis. image/jpeg)
 * @param {string} nis     - NIS santri, digunakan sebagai nama file
 * @returns {Promise<string>} Public URL file yang di-upload
 */
async function uploadFoto(buffer, mimetype, nis) {
    const ext = mimetype.split('/')[1] || 'jpg';
    const filename = `${nis}.${ext}`;

    const { error } = await supabase.storage
        .from(BUCKET)
        .upload(filename, buffer, {
            contentType: mimetype,
            upsert: true // overwrite jika file sudah ada
        });

    if (error) throw new Error(`Gagal upload foto: ${error.message}`);

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
    return data.publicUrl;
}

/**
 * Hapus foto santri dari Supabase Storage berdasarkan URL publiknya.
 * @param {string} fotoUrl - Public URL foto yang ingin dihapus
 */
async function deleteFoto(fotoUrl) {
    if (!fotoUrl) return;
    try {
        // Ekstrak nama file dari URL
        const url = new URL(fotoUrl);
        const parts = url.pathname.split(`/${BUCKET}/`);
        if (parts.length < 2) return;
        const filename = parts[1];

        await supabase.storage.from(BUCKET).remove([filename]);
    } catch (e) {
        console.warn('[Supabase] Gagal menghapus foto:', e.message);
    }
}

module.exports = { uploadFoto, deleteFoto };
