import pool from './src/config/db';

async function migratePurchaseDate() {
  try {
    console.log('Adding purchase_date column to orders table...');
    await pool.query("ALTER TABLE orders ADD COLUMN purchase_date DATE AFTER year;");
    console.log('Migration successful.');
    process.exit(0);
  } catch(e: any) {
    if (e.code === 'ER_DUP_FIELDNAME') {
      console.log('Column already exists.');
      process.exit(0);
    }
    console.error('Migration failed:', e);
    process.exit(1);
  }
}

migratePurchaseDate();
