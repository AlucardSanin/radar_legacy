import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import * as PDFService from '../services/pdf.service';
import { createNotification } from '../services/notification.service';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/security';

const normalizeDateTimeForSql = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  // datetime-local from browser: YYYY-MM-DDTHH:mm
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    return `${raw.replace('T', ' ')}:00`;
  }

  // already SQL-like without seconds: YYYY-MM-DD HH:mm
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(raw)) {
    return `${raw}:00`;
  }

  // already SQL datetime with seconds
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)) {
    return raw;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Formato de fecha inválido. Usa una fecha y hora válidas.');
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`;
};

const fetchOrderForInvoice = async (orderId: number | string) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT o.*, c.first_name, c.last_name, c.phone as customer_phone, c.address_shipping
     FROM orders o
     LEFT JOIN customers c ON o.customer_id = c.id
     WHERE o.id = ? AND o.deleted_at IS NULL
     LIMIT 1`,
    [orderId]
  );

  return rows[0] || null;
};

const createInvoiceAttachment = async (orderId: number | string, invoiceType: 'downpayment' | 'final', userId?: number) => {
  const order = await fetchOrderForInvoice(orderId);
  if (!order) return;

  const pdf = await PDFService.generateInvoicePDF(order, invoiceType);
  const now = new Date();
  const yyyy = now.getFullYear().toString();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const relDir = path.join('uploads', 'invoices', yyyy, mm, dd);
  fs.mkdirSync(relDir, { recursive: true });

  const fileName = `${invoiceType}-${order.order_code || orderId}-${Date.now()}.pdf`;
  const relPath = path.join(relDir, fileName);
  fs.writeFileSync(relPath, pdf);

  await pool.query(
    'INSERT INTO order_attachments (order_id, file_path, original_name, file_type, file_size, user_id) VALUES (?, ?, ?, ?, ?, ?)',
    [
      orderId,
      relPath,
      fileName,
      'application/pdf',
      pdf.length,
      userId || null
    ]
  );
};

const resolveActorUserId = async (req: AuthRequest): Promise<number | null> => {
  const requestUser: any = req.user || {};

  const authHeader = req.headers['authorization'];
  const bearerToken = authHeader && authHeader.split(' ')[1];
  let tokenPayload: any = {};
  if (bearerToken) {
    try {
      tokenPayload = jwt.verify(bearerToken, JWT_SECRET) as any;
    } catch {
      tokenPayload = {};
    }
  }

  const nestedRequestUser: any = requestUser.user || {};
  const nestedTokenUser: any = tokenPayload.user || {};

  const requestUserId = Number(
    requestUser.id ??
    requestUser.user_id ??
    requestUser.userId ??
    nestedRequestUser.id ??
    nestedRequestUser.user_id ??
    nestedRequestUser.userId ??
    tokenPayload.id ??
    tokenPayload.user_id ??
    tokenPayload.userId ??
    nestedTokenUser.id ??
    nestedTokenUser.user_id ??
    nestedTokenUser.userId
  );

  if (Number.isFinite(requestUserId) && requestUserId >= 0) {
    return requestUserId;
  }

  const requestUserEmail = String(
    requestUser.email ??
    nestedRequestUser.email ??
    tokenPayload.email ??
    nestedTokenUser.email ??
    ''
  ).trim().toLowerCase();

  if (!requestUserEmail) {
    return null;
  }

  const [userRows] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM users WHERE LOWER(email) = ? AND deleted_at IS NULL LIMIT 1',
    [requestUserEmail]
  );

  if (userRows.length === 0) {
    return null;
  }

  const resolvedId = Number(userRows[0].id);
  return Number.isFinite(resolvedId) && resolvedId >= 0 ? resolvedId : null;
};


