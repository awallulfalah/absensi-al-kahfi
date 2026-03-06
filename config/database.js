const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

/**
 * Compatibility wrapper: converts MySQL-style `?` placeholders to
 * PostgreSQL-style `$1, $2, ...` placeholders, then executes the query.
 * Returns [rows] just like mysql2/promise, so all existing route code
 * works without changes.
 */
pool.execute = async function (sql, params = []) {
    let i = 0;
    const pgSql = sql.replace(/\?/g, () => `$${++i}`);
    const result = await pool.query(pgSql, params);
    return [result.rows, result];
};

module.exports = pool;
