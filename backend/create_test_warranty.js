const mysql = require('mysql2/promise');
require('dotenv').config({ path: '../.env' });

async function createTestWarranty() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST ?? 'localhost',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'radar_db'
  });

  try {
    console.log('Creating test warranty...');
    
    // 1. Create a customer if none exists
    const [custs] = await pool.query('SELECT id FROM customers LIMIT 1');
    let customerId;
    if (custs.length === 0) {
      const [res] = await pool.query('INSERT INTO customers (first_name, last_name, phone) VALUES (?, ?, ?)', ['Test', 'User', '123456']);
      customerId = res.insertId;
    } else {
      customerId = custs[0].id;
    }

    // 2. Create an order
    const orderCode = 'TEST-WARR-01';
    const [orderRes] = await pool.query(
      'INSERT INTO orders (order_code, customer_id, status, warranty_days, delivered_at, warranty_started) VALUES (?, ?, ?, ?, NOW(), 1)',
      [orderCode, customerId, 'Entregado', 30]
    );
    const orderId = orderRes.insertId;

    // 3. Create a warranty expiring soon (to show warning in sidebar)
    const start = new Date();
    start.setDate(start.getDate() - 25); // Created 25 days ago
    const end = new Date(start);
    end.setDate(end.getDate() + 30); // 5 days left
    
    await pool.query(
      'INSERT INTO warranties (order_id, product_type, warranty_days, start_date, end_date) VALUES (?, ?, ?, ?, ?)',
      [orderId, 'Motor Test', 30, start, end]
    );

    console.log('Test warranty created successfully. Order:', orderCode);
    process.exit(0);
  } catch (err) {
    console.error('Failed to create test data:', err);
    process.exit(1);
  }
}

createTestWarranty();
