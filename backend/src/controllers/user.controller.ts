import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import bcrypt from 'bcryptjs';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const getAllUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, email, role, active, created_at FROM users WHERE deleted_at IS NULL'
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const createUser = async (req: Request, res: Response, next: NextFunction) => {
  const { name, email, password, role } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, role || 'viewer']
    );
    res.status(201).json({ id: result.insertId, message: 'User created successfully' });
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { name, email, password, role, active } = req.body;
  try {
    const updates: any = { name, email, role, active };
    const params: any[] = [name, email, role, active];

    if (password && password.trim().length > 0) {
      updates.password = await bcrypt.hash(password, 10);
      await pool.query(
        'UPDATE users SET name = ?, email = ?, password = ?, role = ?, active = ? WHERE id = ?',
        [name, email, updates.password, role, active, id]
      );
    } else {
      await pool.query(
        'UPDATE users SET name = ?, email = ?, role = ?, active = ? WHERE id = ?',
        [name, email, role, active, id]
      );
    }
    
    res.json({ message: 'User updated successfully' });
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE users SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    next(error);
  }
};
