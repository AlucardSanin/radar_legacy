ALTER TABLE call_register ADD COLUMN order_id INT AFTER customer_id;
ALTER TABLE call_register ADD FOREIGN KEY (order_id) REFERENCES orders(id);
