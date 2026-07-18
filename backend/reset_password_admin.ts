import pool from './src/config/db';
import bcrypt from 'bcryptjs';

(async () => {
  try {
    const email = 'douglasvillalobos4@gmail.com';
    const newPassword = 'admin123';
    const hashed = await bcrypt.hash(newPassword, 10);
    const [result] = await pool.query('UPDATE users SET password = ?, role = ? WHERE email = ?', [hashed, 'admin', email]);
    console.log('Password reset for', email);
    process.exit(0);
  } catch (err) {
    console.error('Error resetting password', err);
    process.exit(1);
  }
})();
