import pool from '../config/db';
import cron from 'node-cron';
import { generateNotificationMessage } from './ai.service';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { generateAndStoreWeeklyReport } from './aiReport.service';

let notificationsSchemaChecked = false;
let aiCooldownUntil = 0;

const isFalse = (value?: string) => String(value || '').trim().toLowerCase() === 'false';
const aiAutomationEnabled = !isFalse(process.env.AI_AUTOMATION_ENABLED);
const aiScanEnabled = !isFalse(process.env.AI_SCAN_ENABLED);
const weeklyAiReportEnabled = !isFalse(process.env.WEEKLY_AI_REPORT_ENABLED);

const isInCooldown = () => Date.now() < aiCooldownUntil;

const setAiCooldownFromError = (err: unknown) => {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const match = rawMessage.match(/Please wait\s+(\d+)\s+seconds?/i);
  const retrySeconds = match ? Number(match[1]) : 300;

  if (!Number.isFinite(retrySeconds) || retrySeconds <= 0) {
    return;
  }

  const nextCooldown = Date.now() + retrySeconds * 1000;
  aiCooldownUntil = Math.max(aiCooldownUntil, nextCooldown);

  const untilIso = new Date(aiCooldownUntil).toISOString();
  console.warn(`[NotificationService] AI automation paused by rate limit until ${untilIso}`);
};

const ensureNotificationsSchema = async () => {
  if (notificationsSchemaChecked) {
    return;
  }

  const [cols] = await pool.query<RowDataPacket[]>("SHOW COLUMNS FROM notifications LIKE 'id'");
  const idColumn = cols[0];
  const extra = String(idColumn?.Extra || '').toLowerCase();

  if (!extra.includes('auto_increment')) {
    await pool.query('ALTER TABLE notifications MODIFY id INT NOT NULL AUTO_INCREMENT');
    console.warn('[NotificationService] Applied AUTO_INCREMENT fix on notifications.id');
  }

  notificationsSchemaChecked = true;
};

export const createNotification = async (
  type: string, 
  title: string, 
  message: string, 
  priority: string = 'medium', 
  link?: string,
  specialist: string = 'system'
) => {
  try {
    await ensureNotificationsSchema();

    const safeTitle = String(title || 'Alerta Operativa').slice(0, 150);
    const safeMessage = String(message || 'Revisar evento operativo.').slice(0, 2000);

    // Check for existing notification of same type and link (order) to avoid duplicates
    if (link) {
      const [existing] = await pool.query<RowDataPacket[]>(
        `SELECT id FROM notifications WHERE type = ? AND link = ? AND is_read = 0 LIMIT 1`,
        [type, link]
      );
      if (existing.length > 0) {
        return;
      }
    }
    await pool.query(
      `INSERT INTO notifications (type, title, message, priority, link, specialist) VALUES (?, ?, ?, ?, ?, ?)`,
      [type, safeTitle, safeMessage, priority, link, specialist]
    );
  } catch (err) {
    console.error('Error creating notification:', err);
  }
};


