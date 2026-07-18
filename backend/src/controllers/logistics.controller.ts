import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import crypto from 'crypto';

export const createLogisticsList = async (req: Request, res: Response, next: NextFunction) => {
  const { name, operator_id, language, order_ids } = req.body;
  try {
    const secure_hash = crypto.randomBytes(16).toString('hex');
    
    // 1. Create the list
    const [listResult] = await pool.query<ResultSetHeader>(
      'INSERT INTO logistics_lists (name, operator_id, language, secure_hash) VALUES (?, ?, ?, ?)',
      [name, operator_id, language, secure_hash]
    );
    const listId = listResult.insertId;

    // 2. Add orders to the list
    if (order_ids && order_ids.length > 0) {
      const values = order_ids.map((orderId: number) => [listId, orderId, 'Search']);
      await pool.query(
        'INSERT INTO logistics_items (list_id, order_id, status) VALUES ?',
        [values]
      );
    }

    res.status(201).json({ id: listId, secure_hash, message: 'Logistics list created successfully' });
  } catch (error) {
    next(error);
  }
};

export const getLogisticsLists = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT l.*, u.name as operator_name, 
              COUNT(i.id) as item_count,
              SUM(CASE WHEN i.status = 'Found' THEN 1 ELSE 0 END) as found_count
       FROM logistics_lists l 
       LEFT JOIN users u ON l.operator_id = u.id 
       LEFT JOIN logistics_items i ON l.id = i.list_id 
       GROUP BY l.id 
       ORDER BY l.created_at DESC`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getPublicList = async (req: Request, res: Response, next: NextFunction) => {
  const { hash } = req.params;
  try {
    const [lists] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM logistics_lists WHERE secure_hash = ?',
      [hash]
    );
    if (lists.length === 0) return res.status(404).json({ message: 'List not found' });

    const [items] = await pool.query<RowDataPacket[]>(
      `SELECT i.*, o.order_code, o.brand, o.model, o.vin_nr, 
              cust.first_name, cust.last_name, cust.phone as customer_phone
       FROM logistics_items i 
       JOIN orders o ON i.order_id = o.id 
       LEFT JOIN customers cust ON o.customer_id = cust.id
       WHERE i.list_id = ?`,
      [lists[0].id]
    );

    res.json({ list: lists[0], items });
  } catch (error) {
    next(error);
  }
};

export const updateItemStatus = async (req: Request, res: Response, next: NextFunction) => {
  const { itemId } = req.params;
  const { status } = req.body;
  try {
    await pool.query(
      'UPDATE logistics_items SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, itemId]
    );
    res.json({ message: 'Status updated successfully' });
  } catch (error) {
    next(error);
  }
};