export const getOrders = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { status, search, customer_id, brand, product_type, date_from, date_to } = req.query;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
  const offset = (page - 1) * limit;

  try {
    let whereClause = 'WHERE o.deleted_at IS NULL';
    const params: any[] = [];

    // Unified status list
    const VALID_STATUSES = ['Cotización', 'Pagado', 'En Preparación', 'Listo para Despacho', 'Listo para Retiro', 'En Camino', 'Entregado', 'Reclamo', 'Cancelado', 'Reembolsado', 'Archivado'];


    if (status) {
      if (status === 'Logistica') {
        whereClause += ` AND o.status IN ('Pagado', 'En Preparación', 'Listo para Despacho')`;
      } else {
        whereClause += ' AND o.status = ?';
        params.push(status);
      }
    } else {

      whereClause += " AND o.status != 'Archivado'";
    }

    if (customer_id) {
      whereClause += ' AND o.customer_id = ?';
      params.push(customer_id);
    }

    if (brand) {
      whereClause += ' AND o.brand = ?';
      params.push(brand);
    }

    if (product_type) {
      whereClause += ' AND o.product_type = ?';
      params.push(product_type);
    }

    if (date_from) {
      whereClause += ' AND DATE(o.created_at) >= ?';
      params.push(date_from);
    }

    if (date_to) {
      whereClause += ' AND DATE(o.created_at) <= ?';
      params.push(date_to);
    }

    if (search) {
      const rawSearch = String(search).trim();
      const terms = rawSearch
        .split(/\s+/)
        .map(term => term.trim().toLowerCase())
        .filter(Boolean);

      if (terms.length > 0) {
        const searchClauses: string[] = [];
        const searchParams: string[] = [];

        terms.forEach(() => {
          searchClauses.push(`(
            LOWER(COALESCE(o.order_code, '')) LIKE ? OR
            LOWER(COALESCE(o.vin_nr, '')) LIKE ? OR
            LOWER(COALESCE(o.brand, '')) LIKE ? OR
            LOWER(COALESCE(o.model, '')) LIKE ? OR
            LOWER(COALESCE(o.product_type, '')) LIKE ? OR
            LOWER(COALESCE(CAST(o.year AS CHAR), '')) LIKE ? OR
            LOWER(COALESCE(cust.first_name, '')) LIKE ? OR
            LOWER(COALESCE(cust.last_name, '')) LIKE ? OR
            LOWER(COALESCE(cust.phone, '')) LIKE ? OR
            LOWER(COALESCE(CONCAT_WS(' ', cust.first_name, cust.last_name), '')) LIKE ?
          )`);
          const termVal = `%${rawSearch}%`;
          searchParams.push(termVal, termVal, termVal, termVal, termVal, termVal, termVal, termVal, termVal, termVal);
        });

        whereClause += ` AND ${searchClauses.join(' AND ')}`;
        params.push(...searchParams);
      }
    }

    // Get total count for pagination
    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM orders o LEFT JOIN customers cust ON o.customer_id = cust.id ${whereClause}`, 
      params
    );
    const total = countRows[0].total;

    // Get paginated data
    let query = `
      SELECT o.*, cust.first_name, cust.last_name, cust.phone as customer_phone, u.name as user_name 
      FROM orders o 
      LEFT JOIN customers cust ON o.customer_id = cust.id 
      LEFT JOIN users u ON o.user_id = u.id 
      ${whereClause}
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT ? OFFSET ?
    `;
    
    const [rows] = await pool.query<RowDataPacket[]>(query, [...params, limit, offset]);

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

export const createOrder = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { 
    vin_nr, brand, model, sub_model, year, purchase_date, color, product_type, product_specs, stock_nr, 
    customer_id, price, core_fee, down_payment, shipping_toggle, shipping_address,
    warranty_days, status, description, claim_reason, payment_method 
  } = req.body;
  const user_id = await resolveActorUserId(req);

  if (user_id === null) {
    return res.status(400).json({ message: 'No se pudo determinar el usuario que crea la orden.' });
  }

  try {
    const order_code = `ORD-${Date.now().toString().slice(-6)}`;
    
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO orders (
        order_code, vin_nr, brand, model, sub_model, year, color, product_type, product_specs, stock_nr, 
        customer_id, user_id, price, core_fee, down_payment, shipping_toggle, shipping_address, 
        warranty_days, status, description, claim_reason, payment_method
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        order_code, 
        vin_nr || null, 
        brand || null, 
        model || null, 
        sub_model || null,
        year || null, 
        color || null, 
        product_type || null, 
        product_specs || null, 
        stock_nr || null, 
        customer_id ? parseInt(customer_id) : null, 
        user_id, 
        price || 0, 
        core_fee || 0, 
        down_payment || 0, 
        shipping_toggle ? 1 : 0, 
        shipping_address || '', 
        warranty_days || 30, 
        status || 'Cotización', 
        description || '', 
        claim_reason || null, 
        payment_method || 'Zelle'
      ]
    );

    const orderId = result.insertId;

    await pool.query(
      'INSERT INTO status_orders (order_id, status, description, user_id) VALUES (?, ?, ?, ?)',
      [orderId, status || 'Cotización', 'Orden creada en el sistema.', user_id]
    );

    // Automatic Claim Sync if created as a claim
    if (status?.toLowerCase() === 'reclamo') {
      await pool.query(
        'INSERT INTO claims (order_id, description, assigned_user_id) VALUES (?, ?, ?)',
        [orderId, claim_reason || description || 'Reclamo de registro rápido', user_id]
      );
      
      await pool.query(
        'INSERT INTO status_orders (order_id, status, description, user_id) VALUES (?, ?, ?, ?)',
        [orderId, 'reclamo', claim_reason || 'Orden creada como reclamo', user_id]
      );
    }

    res.status(201).json({ id: result.insertId, order_code, message: 'Order created successfully' });
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    const [orders] = await pool.query<RowDataPacket[]>(
      `SELECT o.*, c.first_name, c.last_name, c.phone, c.whatsapp, c.email, c.address_shipping, u.name as agent_name 
       FROM orders o 
       LEFT JOIN customers c ON o.customer_id = c.id 
       LEFT JOIN users u ON o.user_id = u.id 
       WHERE o.id = ? AND o.deleted_at IS NULL`,
      [id]
    );


    if (orders.length === 0) return res.status(404).json({ message: 'Order not found' });

    let attachments: any[] = [];
    let history: any[] = [];
    let customerNotifications: RowDataPacket[] = [];

    try {
      const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM order_attachments WHERE order_id = ?', [id]);
      attachments = rows;
    } catch {
      attachments = [];
    }

    try {
      const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT sh.*, u.name as user_name 
        FROM status_orders sh 
        LEFT JOIN users u ON sh.user_id = u.id 
        WHERE sh.order_id = ? 
        ORDER BY sh.created_at DESC
      `, [id]);
      history = rows;
    } catch {
      history = [];
    }

    try {
      const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT ocn.*, u.name as user_name
        FROM order_customer_notifications ocn
        LEFT JOIN users u ON ocn.user_id = u.id
        WHERE ocn.order_id = ?
        ORDER BY ocn.created_at DESC
      `, [id]);
      customerNotifications = rows;
    } catch {
      customerNotifications = [];
    }

    // Additional CRM Data
    const [customerStats] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) as total_orders FROM orders WHERE customer_id = ?',
      [orders[0].customer_id]
    );

    res.json({
      order: orders[0],
      attachments,
      history,
      customer_notifications: customerNotifications,
      customer_stats: customerStats[0]
    });

  } catch (error) {
    next(error);
  }
};

export const updateOrder = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { 
    vin_nr, brand, model, sub_model, year, color, product_type, product_specs, stock_nr, 
    customer_id, price, core_fee, down_payment, shipping_toggle, shipping_address,
    warranty_days, status, description, payment_method 
  } = req.body;

  try {
    const actorUserId = await resolveActorUserId(req);
    if (actorUserId === null) {
      return res.status(400).json({ message: 'No se pudo determinar el usuario que actualiza la orden.' });
    }

    const [currentOrderRows] = await pool.query<RowDataPacket[]>(
      'SELECT status, delivered_at FROM orders WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id]
    );

    if (currentOrderRows.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const currentOrder = currentOrderRows[0];
    const currentRole = String(req.user?.role || '').toLowerCase();
    const canEditOrderDates = currentRole === 'admin';

    if (req.body.created_at !== undefined && !canEditOrderDates) {
      return res.status(403).json({ message: 'Solo administradores pueden modificar la fecha de creación.' });
    }

    const allowedUpdates: any = {};
    if (vin_nr !== undefined) allowedUpdates.vin_nr = vin_nr;
    if (brand !== undefined) allowedUpdates.brand = brand;
    if (model !== undefined) allowedUpdates.model = model;
    if (sub_model !== undefined) allowedUpdates.sub_model = sub_model;
    if (year !== undefined) allowedUpdates.year = year;
    if (color !== undefined) allowedUpdates.color = color;
    if (product_type !== undefined) allowedUpdates.product_type = product_type;
    if (product_specs !== undefined) allowedUpdates.product_specs = product_specs;
    if (stock_nr !== undefined) allowedUpdates.stock_nr = stock_nr;
    if (customer_id !== undefined) allowedUpdates.customer_id = customer_id;
    if (price !== undefined) allowedUpdates.price = price;
    if (core_fee !== undefined) allowedUpdates.core_fee = core_fee;
    if (down_payment !== undefined) allowedUpdates.down_payment = down_payment;
    if (shipping_toggle !== undefined) allowedUpdates.shipping_toggle = shipping_toggle ? 1 : 0;
    if (shipping_address !== undefined) allowedUpdates.shipping_address = shipping_address;
    if (warranty_days !== undefined) allowedUpdates.warranty_days = warranty_days;
    if (status !== undefined) allowedUpdates.status = status;
    if (description !== undefined) allowedUpdates.description = description;
    if (payment_method !== undefined) allowedUpdates.payment_method = payment_method;
    if (req.body.delivered_at !== undefined && canEditOrderDates) {
      allowedUpdates.delivered_at = normalizeDateTimeForSql(req.body.delivered_at);
    }
    if (req.body.warranty_started !== undefined) allowedUpdates.warranty_started = req.body.warranty_started;
    
    // Admin only: Edit creation and delivery dates
    if (req.body.created_at !== undefined && canEditOrderDates) {
      const normalizedCreatedAt = normalizeDateTimeForSql(req.body.created_at);
      if (!normalizedCreatedAt) {
        return res.status(400).json({ message: 'La fecha de creación no puede estar vacía.' });
      }
      allowedUpdates.created_at = normalizedCreatedAt;
    }

    if (status === 'Entregado' && req.body.delivered_at === undefined) {
      const wasDelivered = String(currentOrder.status || '') === 'Entregado';
      const hasDeliveredAt = !!currentOrder.delivered_at;
      if (!wasDelivered || !hasDeliveredAt) {
        allowedUpdates.delivered_at = new Date();
      }
    }

    if (Object.keys(allowedUpdates).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided for update' });
    }

    const shouldGenerateDownpaymentInvoice = status === 'Pagado' && String(currentOrder.status || '') !== 'Pagado';
    const shouldGenerateFinalInvoice = status === 'Entregado' && String(currentOrder.status || '') !== 'Entregado';
    const effectiveStatus = String(allowedUpdates.status || currentOrder.status || 'Actualización');

    await pool.query('UPDATE orders SET ? WHERE id = ?', [allowedUpdates, id]);

    await pool.query(
      'INSERT INTO status_orders (order_id, status, description, user_id) VALUES (?, ?, ?, ?)',
      [id, effectiveStatus, 'Orden actualizada por operador.', actorUserId]
    );

    if (shouldGenerateDownpaymentInvoice) {
      createInvoiceAttachment(id, 'downpayment', actorUserId).catch((err) => {
        console.error('Error generating down payment invoice (PUT /orders/:id):', err);
      });
    }

    if (shouldGenerateFinalInvoice) {
      createInvoiceAttachment(id, 'final', actorUserId).catch((err) => {
        console.error('Error generating final invoice (PUT /orders/:id):', err);
      });
    }

    res.json({ message: 'Order updated successfully (whitelisted)' });
  } catch (error) {
    next(error);
  }
};

export const deleteOrder = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  try {
    const [activeClaims] = await pool.query<RowDataPacket[]>(
      `SELECT id
       FROM claims
       WHERE order_id = ?
         AND deleted_at IS NULL
         AND LOWER(status) <> 'resolved'
       LIMIT 1`,
      [id]
    );

    if (activeClaims.length > 0) {
      return res.status(409).json({
        message: 'No se puede eliminar la orden: primero debes resolver el reclamo vinculado.'
      });
    }

    await pool.query('UPDATE orders SET deleted_at = NOW() WHERE id = ?', [id]);
    res.json({ message: 'Order deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { status, description, claim_reason } = req.body;
  const user_id = await resolveActorUserId(req);

  if (user_id === null) {
    return res.status(400).json({ message: 'No se pudo determinar el usuario que cambia el estado.' });
  }

  const connection = await pool.getConnection();

  let shouldGenerateDownpaymentInvoice = false;
  let shouldGenerateFinalInvoice = false;

  try {
    await connection.beginTransaction();

    // 0. Transition Validation (State Machine)
    const [currentOrder] = await connection.query<RowDataPacket[]>('SELECT status FROM orders WHERE id = ?', [id]);
    if (currentOrder.length === 0) return res.status(404).json({ message: 'Order not found' });
    
    const oldStatus = currentOrder[0].status;
    const newStatus = status;

    const VALID_TRANSITIONS: Record<string, string[]> = {
      'Cotización': ['Pagado', 'Cancelado', 'Archivado'],
      'Pagado': ['En Preparación', 'Cancelado'],
      'En Preparación': ['Listo para Despacho', 'Listo para Retiro', 'Cancelado'],
      'Listo para Despacho': ['En Camino', 'Entregado'],
      'Listo para Retiro': ['Entregado', 'Cancelado'],
      'En Camino': ['Entregado', 'Reclamo'],
      'Entregado': ['Reclamo', 'Reembolsado', 'Archivado'],
      'Reclamo': ['Entregado', 'Reembolsado', 'Archivado'],
      'Cancelado': ['Reembolsado', 'Archivado'],
      'Reembolsado': ['Archivado'],
      'Archivado': [] // Terminal state
    };


    if (oldStatus !== newStatus && VALID_TRANSITIONS[oldStatus] && !VALID_TRANSITIONS[oldStatus].includes(newStatus)) {
      // Allow Admin to bypass or just warn? I'll enforce it but allow Reclamo from anywhere as an override
      if (newStatus !== 'Reclamo' && newStatus !== 'Cancelado' && newStatus !== 'Reembolsado' && newStatus !== 'Archivado' && req.user?.role !== 'admin') {
        throw new Error(`Transición no permitida: de "${oldStatus}" a "${newStatus}"`);
      }
    }

    const normalizedStatus = newStatus;
    shouldGenerateDownpaymentInvoice = normalizedStatus === 'Pagado' && oldStatus !== 'Pagado';
    shouldGenerateFinalInvoice = normalizedStatus === 'Entregado' && oldStatus !== 'Entregado';

    // 1. Update Order & Sync Claims

    if (normalizedStatus.toLowerCase() === 'reclamo') {
      // Moving TO Reclamo
      if (claim_reason) {
        await connection.query('UPDATE orders SET status = ?, claim_reason = ? WHERE id = ?', [normalizedStatus, claim_reason, id]);
      } else {
        await connection.query('UPDATE orders SET status = ? WHERE id = ?', [normalizedStatus, id]);
      }

      const [existingClaim] = await connection.query<RowDataPacket[]>('SELECT id FROM claims WHERE order_id = ? AND status != ?', [id, 'Resolved']);
      if (existingClaim.length === 0) {
        await connection.query(
          'INSERT INTO claims (order_id, description, assigned_user_id) VALUES (?, ?, ?)',
          [id, claim_reason || description || 'Reclamo escalado desde órdenes', user_id]
        );
      } else {
        await connection.query(
          'UPDATE claims SET description = ?, status = ? WHERE order_id = ?', 
          [claim_reason || description || 'Reclamo escalado desde órdenes', 'Pending', id]
        );
      }
    } else {
      // Moving AWAY from Reclamo (or keeping non-reclamo status)
      await connection.query('UPDATE orders SET status = ?, claim_reason = NULL WHERE id = ?', [normalizedStatus, id]);
      await connection.query('UPDATE claims SET status = ? WHERE order_id = ? AND status != ?', ['Resolved', id, 'Resolved']);
    }
    
    // 3. Status History Tracking
    await connection.query(
      'INSERT INTO status_orders (order_id, status, description, user_id) VALUES (?, ?, ?, ?)',
      [id, normalizedStatus, description || `Estado cambiado a ${normalizedStatus}`, user_id]
    );

    // 4. Persist delivery timestamp when transitioning to Entregado
    if (normalizedStatus === 'Entregado' && oldStatus !== 'Entregado') {
      await connection.query(
        'UPDATE orders SET delivered_at = NOW() WHERE id = ?',
        [id]
      );
    }

    // 5. Warranty handling starts strictly from the delivery date
    if (normalizedStatus === 'Entregado') {
      await connection.query(
        'UPDATE orders SET warranty_started = 1 WHERE id = ?',
        [id]
      );

      const [orderInfo] = await connection.query<RowDataPacket[]>(
        'SELECT warranty_days, product_type, delivered_at FROM orders WHERE id = ?',
        [id]
      );

      const warrantyDays = orderInfo[0]?.warranty_days || 0;
      const productType = orderInfo[0]?.product_type || null;
      const start = orderInfo[0]?.delivered_at ? new Date(orderInfo[0].delivered_at) : new Date();
      const end = new Date(start);
      end.setDate(end.getDate() + warrantyDays);

      const [existingWarranty] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM warranties WHERE order_id = ? LIMIT 1',
        [id]
      );

      if (existingWarranty.length > 0) {
        await connection.query(
          `UPDATE warranties
           SET product_type = ?, warranty_days = ?, start_date = ?, end_date = ?
           WHERE order_id = ?`,
          [productType, warrantyDays, start, end, id]
        );
      } else {
        await connection.query(
          `INSERT INTO warranties (order_id, product_type, warranty_days, start_date, end_date)
           VALUES (?, ?, ?, ?, ?)`,
          [id, productType, warrantyDays, start, end]
        );
      }
    }
    // End of warranty handling

    // 6. Automation Triggers for new status proposal
    if (normalizedStatus === 'Listo para Despacho' || normalizedStatus === 'Listo para Retiro') {
      const [orderCodeRows] = await connection.query<RowDataPacket[]>('SELECT order_code FROM orders WHERE id = ?', [id]);
      const orderCode = orderCodeRows[0]?.order_code || id;
      const typeLabel = normalizedStatus === 'Listo para Despacho' ? 'despacho' : 'retiro';
      await createNotification(
        'order_ready',
        `Orden ${orderCode} lista para ${normalizedStatus === 'Listo para Despacho' ? 'despacho' : 'retiro'}`,
        `La orden ${orderCode} ya está lista para ${typeLabel}. Contacta al cliente y registra mensaje/respuesta en el detalle de la orden.`,
        'medium',
        `/orders?search=${orderCode}`,
        'customer_success'
      );
    }


    if (normalizedStatus === 'Cancelado') {
      const [orderPrice]: any = await connection.query('SELECT price FROM orders WHERE id = ?', [id]);
      if (orderPrice[0]?.price > 0) {
        await createNotification(
          'refund_pending', 
          'Reembolso Pendiente', 
          `La orden ${id} ha sido cancelada. Verificar reembolso de $${orderPrice[0].price}.`, 
          'high', 
          `/orders?search=${id}`, 
          'system'
        );
      }
    }

    if (normalizedStatus === 'Reembolsado') {
      const [orderCodeRows] = await connection.query<RowDataPacket[]>('SELECT order_code, price FROM orders WHERE id = ?', [id]);
      const orderCode = orderCodeRows[0]?.order_code || id;
      const orderPrice = Number(orderCodeRows[0]?.price || 0).toFixed(2);

      await createNotification(
        'system',
        `Orden ${orderCode} marcada como reembolsada`,
        `Se registró reembolso para la orden ${orderCode}. Monto de referencia: $${orderPrice}.`,
        'medium',
        `/orders?search=${orderCode}`,
        'system'
      );
    }

    await connection.commit();

    if (shouldGenerateDownpaymentInvoice) {
      createInvoiceAttachment(id, 'downpayment', user_id).catch((err) => {
        console.error('Error generating down payment invoice (PATCH /orders/:id/status):', err);
      });
    }

    if (shouldGenerateFinalInvoice) {
      createInvoiceAttachment(id, 'final', user_id).catch((err) => {
        console.error('Error generating final invoice (PATCH /orders/:id/status):', err);
      });
    }

    res.json({ message: 'Order status updated, tracked and synced atomically' });

  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const addAttachments = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const files = req.files as Express.Multer.File[];
  const user_id = await resolveActorUserId(req);

  if (user_id === null) {
    return res.status(400).json({ message: 'No se pudo determinar el usuario que adjunta archivos.' });
  }
  
  if (!files || files.length === 0) return res.status(400).json({ message: 'No files uploaded' });

  try {
    const values = files.map(file => [id, file.path, file.originalname, file.mimetype, file.size, user_id]);
    await pool.query(
      'INSERT INTO order_attachments (order_id, file_path, original_name, file_type, file_size, user_id) VALUES ?',
      [values]
    );
    res.json({ message: 'Attachments added successfully' });
  } catch (error) {
    next(error);
  }
};

export const printOrder = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  const { id, type } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT o.*, c.first_name, c.last_name, c.phone as customer_phone, c.address_shipping 
       FROM orders o 
       JOIN customers c ON o.customer_id = c.id 
       WHERE o.id = ?`,
      [id]
    );

    if (rows.length === 0) return res.status(404).json({ message: 'Order not found' });

    const pdf = await PDFService.generateOrderPDF(rows[0], type as 'label' | 'invoice');
    
    res.contentType('application/pdf');
    res.send(pdf);
  } catch (error) {
    next(error);
  }
};

