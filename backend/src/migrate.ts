import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const updateSchema = async () => {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'radar_db'
        });

        // Add notifications table if it doesn't exist
        await connection.query(`
            CREATE TABLE IF NOT EXISTS notifications (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(150) NOT NULL,
                message TEXT NOT NULL,
                type ENUM('order_ready', 'stale_order', 'pending_claim', 'system', 'pending_payment', 'ready_no_news', 'follow_up', 'refund_pending') NOT NULL,
                priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
                link VARCHAR(255),
                specialist VARCHAR(50) DEFAULT 'system',
                is_read BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `).catch(e => console.log(e.message));
        console.log('Database updated: notifications table ensured.');

        await connection.query(`
            ALTER TABLE notifications
            MODIFY COLUMN type ENUM('order_ready', 'stale_order', 'pending_claim', 'system', 'pending_payment', 'ready_no_news', 'follow_up', 'refund_pending') NOT NULL
        `).catch(e => console.log(e.message));

        await connection.query(`
            ALTER TABLE notifications
            ADD COLUMN specialist VARCHAR(50) DEFAULT 'system' AFTER link
        `).catch(e => console.log(e.message));

        console.log('Database updated: notifications schema normalized.');

        await connection.query(`
            CREATE TABLE IF NOT EXISTS order_customer_notifications (
                id INT AUTO_INCREMENT PRIMARY KEY,
                order_id INT NOT NULL,
                message TEXT NOT NULL,
                customer_response TEXT NULL,
                contact_channel VARCHAR(50) NULL,
                contact_reason VARCHAR(120) NULL,
                contact_result VARCHAR(80) NULL,
                next_action TEXT NULL,
                next_action_at DATETIME NULL,
                user_id INT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_ocn_order_id (order_id),
                INDEX idx_ocn_created_at (created_at),
                CONSTRAINT fk_ocn_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
                CONSTRAINT fk_ocn_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
            )
        `).catch(e => console.log(e.message));

        console.log('Database updated: order_customer_notifications table ensured.');

        await connection.query(`
            ALTER TABLE order_customer_notifications
            ADD COLUMN contact_channel VARCHAR(50) NULL AFTER customer_response
        `).catch(e => console.log(e.message));

        await connection.query(`
            ALTER TABLE order_customer_notifications
            ADD COLUMN contact_reason VARCHAR(120) NULL AFTER contact_channel
        `).catch(e => console.log(e.message));

        await connection.query(`
            ALTER TABLE order_customer_notifications
            ADD COLUMN contact_result VARCHAR(80) NULL AFTER contact_reason
        `).catch(e => console.log(e.message));

        await connection.query(`
            ALTER TABLE order_customer_notifications
            ADD COLUMN next_action TEXT NULL AFTER contact_result
        `).catch(e => console.log(e.message));

        await connection.query(`
            ALTER TABLE order_customer_notifications
            ADD COLUMN next_action_at DATETIME NULL AFTER next_action
        `).catch(e => console.log(e.message));

        console.log('Database updated: order_customer_notifications operational columns ensured.');

        await connection.query(`
            ALTER TABLE orders
            MODIFY COLUMN status ENUM(
                'Cotización',
                'Pagado',
                'En Preparación',
                'Listo para Despacho',
                'Listo para Retiro',
                'En Camino',
                'Entregado',
                'Reclamo',
                'Cancelado',
                'Reembolsado',
                'Archivado'
            ) NOT NULL DEFAULT 'Cotización'
        `).catch(e => console.log(e.message));

        console.log('Database updated: orders.status supports Reembolsado.');

        await connection.query(`
            ALTER TABLE orders
            ADD COLUMN sub_model VARCHAR(120) NULL AFTER model
        `).catch(e => console.log(e.message));

        console.log('Database updated: orders.sub_model ensured.');

        await connection.query(`
            CREATE TABLE IF NOT EXISTS invoices (
                id INT AUTO_INCREMENT PRIMARY KEY,
                order_id INT NOT NULL,
                invoice_number VARCHAR(50) NOT NULL,
                type ENUM('Down Payment', 'Final', 'Standard') NOT NULL DEFAULT 'Standard',
                amount DECIMAL(10,2) NOT NULL,
                customer_name VARCHAR(150),
                user_id INT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_invoice_order (order_id),
                CONSTRAINT fk_invoice_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
            )
        `).catch(e => console.log(e.message));

        console.log('Database updated: invoices table ensured.');
        await connection.end();
    } catch (err) {
        console.error(err);
    }
};

updateSchema();
