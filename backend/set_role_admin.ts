import pool from './src/config/db';

(async () => {
  try {
    const email = 'douglasvillalobos4@gmail.com';
    const [result] = await pool.query('UPDATE users SET role = ? WHERE email = ?', ['admin', email]);
    console.log('Role updated for', email);
    process.exit(0);
  } catch (err) {
    console.error('Error updating role', err);
    process.exit(1);
  }
})();
