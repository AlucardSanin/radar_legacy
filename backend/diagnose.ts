import pool from './src/config/db';

async function diagnose() {
  try {
    console.log('--- CLAIMS COLUMNS ---');
    const [claimsCols] = await pool.query('SHOW COLUMNS FROM claims');
    console.log(JSON.stringify(claimsCols, null, 2));

    console.log('\n--- ORDERS STATUS ENUM ---');
    const [ordersCols] = await pool.query("SHOW COLUMNS FROM orders LIKE 'status'");
    console.log(JSON.stringify(ordersCols, null, 2));

    console.log('\n--- DATA SUMMARY ---');
    const [claimsCount] = await pool.query('SELECT COUNT(*) as total FROM claims');
    const [ordersCount] = await pool.query('SELECT COUNT(*) as total FROM orders');
    console.log(`Claims: ${claimsCount[0].total}, Orders: ${ordersCount[0].total}`);

  } catch (err: any) {
    console.error('DIAGNOSE FAILED:', err.message);
  } finally {
    process.exit();
  }
}
diagnose();
