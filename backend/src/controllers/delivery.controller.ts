import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';

export const getDeliveries = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT d.*, u.name as driver_name, COUNT(do.id) as order_count 
       FROM deliveries d 
       LEFT JOIN users u ON d.driver_id = u.id 
       LEFT JOIN delivery_orders do ON d.id = do.delivery_id 
       GROUP BY d.id 
       ORDER BY d.created_at DESC`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const createDelivery = async (req: Request, res: Response, next: NextFunction) => {
  const { driver_id, receiver_name, delivery_address, notes, order_ids } = req.body;
  try {
    const delivery_code = `DEL-${Date.now().toString().slice(-6)}`;
    
    // 1. Create delivery
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO deliveries (delivery_code, driver_id, receiver_name, delivery_address, notes) 
       VALUES (?, ?, ?, ?, ?)`,
      [delivery_code, driver_id, receiver_name, delivery_address, notes]
    );
    const deliveryId = result.insertId;

    // 2. Link orders
    if (order_ids && order_ids.length > 0) {
      const values = order_ids.map((id: number) => [deliveryId, id]);
      await pool.query('INSERT INTO delivery_orders (delivery_id, order_id) VALUES ?', [values]);
      
      // Update order status to 'En Camino'
      await pool.query('UPDATE orders SET status = "En Camino" WHERE id IN (?)', [order_ids]);
    }

    res.status(201).json({ id: deliveryId, delivery_code, message: 'Delivery created successfully' });
  } catch (error) {
    next(error);
  }
};

export const updateDeliveryStatus = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    await pool.query('UPDATE deliveries SET status = ? WHERE id = ?', [status, id]);
    
    // If delivered, update linked orders
    if (status === 'Delivered') {
      const [rows] = await pool.query<RowDataPacket[]>('SELECT order_id FROM delivery_orders WHERE delivery_id = ?', [id]);
      const orderIds = rows.map(r => r.order_id);
      if (orderIds.length > 0) {
        await pool.query('UPDATE orders SET status = "Entregado" WHERE id IN (?)', [orderIds]);
      }
    }

    res.json({ message: 'Delivery status updated' });
  } catch (error) {
    next(error);
  }
};
