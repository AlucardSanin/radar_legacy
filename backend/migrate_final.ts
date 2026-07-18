import pool from './src/config/db';

async function migrate() {
  try {
    console.log('Starting migration...');
    
    // Add customer_id if missing
    await pool.query('ALTER TABLE call_register ADD COLUMN customer_id INT AFTER is_claim').catch(e => console.log('customer_id exists or failed:', e.message));
    
    // Add order_id if missing
    await pool.query('ALTER TABLE call_register ADD COLUMN order_id INT AFTER customer_id').catch(e => console.log('order_id exists or failed:', e.message));

    // Try adding Fks without strict failure
    await pool.query('ALTER TABLE call_register ADD FOREIGN KEY (customer_id) REFERENCES customers(id)').catch(() => {});
    await pool.query('ALTER TABLE call_register ADD FOREIGN KEY (order_id) REFERENCES orders(id)').catch(() => {});

    console.log('Migration attempted');
  } catch (err: any) {
    console.error('CRITICAL MIGRATION FAILED:', err.message);
  } finally {
    process.exit();
  }
}
migrate();
