import pool from './src/config/db';

async function migrate() {
  try {
    console.log('Altering orders table status ENUM...');
    await pool.query(`
      ALTER TABLE orders 
      MODIFY status ENUM('Cotización', 'Por Validar', 'Pagado', 'Preparación', 'Listo para Recoger', 'En Camino', 'Entregado', 'Archivado', 'Reclamo', 'Cancelado') 
      DEFAULT 'Por Validar';
    `);
    console.log('Migration successful.');
    process.exit(0);
  } catch(e) {
    console.error('Migration failed:', e);
    process.exit(1);
  }
}

migrate();
