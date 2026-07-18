const mysql = require('mysql2/promise');
require('dotenv').config({ path: '../.env' });

async function backfillV2() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST ?? 'localhost',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'radar_db'
  });

  try {
    console.log('--- Starting Warranty Backfill V2 (Shipment + Delivery) ---');

    // 1. Standardize status casing
    console.log('Standardizing status names...');
    const [standardizeResult] = await pool.query(`
      UPDATE orders 
      SET status = CASE 
        WHEN status = 'entregada' OR status = 'entregado' THEN 'Entregado'
        WHEN status = 'enviada' OR status = 'en camino' THEN 'En Camino'
        ELSE status
      END
      WHERE status IN ('entregada', 'entregado', 'enviada', 'en camino')
    `);
    console.log(`Standardized ${standardizeResult.affectedRows} orders.`);

    // 2. Fetch all orders that should have a warranty but don't
    const [orders] = await pool.query(`
      SELECT o.id, o.order_code, o.status, o.delivered_at, o.created_at, o.warranty_days, o.product_type
      FROM orders o 
      LEFT JOIN warranties w ON o.id = w.order_id 
      WHERE o.status IN ('Entregado', 'En Camino') AND w.id IS NULL
    `);
    
    console.log(`Found ${orders.length} orders that need warranty records.`);

    for (const order of orders) {
      console.log(`Processing order ${order.order_code} (Status: ${order.status})...`);
      
      const effectiveStartDate = order.delivered_at || order.created_at;
      
      // Update order if delivered_at is missing (now acts as warranty_start_at)
      if (!order.delivered_at) {
        await pool.query(
          'UPDATE orders SET delivered_at = ?, warranty_started = 1 WHERE id = ?',
          [effectiveStartDate, order.id]
        );
      } else {
        await pool.query('UPDATE orders SET warranty_started = 1 WHERE id = ?', [order.id]);
      }

      // Calculate dates
      const start = new Date(effectiveStartDate);
      const end = new Date(start);
      end.setDate(end.getDate() + (order.warranty_days || 30));

      // Create warranty
      await pool.query(
        `INSERT INTO warranties (order_id, product_type, warranty_days, start_date, end_date)
         VALUES (?, ?, ?, ?, ?)`,
        [order.id, order.product_type, order.warranty_days || 30, start, end]
      );
      console.log(`Created warranty for ${order.order_code} (Starts: ${start.toISOString().split('T')[0]}, Ends: ${end.toISOString().split('T')[0]})`);
    }

    console.log('--- Backfill V2 Completed Successfully ---');
    process.exit(0);
  } catch (err) {
    console.error('Backfill V2 failed:', err);
    process.exit(1);
  }
}

backfillV2();
