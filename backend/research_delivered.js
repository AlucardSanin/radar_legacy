const mysql = require('mysql2/promise');
require('dotenv').config({ path: '../.env' });

async function checkDelivered() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST ?? 'localhost',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'radar_db'
  });

  try {
    const [rows] = await pool.query(`
      SELECT o.id, o.order_code, o.status, o.delivered_at, w.id as warranty_id 
      FROM orders o 
      LEFT JOIN warranties w ON o.id = w.order_id 
      WHERE o.status = 'Entregado'
    `);
    console.log('--- DELIVERED ORDERS STATUS ---');
    console.log(JSON.stringify(rows, null, 2));
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkDelivered();
