-- Radar V2 Final Production Schema
-- Compiled on: 2026-04-21
-- Includes all development migrations (Warranties, Notifications, Claims)

CREATE DATABASE IF NOT EXISTS radar_db;
USE radar_db;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'manager', 'editor', 'viewer', 'operator') DEFAULT 'viewer',
    theme ENUM('light', 'dark') DEFAULT 'dark',
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    INDEX (email)
);

-- 2. Customers Table (CRM)
CREATE TABLE IF NOT EXISTS customers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    phone VARCHAR(20),
    whatsapp VARCHAR(20),
    imessage VARCHAR(20),
    email VARCHAR(100),
    address_shipping TEXT,
    zip_code VARCHAR(10),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    INDEX (phone),
    INDEX (email)
);

-- 3. Orders Table
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_code VARCHAR(20) UNIQUE NOT NULL,
    vin_nr VARCHAR(50),
    brand VARCHAR(100),
    model VARCHAR(100),
    year INT,
    color VARCHAR(50),
    product_type VARCHAR(100),
    stock_nr VARCHAR(50),
    customer_id INT,
    user_id INT,
    price DECIMAL(10, 2),
    core_fee DECIMAL(10, 2) DEFAULT 0.00,
    down_payment DECIMAL(10, 2) DEFAULT 0.00,
    shipping_toggle BOOLEAN DEFAULT FALSE,
    shipping_address TEXT,
    warranty_days INT DEFAULT 30,
    status ENUM('Cotización', 'Por Validar', 'Pagado', 'Preparación', 'buscando', 'buscar en subasta', 'lista para entregar', 'En Camino', 'Entregado', 'Reclamo', 'Listo para Recoger', 'Archivado', 'Cancelado') DEFAULT 'Por Validar',
    is_stored BOOLEAN DEFAULT FALSE,
    description TEXT,
    claim_reason TEXT,
    payment_method VARCHAR(50),
    delivered_at DATETIME NULL,
    warranty_started TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    INDEX (order_code),
    INDEX (vin_nr),
    INDEX (status),
    INDEX (customer_id),
    INDEX (created_at)
);

-- 4. Warranties Table
CREATE TABLE IF NOT EXISTS warranties (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_type VARCHAR(100),
  warranty_days INT NOT NULL,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- 5. Call Register
CREATE TABLE IF NOT EXISTS call_register (
    id INT AUTO_INCREMENT PRIMARY KEY,
    phone VARCHAR(20) NOT NULL,
    contact_name VARCHAR(100),
    description TEXT,
    is_claim BOOLEAN DEFAULT FALSE,
    customer_id INT,
    order_id INT,
    user_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (order_id) REFERENCES orders(id),
    INDEX (phone),
    INDEX (order_id)
);

-- 6. Claims Table
CREATE TABLE IF NOT EXISTS claims (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    description TEXT NOT NULL,
    status ENUM('Pending', 'In Process', 'Resolved', 'Denied') DEFAULT 'Pending',
    assigned_user_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (assigned_user_id) REFERENCES users(id),
    INDEX (order_id),
    INDEX (status)
);

-- 7. Logistics
CREATE TABLE IF NOT EXISTS logistics_lists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    operator_id INT,
    language ENUM('en', 'es') DEFAULT 'es',
    secure_hash VARCHAR(100) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (operator_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS logistics_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    list_id INT NOT NULL,
    order_id INT NOT NULL,
    status ENUM('Search', 'Ready', 'Pending', 'Delivered', 'Returned') DEFAULT 'Search',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (list_id) REFERENCES logistics_lists(id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

-- 8. Status History
CREATE TABLE IF NOT EXISTS status_orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    status VARCHAR(50) NOT NULL,
    description TEXT,
    user_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 9. Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('order_ready', 'stale_order', 'pending_claim', 'system') NOT NULL,
    priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
    link VARCHAR(255),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. Attachments
CREATE TABLE IF NOT EXISTS order_attachments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50),
    file_size INT,
    user_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Initial Admin User (admin123)
-- Hash corresponds to 'admin123' via bcrypt
INSERT IGNORE INTO users (name, email, password, role) 
VALUES ('System Admin', 'admin@radar.com', '$2a$10$RXWV/M/Nn8YJIpy1MpDZSO/ckHo7svf.kz8K/5QkLIRfnSU7eonI2', 'admin');
