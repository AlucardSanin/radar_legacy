import { Response, NextFunction } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const getClaims = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
  const offset = (page - 1) * limit;

  try {
    const { status } = req.query;
    let whereClause = 'WHERE c.deleted_at IS NULL';
    const params: any[] = [];

    if (status) {
      whereClause += ' AND c.status = ?';
      params.push(status);
    } else {
      whereClause += " AND c.status != 'Resolved'";
    }

    // 1. Get Totals
    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM claims c ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    // 2. Get Paginated Data
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT c.*, o.order_code, o.brand, o.model, o.year, o.product_type, o.product_specs, o.price, 
              cust.first_name, cust.last_name, u.name as assigned_user_name 
       FROM claims c 
       JOIN orders o ON c.order_id = o.id 
       JOIN customers cust ON o.customer_id = cust.id
       LEFT JOIN users u ON c.assigned_user_id = u.id 
       ${whereClause}
       ORDER BY c.created_at DESC
       LIMIT ? OFFSET ?`,
       [...params, limit, offset]
    );

    res.json({
      data: rows,
      meta: {
        total,
        page,
        last_page: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const createClaim = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { order_id, description, assigned_user_id } = req.body;
  try {
    // Update order status to 'Reclamo' automatically
    await pool.query('UPDATE orders SET status = ? WHERE id = ?', ['Reclamo', order_id]);
    
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO claims (order_id, description, assigned_user_id) VALUES (?, ?, ?)',
      [order_id, description, assigned_user_id || null]
    );

    // Socket.io Emit
    const io = req.app.get('io');
    io.emit('claim:created', { id: result.insertId, order_id, description });

    res.status(201).json({ id: result.insertId, message: 'Claim created successfully' });
  } catch (error) {
    next(error);
  }
};

export const updateClaimStatus = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { status } = req.body;
  const user_id = req.user?.id;
  
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();

    if (status === 'Resolved') {
      // 1. Get associated order
      const [claim] = await connection.query<RowDataPacket[]>('SELECT order_id FROM claims WHERE id = ?', [id]);
      
      if (claim.length > 0) {
        const orderId = claim[0].order_id;
        
        // 2. Find previous NON-reclamo status from history
        const [history] = await connection.query<RowDataPacket[]>(
          "SELECT status FROM status_orders WHERE order_id = ? AND LOWER(status) != 'reclamo' ORDER BY id DESC LIMIT 1",
          [orderId]
        );
        
        // 3. Fallback to 'Pagado' if no history found
        const previousStatus = history.length > 0 ? history[0].status : 'Pagado';
        
        // 4. Restore order to previous status and clear claim_reason
        await connection.query(
          'UPDATE orders SET status = ?, claim_reason = NULL WHERE id = ?',
          [previousStatus, orderId]
        );
        
        // 5. Log the resolution in history
        await connection.query(
          'INSERT INTO status_orders (order_id, status, description, user_id) VALUES (?, ?, ?, ?)',
          [orderId, previousStatus, 'Reclamo resuelto satisfactoriamente', user_id]
        );
      }
    }

    // 6. Update the claim status itself
    await connection.query('UPDATE claims SET status = ? WHERE id = ?', [status, id]);
    
    await connection.commit();
    res.json({ message: 'Claim status updated and order restored atomically' });
  } catch (error: any) {
    await connection.rollback();
    console.error('[updateClaimStatus] Transaction failed:', error?.message || error);
    next(error);
  } finally {
    connection.release();
  }
};

export const getClaimById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT c.*, o.order_code, o.brand, o.model, o.year, o.product_type, o.product_specs, o.price, 
              cust.first_name, cust.last_name, u.name as assigned_user_name 
       FROM claims c 
       JOIN orders o ON c.order_id = o.id 
       JOIN customers cust ON o.customer_id = cust.id
       LEFT JOIN users u ON c.assigned_user_id = u.id 
       WHERE c.id = ? AND c.deleted_at IS NULL`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Claim not found' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
};

export const updateClaim = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { description, assigned_user_id, status } = req.body;
  try {
    await pool.query(
      'UPDATE claims SET description = ?, assigned_user_id = ?, status = ? WHERE id = ?',
      [description, assigned_user_id, status, id]
    );
    res.json({ message: 'Claim updated successfully' });
  } catch (error) {
    next(error);
  }
};

export const deleteClaim = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE claims SET deleted_at = NOW() WHERE id = ?', [id]);
    res.json({ message: 'Claim deleted successfully' });
  } catch (error) {
    next(error);
  }
};
