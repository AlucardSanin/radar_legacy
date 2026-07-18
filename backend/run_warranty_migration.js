const mysql = require('mysql2/promise');
require('dotenv').config({ path: '../.env' }); // Adjust path to .env

async function runMigration() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST ?? 'localhost',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'radar_db'
  });

  try {
    console.log('Running warranty migration...');
    
    // Check if warranties table exists
    const [tables] = await pool.query("SHOW TABLES LIKE 'warranties'");
    if (tables.length === 0) {
        await pool.query(`
            CREATE TABLE warranties (
              id INT AUTO_INCREMENT PRIMARY KEY,
              order_id INT NOT NULL,
              product_type VARCHAR(100),
              warranty_days INT NOT NULL,
              start_date DATETIME NOT NULL,
              end_date DATETIME NOT NULL,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
            )
        `);
        console.log('Created warranties table.');
    } else {
        console.log('Warranties table already exists.');
    }

    // Add columns with error handling
    const [cols] = await pool.query("DESCRIBE orders");
    const hasDeliveredAt = cols.some(c => c.Field === 'delivered_at');
    const hasWarrantyStarted = cols.some(c => c.Field === 'warranty_started');

    if (!hasDeliveredAt) {
        await pool.query('ALTER TABLE orders ADD COLUMN delivered_at DATETIME NULL');
        console.log('Added delivered_at to orders.');
    }
    if (!hasWarrantyStarted) {
        await pool.query('ALTER TABLE orders ADD COLUMN warranty_started TINYINT(1) DEFAULT 0');
        console.log('Added warranty_started to orders.');
    }
    
    console.log('Migration finished successfully.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

runMigration();
