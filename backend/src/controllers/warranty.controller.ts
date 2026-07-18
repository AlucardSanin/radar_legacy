import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { RowDataPacket } from 'mysql2';

export const listActiveWarranties = async (req: Request, res: Response, next: NextFunction) => {
  const { search } = req.query;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 4;
  const offset = (page - 1) * limit;

  try {
    let whereClause = "WHERE o.delivered_at IS NOT NULL AND DATE_ADD(o.delivered_at, INTERVAL COALESCE(o.warranty_days, 0) DAY) > NOW() AND o.deleted_at IS NULL AND o.status NOT IN ('Cancelado', 'Reembolsado', 'Archivado')";
    const params: any[] = [];

    if (search) {
      whereClause += " AND (o.order_code LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR o.brand LIKE ?)";
      const searchVal = `%${search}%`;
      params.push(searchVal, searchVal, searchVal, searchVal);
    }

    // Get count
    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as total 
       FROM orders o 
       JOIN customers c ON o.customer_id = c.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    // Get data
    const [rows] = await pool.query<RowDataPacket[]>(`
          SELECT o.id, o.id AS order_id, o.order_code, o.product_type, o.warranty_days,
            o.delivered_at AS start_date,
            DATE_ADD(o.delivered_at, INTERVAL COALESCE(o.warranty_days, 0) DAY) AS end_date,
            TIMESTAMPDIFF(DAY, NOW(), DATE_ADD(o.delivered_at, INTERVAL COALESCE(o.warranty_days, 0) DAY)) AS days_left,
             c.first_name, c.last_name, c.phone,
             o.brand, o.model, o.year
          FROM orders o
      JOIN customers c ON o.customer_id = c.id
      ${whereClause}
          ORDER BY o.delivered_at DESC, o.id DESC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset]);

    res.json({
      data: rows,
      meta: {
        total,
        page,
        last_page: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    next(err);
  }
};

export const listAllWarranties = async (req: Request, res: Response, next: NextFunction) => {
  const { search } = req.query;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 4;
  const offset = (page - 1) * limit;

  try {
    let whereClause = "WHERE o.delivered_at IS NOT NULL AND o.deleted_at IS NULL AND o.status NOT IN ('Cancelado', 'Reembolsado', 'Archivado')";
    const params: any[] = [];

    if (search) {
      whereClause += " AND (o.order_code LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR o.brand LIKE ?)";
      const searchVal = `%${search}%`;
      params.push(searchVal, searchVal, searchVal, searchVal);
    }

    // Get count
    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as total 
       FROM orders o 
       JOIN customers c ON o.customer_id = c.id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query<RowDataPacket[]>(`
          SELECT o.id, o.id AS order_id, o.order_code, o.product_type, o.warranty_days,
            o.delivered_at AS start_date,
            DATE_ADD(o.delivered_at, INTERVAL COALESCE(o.warranty_days, 0) DAY) AS end_date,
            TIMESTAMPDIFF(DAY, NOW(), DATE_ADD(o.delivered_at, INTERVAL COALESCE(o.warranty_days, 0) DAY)) AS days_left,
             c.first_name, c.last_name, c.phone,
             o.brand, o.model, o.year
          FROM orders o
      JOIN customers c ON o.customer_id = c.id
      ${whereClause}
          ORDER BY o.delivered_at DESC, o.id DESC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset]);

    res.json({
      data: rows,
      meta: {
        total,
        page,
        last_page: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    next(err);
  }
};

export const getWarrantyById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(`
      SELECT o.id, o.id AS order_id, o.order_code,
             o.product_type, o.warranty_days,
             o.delivered_at AS start_date,
             DATE_ADD(o.delivered_at, INTERVAL COALESCE(o.warranty_days, 0) DAY) AS end_date,
             TIMESTAMPDIFF(DAY, NOW(), DATE_ADD(o.delivered_at, INTERVAL COALESCE(o.warranty_days, 0) DAY)) AS days_left,
             c.first_name, c.last_name, c.phone,
             o.brand, o.model, o.year
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      WHERE o.id = ?
        AND o.delivered_at IS NOT NULL
        AND o.deleted_at IS NULL
        AND o.status NOT IN ('Cancelado', 'Reembolsado', 'Archivado')
    `, [id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Warranty not found' });
    }
    
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};
