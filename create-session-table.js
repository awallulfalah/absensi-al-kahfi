const pool = require('./config/database');

async function createTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS "session" (
              "sid" varchar NOT NULL COLLATE "default",
              "sess" json NOT NULL,
              "expire" timestamp(6) NOT NULL
            ) WITH (OIDS=FALSE);
        `);
        console.log('Table created');
        await pool.query(`
            ALTER TABLE "session" ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE;
        `).catch(e => console.log('Primary key may already exist'));
        await pool.query(`
            CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
        `);
        console.log('Session table ready.');
    } catch (err) {
        console.error('Error creating session table:', err);
    } finally {
        process.exit();
    }
}

createTable();
