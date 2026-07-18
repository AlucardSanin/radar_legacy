import pool from './src/config/db';

async function listUsers() {
  try {
    const [rows]: any = await pool.query('SELECT name, email, role FROM users');
    console.log('USERS_LIST_START');
    console.log(JSON.stringify(rows, null, 2));
    console.log('USERS_LIST_END');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

listUsers();
