import pool from './src/config/db';

async function migrateClaimReason() {
  try {
    console.log('Adding claim_reason column to orders table...');
    await pool.query("ALTER TABLE orders ADD COLUMN claim_reason TEXT AFTER description;");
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

migrateClaimReason();
