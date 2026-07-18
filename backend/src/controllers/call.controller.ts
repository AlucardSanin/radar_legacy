import { Response, NextFunction } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const getCalls = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT cr.*, u.name as user_name, c.first_name, c.last_name, o.order_code 
       FROM call_register cr 
       LEFT JOIN users u ON cr.user_id = u.id 
       LEFT JOIN customers c ON cr.customer_id = c.id 
       LEFT JOIN orders o ON cr.order_id = o.id 
       ORDER BY cr.created_at DESC`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const createCall = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { phone, contact_name, description, is_claim, customer_id, order_id } = req.body;
  const user_id = req.user?.id;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Perform the insert into verified columns
    const [callResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO call_register (phone, contact_name, description, is_claim, customer_id, order_id, user_id) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        String(phone || '').slice(0, 20),
        String(contact_name || '').slice(0, 100),
        description || '',
        is_claim ? 1 : 0,
        customer_id ? parseInt(customer_id) : null,
        order_id ? parseInt(order_id) : null,
        user_id ? parseInt(user_id as any) : null
      ]
    );

    // 2. Bridge to Claims module if it is a claim and has an order_id
    if (is_claim && order_id) {
      const [existingClaims] = await connection.query<RowDataPacket[]>(
        `SELECT id FROM claims
         WHERE order_id = ?
         AND deleted_at IS NULL
         AND status IN ('Pending', 'In Process')
         LIMIT 1`,
        [order_id]
      );

      if (existingClaims.length === 0) {
        await connection.query(
          'INSERT INTO claims (order_id, description, assigned_user_id) VALUES (?, ?, ?)',
          [order_id, description || 'Generado desde Registro de Llamadas', user_id]
        );
      }

      // Update the associated order status to 'Reclamo'
      await connection.query(
        'UPDATE orders SET status = ? WHERE id = ?',
        ['Reclamo', order_id]
      );
    }

    await connection.commit();
    res.status(201).json({ 
      message: 'Call registered successfully', 
      is_claim: !!is_claim && !!order_id 
    });
  } catch (error: any) {
    await connection.rollback();
    console.error('Call Registration Failed:', error.message);
    next(error);
  } finally {
    connection.release();
  }
};

export const deleteCall = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [result] = await pool.query<ResultSetHeader>('DELETE FROM call_register WHERE id = ? LIMIT 1', [id]);

    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Call not found' });
    }

    res.json({ message: 'Call deleted successfully' });
  } catch (error) {
    next(error);
  }
};
