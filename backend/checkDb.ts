import pool from './src/config/db';

async function checkDb() {
  try {
    const [rows] = await pool.query("SHOW COLUMNS FROM orders");
    console.log(rows);
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}
checkDb();
