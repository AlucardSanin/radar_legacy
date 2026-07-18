import { Request, Response } from 'express';
import pool from '../config/db';

export const createInvoice = async (req: Request, res: Response) => {
    try {
        const { order_id, invoice_number, type, amount, customer_name, user_id } = req.body;
        
        const [result]: any = await pool.query(
            'INSERT INTO invoices (order_id, invoice_number, type, amount, customer_name, user_id) VALUES (?, ?, ?, ?, ?, ?)',
            [order_id, invoice_number, type, amount, customer_name, user_id]
        );

        res.status(201).json({ id: result.insertId, message: 'Registro de factura creado correctamente' });
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ message: 'Error al registrar la factura', error: error.message });
    }
};

export const getInvoices = async (req: Request, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const offset = (page - 1) * limit;

        const [rows]: any = await pool.query(`
            SELECT i.*, u.name as user_name 
            FROM invoices i
            LEFT JOIN users u ON i.user_id = u.id
            ORDER BY i.created_at DESC
            LIMIT ? OFFSET ?
        `, [limit, offset]);

        const [count]: any = await pool.query('SELECT COUNT(*) as total FROM invoices');
        const total = count[0].total;

        res.json({
            data: rows,
            meta: {
                total,
                page,
                last_page: Math.ceil(total / limit)
            }
        });
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ message: 'Error al obtener facturas', error: error.message });
    }
};

export const deleteInvoice = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM invoices WHERE id = ?', [id]);
        res.json({ message: 'Factura eliminada correctamente del historial' });
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ message: 'Error al eliminar la factura', error: error.message });
    }
};
export const getInvoicesByOrder = async (req: Request, res: Response) => {
    try {
        const { orderId } = req.params;
        const [rows]: any = await pool.query('SELECT * FROM invoices WHERE order_id = ?', [orderId]);
        res.json(rows);
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ message: 'Error al consultar facturas de la orden', error: error.message });
    }
};
