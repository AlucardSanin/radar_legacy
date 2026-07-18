import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const getCustomers = async (req: Request, res: Response, next: NextFunction) => {
  const { search } = req.query;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 0;
  const offset = (page - 1) * (limit || 0);
  try {
    let baseWhere = 'WHERE deleted_at IS NULL';
    const params: any[] = [];

    if (search) {
      baseWhere += ' AND (first_name LIKE ? OR last_name LIKE ? OR phone LIKE ? OR email LIKE ?)';
      const searchVal = `%${search}%`;
      params.push(searchVal, searchVal, searchVal, searchVal);
    }

    // Backward-compatible mode: no pagination params -> return plain array.
    if (!limit || limit <= 0) {
      const query = `SELECT * FROM customers ${baseWhere} ORDER BY created_at DESC`;
      const [rows] = await pool.query<RowDataPacket[]>(query, params);
      return res.json(rows);
    }

    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM customers ${baseWhere}`,
      params
    );
    const total = Number(countRows[0]?.total || 0);

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM customers ${baseWhere} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      data: rows,
      meta: {
        total,
        page,
        per_page: limit,
        last_page: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const { first_name, last_name, phone, whatsapp, imessage, email, address_shipping, zip_code, notes } = req.body;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO customers (first_name, last_name, phone, whatsapp, imessage, email, address_shipping, zip_code, notes) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [first_name, last_name, phone, whatsapp, imessage, email, address_shipping, zip_code, notes]
    );
    res.status(201).json({ id: result.insertId, message: 'Customer created successfully' });
  } catch (error) {
    next(error);
  }
};

export const getCustomerById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM customers WHERE id = ? AND deleted_at IS NULL',
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Customer not found' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
};

export const updateCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { first_name, last_name, phone, whatsapp, email, address_shipping, zip_code, notes } = req.body;
  try {
    await pool.query(
      `UPDATE customers SET first_name = ?, last_name = ?, phone = ?, whatsapp = ?, email = ?, 
       address_shipping = ?, zip_code = ?, notes = ? WHERE id = ?`,
      [first_name, last_name, phone, whatsapp, email, address_shipping, zip_code, notes, id]
    );
    res.json({ message: 'Customer updated successfully' });
  } catch (error) {
    next(error);
  }
};

export const deleteCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE customers SET deleted_at = NOW() WHERE id = ?', [id]);
    res.json({ message: 'Customer deleted successfully' });
  } catch (error) {
    next(error);
  }
};
