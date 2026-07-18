const mysql = require('mysql2/promise');
require('dotenv').config({ path: '../.env' });

async function backfill() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST ?? 'localhost',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'radar_db'
  });

  try {
    console.log('--- Starting Warranty Backfill ---');

    // 1. Standardize status casing
    console.log('Standardizing status names...');
    const [standardizeResult] = await pool.query(`
      UPDATE orders 
      SET status = 'Entregado' 
      WHERE status = 'entregada' OR status = 'entregado'
    `);
    console.log(`Standardized ${standardizeResult.affectedRows} orders.`);

    // 2. Fetch all orders that should have a warranty but don't
    const [orders] = await pool.query(`
      SELECT o.id, o.order_code, o.status, o.delivered_at, o.created_at, o.warranty_days, o.product_type
      FROM orders o 
      LEFT JOIN warranties w ON o.id = w.order_id 
      WHERE o.status = 'Entregado' AND w.id IS NULL
    `);
    
    console.log(`Found ${orders.length} delivered orders without warranty records.`);

    for (const order of orders) {
      console.log(`Processing order ${order.order_code}...`);
      
      const effectiveDeliveryDate = order.delivered_at || order.created_at;
      
      // Update order if delivered_at is missing
      if (!order.delivered_at) {
        await pool.query(
          'UPDATE orders SET delivered_at = ?, warranty_started = 1 WHERE id = ?',
          [effectiveDeliveryDate, order.id]
        );
      } else if (order.warranty_started === 0) {
        await pool.query('UPDATE orders SET warranty_started = 1 WHERE id = ?', [order.id]);
      }

      // Calculate dates
      const start = new Date(effectiveDeliveryDate);
      const end = new Date(start);
      end.setDate(end.getDate() + (order.warranty_days || 30));

      // Create warranty
      await pool.query(
        `INSERT INTO warranties (order_id, product_type, warranty_days, start_date, end_date)
         VALUES (?, ?, ?, ?, ?)`,
        [order.id, order.product_type, order.warranty_days || 30, start, end]
      );
      console.log(`Created warranty for ${order.order_code} (End date: ${end.toISOString().split('T')[0]})`);
    }

    console.log('--- Backfill Completed Successfully ---');
    process.exit(0);
  } catch (err) {
    console.error('Backfill failed:', err);
    process.exit(1);
  }
}

backfill();