export const scanForStaleOrders = async () => {
  if (!aiAutomationEnabled || !aiScanEnabled) {
    return;
  }

  if (isInCooldown()) {
    return;
  }

  console.log('[NotificationService] Running AI Scan with new timing rules...');
  
  try {
    await ensureNotificationsSchema();

    // 1. Orders without payment verification (1+ day)
    const [pendingPayment] = await pool.query<RowDataPacket[]>(
      `SELECT o.id, o.order_code, o.updated_at, c.first_name, c.last_name 
       FROM orders o
       JOIN customers c ON o.customer_id = c.id
       WHERE o.status = 'Por Validar' 
       AND o.deleted_at IS NULL
       AND o.updated_at < DATE_SUB(NOW(), INTERVAL 1 DAY)`
    );
    for (const order of pendingPayment) {
      const aiResponse = await generateNotificationMessage('pending_payment', order, 'system');
      await createNotification('pending_payment', aiResponse.title, aiResponse.message, 'high', `/orders?search=${order.order_code}`, 'admin');
    }

    // 2. Orders without status update (3+ days)
    const [stagnantOrders] = await pool.query<RowDataPacket[]>(
      `SELECT o.id, o.order_code, o.status, o.updated_at, c.first_name, c.last_name 
       FROM orders o
       JOIN customers c ON o.customer_id = c.id
       WHERE o.deleted_at IS NULL
       AND o.status NOT IN ('Entregado', 'Archivado', 'Cancelado', 'Reembolsado')
       AND o.updated_at < DATE_SUB(NOW(), INTERVAL 3 DAY)`
    );
    for (const order of stagnantOrders) {
      const aiResponse = await generateNotificationMessage('stale_order', order, 'logistics');
      await createNotification('stale_order', aiResponse.title, aiResponse.message, 'medium', `/orders?search=${order.order_code}`, 'logistics');
    }

    // 3. Ready for Delivery without news (4+ hours)
    const [staleReady] = await pool.query<RowDataPacket[]>(
      `SELECT o.id, o.order_code, o.status, o.updated_at, c.first_name, c.last_name 
       FROM orders o
       JOIN customers c ON o.customer_id = c.id
       WHERE o.deleted_at IS NULL
       AND o.status IN ('Listo para Despacho', 'Listo para Retiro')
       AND o.updated_at < DATE_SUB(NOW(), INTERVAL 4 HOUR)`
    );
    for (const order of staleReady) {
      const aiResponse = await generateNotificationMessage('ready_no_news', order, 'logistics');
      await createNotification('ready_no_news', aiResponse.title, aiResponse.message, 'high', `/orders?search=${order.order_code}`, 'logistics');
    }

    // 4. Claims recurring every 12 hours
    const [pendingClaims] = await pool.query<RowDataPacket[]>(
      `SELECT cl.id, o.order_code, cl.updated_at, c.first_name, c.last_name, 
              (SELECT MAX(created_at) FROM notifications WHERE type = 'pending_claim' AND link LIKE CONCAT('%', o.order_code, '%')) as last_notif
       FROM claims cl
       JOIN orders o ON cl.order_id = o.id
       JOIN customers c ON o.customer_id = c.id
       WHERE cl.status IN ('Pending', 'In Process')
       AND o.deleted_at IS NULL
       AND o.status NOT IN ('Cancelado', 'Reembolsado', 'Archivado')`
    );

    for (const claim of pendingClaims) {
      const hoursSinceLastNotif = claim.last_notif ? (new Date().getTime() - new Date(claim.last_notif).getTime()) / (1000 * 60 * 60) : 13;
      
      if (hoursSinceLastNotif >= 12) {
        const aiResponse = await generateNotificationMessage('pending_claim', claim, 'customer_success');
        // For claims, we bypass the "already exists" check by using a unique title or just allowing it if 12h passed
        await pool.query(
          `INSERT INTO notifications (type, title, message, priority, link, specialist) VALUES (?, ?, ?, ?, ?, ?)`,
          ['pending_claim', aiResponse.title, aiResponse.message, 'high', `/claims?order=${claim.order_code}`, 'customer_success']
        );
      }
    }

    // 5. Follow-up alerts (2 days after first alert if still pending)
    const [unresolvedAlerts] = await pool.query<RowDataPacket[]>(
      `SELECT n.id, n.link, n.type, n.title, n.created_at
       FROM notifications n
       WHERE n.is_read = 0 
       AND n.created_at < DATE_SUB(NOW(), INTERVAL 2 DAY)
       AND n.type IN ('pending_payment', 'stale_order', 'ready_no_news', 'pending_claim')`
    );

    for (const notif of unresolvedAlerts) {
      await createNotification('follow_up', `RECORDATORIO: ${notif.title}`, `Esta alerta tiene 2 días sin atención. Favor verificar de inmediato.`, 'high', notif.link, 'system');
    }

  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err || '');
    if (/ratelimit|rate limit/i.test(rawMessage)) {
      setAiCooldownFromError(err);
    }
    console.error('[NotificationService] Error in AI scan:', err);
  }
};

export const runWeeklyAIReportAutomation = async () => {
  if (!aiAutomationEnabled || !weeklyAiReportEnabled) {
    return;
  }

  if (isInCooldown()) {
    return;
  }

  try {
    await ensureNotificationsSchema();

    const { report, created } = await generateAndStoreWeeklyReport(null, true);

    if (created) {
      await createNotification(
        'system',
        `Reporte IA semanal generado: ${report.weekStart} a ${report.weekEnd}`,
        `Resumen disponible: ${report.title}. Revisa hallazgos, riesgos y acciones recomendadas en Reportes IA.`,
        'medium',
        '/ai-reports',
        'system'
      );
    }
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err || '');
    if (/ratelimit|rate limit/i.test(rawMessage)) {
      setAiCooldownFromError(err);
    }
    console.error('[NotificationService] Error in weekly AI report automation:', err);
  }
};

// Schedule scan every hour to catch the 4h and 12h windows
cron.schedule('0 * * * *', () => {
  scanForStaleOrders();
});

// Generate weekly AI report every Monday at 08:05 server time.
cron.schedule('5 8 * * 1', () => {
  runWeeklyAIReportAutomation();
});

// Also run once on startup
// scanForStaleOrders();
