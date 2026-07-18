const mysql = require('mysql2/promise');
require('dotenv').config({ path: './.env' });

async function update() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  // Correct hash for 'admin123'
  const hash = '$2a$10$RXWV/M/Nn8YJIpy1MpDZSO/ckHo7svf.kz8K/5QkLIRfnSU7eonI2';
  
  await connection.execute('UPDATE users SET password = ? WHERE email = ?', [hash, 'admin@radar.com']);
  console.log('Admin password updated with correct hash');
  await connection.end();
}

update().catch(console.error);
