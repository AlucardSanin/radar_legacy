import { Router, Request, Response } from 'express';
import pool from '../config/db';
import { authenticateToken, authorizeRole } from '../middlewares/auth.middleware';
import { RowDataPacket } from 'mysql2';
import { scanForStaleOrders } from '../services/notification.service';

const router = Router();

const extractOrderCode = (link?: string) => {
  if (!link) return null;

  const match = link.match(/(?:search|order)=([^&]+)/i);
  return match ? decodeURIComponent(match[1]) : null;
};

const normalizeNotificationForOperator = (notification: any) => {
  const message = String(notification.message || '');
  const title = String(notification.title || '');
  const orderCode = extractOrderCode(notification.link);
  const looksCustomerFacing = /(hola|estimad[oa]|agradecemos su paciencia|agradecemos tu paciencia|te mantendremos informado|su orden)/i.test(`${title} ${message}`);

  if (!looksCustomerFacing) {
    return notification;
  }

  switch (notification.type) {
    case 'pending_claim':
      return {
        ...notification,
        title: 'Reclamo Pendiente de Seguimiento',
        message: orderCode
          ? `Revisar el reclamo asociado a la orden ${orderCode}. Validar avance, responsable y siguiente accion operativa.`
          : 'Revisar el reclamo pendiente y definir la siguiente accion operativa.'
      };
    case 'stale_order':
      return {
        ...notification,
        title: 'Orden Estancada - Revision Interna',
        message: orderCode
          ? `La orden ${orderCode} no registra avance reciente. Revisar el cuello de botella y actualizar el siguiente paso operativo.`
          : 'Hay una orden sin avance reciente. Revisar el cuello de botella y actualizar el siguiente paso operativo.'
      };
    case 'ready_no_news':
      return {
        ...notification,
        title: 'Despacho o Retiro Pendiente',
        message: orderCode
          ? `La orden ${orderCode} esta lista y sin movimiento reciente. Coordinar despacho o retiro y registrar seguimiento interno.`
          : 'Hay una orden lista sin movimiento reciente. Coordinar despacho o retiro y registrar seguimiento interno.'
      };
    case 'pending_payment':
      return {
        ...notification,
        title: 'Validacion de Pago Pendiente',
        message: orderCode
          ? `La orden ${orderCode} sigue pendiente de validacion de pago. Revisar comprobante, estado y siguiente accion.`
          : 'Hay una orden pendiente de validacion de pago. Revisar comprobante, estado y siguiente accion.'
      };
    default:
      return {
        ...notification,
        title: 'Alerta Operativa',
        message: orderCode
          ? `Revisar el caso asociado a la orden ${orderCode} y definir la siguiente accion operativa.`
          : 'Revisar el caso y definir la siguiente accion operativa.'
      };
  }
};

router.get('/mock-stale', authenticateToken, authorizeRole(['admin']), async (req: Request, res: Response) => {
  try {
    // 1. Order 'Listo para Recoger' updated 10 days ago
    await pool.query(
      `UPDATE orders SET updated_at = DATE_SUB(NOW(), INTERVAL 10 DAY) 
       WHERE status IN ('lista para entregar', 'Listo para Recoger') LIMIT 1`
    );

    // 2. Order 'Pagado' or 'Preparación' created 20 days ago
    await pool.query(
      `UPDATE orders SET updated_at = DATE_SUB(NOW(), INTERVAL 20 DAY) 
       WHERE status NOT IN ('Entregado', 'Archivado', 'Cancelado', 'lista para entregar', 'Listo para Recoger') LIMIT 1`
    );

    // 3. Claim created 5 days ago
    await pool.query(
      `UPDATE claims SET created_at = DATE_SUB(NOW(), INTERVAL 5 DAY) 
       WHERE status IN ('Pending', 'In Process') LIMIT 1`
    );

    res.json({ message: 'Mock data created. Now trigger /api/notifications/trigger-scan' });
  } catch (err) {
    res.status(500).json({ message: 'Error mocking data' });
  }
});

router.get('/trigger-scan', authenticateToken, authorizeRole(['admin']), async (req: Request, res: Response) => {
  try {
    await scanForStaleOrders();
    res.json({ message: 'AI Scan triggered successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error triggering AI scan' });
  }
});

router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50'
    );
    res.json(rows.map(normalizeNotificationForOperator));
  } catch (err) {
    res.status(500).json({ message: 'Error fetching notifications' });
  }
});

router.patch('/:id/read', authenticateToken, async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE notifications SET is_read = TRUE WHERE id = ?', [id]);
    res.json({ message: 'Notification marked as read' });
  } catch (err) {
    res.status(500).json({ message: 'Error updating notification' });
  }
});

router.delete('/all', authenticateToken, authorizeRole(['admin']), async (req: Request, res: Response) => {
  try {
    await pool.query('DELETE FROM notifications');
    res.json({ message: 'All notifications cleared' });
  } catch (err) {
    res.status(500).json({ message: 'Error clearing notifications' });
  }
});

router.delete('/:id', authenticateToken, authorizeRole(['admin']), async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM notifications WHERE id = ?', [id]);
    res.json({ message: 'Notification deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Error deleting notification' });
  }
});

export default router;
