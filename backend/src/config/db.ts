import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'radar_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Test connection on startup
pool.getConnection()
  .then(connection => {
    console.log('✅ Base de datos conectada exitosamente');
    connection.release();
  })
  .catch(err => {
    console.error(`   Host: ${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '3306'}`);
    console.error(`   Error: ${err.message}`);
    console.error('   Acción: Verifica que MariaDB esté activo y las credenciales en .env sean correctas.');
  });

export default pool;
