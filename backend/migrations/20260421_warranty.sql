-- Migration: Add warranty support
-- 1. Add columns to orders
ALTER TABLE orders
  ADD COLUMN delivered_at DATETIME NULL,
  ADD COLUMN warranty_started TINYINT(1) DEFAULT 0;

-- 2. Create warranties table
CREATE TABLE warranties (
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
