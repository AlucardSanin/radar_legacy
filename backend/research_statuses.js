const mysql = require('mysql2/promise');
require('dotenv').config({ path: '../.env' });

async function getStatuses() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST ?? 'localhost',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'radar_db'
  });

  try {
    const [rows] = await pool.query('SELECT DISTINCT status FROM orders');
    console.log('Statuses in DB:', rows);
    
    const [delivered] = await pool.query('SELECT id, order_code, status, delivered_at FROM orders WHERE status LIKE "%entregad%"');
    console.log('Orders with status containing "entregad":', delivered);
    
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

getStatuses();
