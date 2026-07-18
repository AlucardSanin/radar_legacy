import pool from './src/config/db';

async function migrate() {
  try {
    console.log('Altering orders table status ENUM to include custom operational statuses...');
    await pool.query(`
      ALTER TABLE orders 
      MODIFY status ENUM('Cotización', 'Por Validar', 'Pagado', 'Preparación', 'buscando', 'buscar en subasta', 'lista para entregar', 'enviada', 'entregada', 'reclamo', 'Listo para Recoger', 'En Camino', 'Entregado', 'Archivado', 'Reclamo', 'Cancelado') 
      DEFAULT 'Por Validar';
    `);
    
    // Also updating schema default to be safe just in case we need history compatibility
    await pool.query(`
      ALTER TABLE status_orders 
      MODIFY status VARCHAR(50);
    `);
    
    console.log('Migration successful.');
    process.exit(0);
  } catch(e) {
    console.error('Migration failed:', e);
    process.exit(1);
  }
}

migrate();