export const registerCustomerNotification = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const {
    message,
    customer_response,
    contact_channel,
    contact_reason,
    contact_result,
    next_action,
    next_action_at
  } = req.body;
  const actorUserId = await resolveActorUserId(req);

  if (!message || String(message).trim().length < 3) {
    return res.status(400).json({ message: 'Debes registrar el mensaje comunicado al cliente.' });
  }

  if (!contact_result || String(contact_result).trim().length < 2) {
    return res.status(400).json({ message: 'Debes registrar el resultado de la gestión con el cliente.' });
  }

  try {
    const [orderRows] = await pool.query<RowDataPacket[]>('SELECT id, order_code FROM orders WHERE id = ? AND deleted_at IS NULL', [id]);
    if (orderRows.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (actorUserId === null) {
      return res.status(400).json({ message: 'No se pudo determinar el usuario que registra el seguimiento.' });
    }

    const [insertResult] = await pool.query<ResultSetHeader>(
      `INSERT INTO order_customer_notifications (
        order_id,
        message,
        customer_response,
        contact_channel,
        contact_reason,
        contact_result,
        next_action,
        next_action_at,
        user_id
      )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        String(message).trim(),
        customer_response ? String(customer_response).trim() : null,
        contact_channel ? String(contact_channel).trim() : null,
        contact_reason ? String(contact_reason).trim() : null,
        String(contact_result).trim(),
        next_action ? String(next_action).trim() : null,
        next_action_at ? normalizeDateTimeForSql(next_action_at) : null,
        actorUserId
      ]
    );

    await pool.query(
      `INSERT INTO status_orders (order_id, status, description, user_id)
       VALUES (?, ?, ?, ?)`,
      [
        id,
        'cliente_notificado',
        `Cliente contactado. Resultado: ${String(contact_result).trim()}${next_action ? `. Próxima acción: ${String(next_action).trim()}` : ''}`,
        actorUserId
      ]
    );

    const [createdRows] = await pool.query<RowDataPacket[]>(
      `SELECT ocn.*, u.name as user_name
       FROM order_customer_notifications ocn
       LEFT JOIN users u ON ocn.user_id = u.id
       WHERE ocn.id = ?`,
      [insertResult.insertId]
    );

    await createNotification(
      'follow_up',
      `Cliente notificado (${orderRows[0].order_code})`,
      `Se registró contacto para la orden ${orderRows[0].order_code}. Resultado: ${String(contact_result).trim()}.`,
      'low',
      `/orders?search=${orderRows[0].order_code}`,
      'customer_success'
    );

    res.status(201).json({ message: 'Notificación al cliente guardada correctamente', record: createdRows[0] || null });
  } catch (error) {
    next(error);
  }
};
