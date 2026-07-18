import { RowDataPacket, ResultSetHeader } from 'mysql2';
import pool from '../config/db';
import {
  generateStatusRequestReportFromData,
  generateWeeklyDeliveriesReportFromData,
  generateWeeklyReportFromData,
} from './ai.service';

export interface WeeklyReportRecord {
  id: number;
  reportType: string;
  weekStart: string;
  weekEnd: string;
  title: string;
  summary: string;
  model?: string;
  generatedBy?: number | null;
  createdAt?: string;
  payload?: any;
}

const toISODate = (d: Date) => d.toISOString().slice(0, 10);

const normalizeDateValue = (value: any): string => {
  if (!value) return '';
  if (value instanceof Date) return toISODate(value);
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return toISODate(parsed);
  return String(value).slice(0, 10);
};

const normalizeRangeStart = (value: string) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const normalizeRangeEnd = (value: string) => {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
};

export const ensureReportsTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ai_reports (
      id INT AUTO_INCREMENT PRIMARY KEY,
      report_type VARCHAR(50) NOT NULL DEFAULT 'weekly',
      week_start DATE NOT NULL,
      week_end DATE NOT NULL,
      title VARCHAR(180) NOT NULL,
      summary TEXT NOT NULL,
      payload_json JSON NULL,
      model VARCHAR(120) NULL,
      generated_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ai_reports_type_date (report_type, week_start),
      INDEX idx_ai_reports_created (created_at)
    )
  `);
};

const getWeekRange = () => {
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;

  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() + mondayOffset);
  weekStart.setHours(0, 0, 0, 0);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 5);
  weekEnd.setHours(23, 59, 59, 999);

  const prevWeekStart = new Date(weekStart);
  prevWeekStart.setDate(weekStart.getDate() - 7);

  const prevWeekEnd = new Date(weekEnd);
  prevWeekEnd.setDate(weekEnd.getDate() - 7);

  return {
    weekStart,
    weekEnd,
    prevWeekStart,
    prevWeekEnd,
  };
};

const buildWeeklyDataset = async () => {
  const { weekStart, weekEnd, prevWeekStart, prevWeekEnd } = getWeekRange();

  const [ordersRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        SUM(CASE WHEN created_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS orders_current,
        SUM(CASE WHEN created_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS orders_previous,
        SUM(CASE WHEN created_at BETWEEN ? AND ? THEN COALESCE(price, 0) ELSE 0 END) AS revenue_current,
        SUM(CASE WHEN created_at BETWEEN ? AND ? THEN COALESCE(price, 0) ELSE 0 END) AS revenue_previous,
        AVG(CASE WHEN delivered_at IS NOT NULL AND delivered_at BETWEEN ? AND ? THEN TIMESTAMPDIFF(HOUR, created_at, delivered_at) END) AS avg_delivery_hours
      FROM orders
      WHERE deleted_at IS NULL
    `,
    [
      weekStart, weekEnd,
      prevWeekStart, prevWeekEnd,
      weekStart, weekEnd,
      prevWeekStart, prevWeekEnd,
      weekStart, weekEnd,
    ]
  );

  const [statusRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT status, COUNT(*) AS total
      FROM orders
      WHERE deleted_at IS NULL AND created_at BETWEEN ? AND ?
      GROUP BY status
      ORDER BY total DESC
    `,
    [weekStart, weekEnd]
  );

  const [brandRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT brand, COUNT(*) AS total
      FROM orders
      WHERE deleted_at IS NULL
        AND created_at BETWEEN ? AND ?
        AND brand IS NOT NULL
        AND TRIM(brand) <> ''
      GROUP BY brand
      ORDER BY total DESC
      LIMIT 5
    `,
    [weekStart, weekEnd]
  );

  const [claimsRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        SUM(CASE WHEN created_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS claims_created,
        SUM(CASE WHEN status = 'Resolved' AND updated_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS claims_resolved,
        SUM(CASE WHEN status IN ('Pending', 'In Process') THEN 1 ELSE 0 END) AS claims_open
      FROM claims
      WHERE deleted_at IS NULL
    `,
    [weekStart, weekEnd, weekStart, weekEnd]
  );

  const [callsRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        SUM(CASE WHEN created_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS calls_total,
        SUM(CASE WHEN created_at BETWEEN ? AND ? AND is_claim = 1 THEN 1 ELSE 0 END) AS calls_claim
      FROM call_register
    `,
    [weekStart, weekEnd, weekStart, weekEnd]
  );

  let customerMessages = 0;
  try {
    const [customerMessagesRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT COUNT(*) AS customer_messages
        FROM order_customer_notifications
        WHERE created_at BETWEEN ? AND ?
      `,
      [weekStart, weekEnd]
    );
    customerMessages = Number(customerMessagesRows[0]?.customer_messages || 0);
  } catch {
    customerMessages = 0;
  }

  let notificationsGenerated = 0;
  let notificationsUnread = 0;
  try {
    const [notificationsRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT
          SUM(CASE WHEN created_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS notifications_generated,
          SUM(CASE WHEN created_at BETWEEN ? AND ? AND is_read = 0 THEN 1 ELSE 0 END) AS notifications_unread
        FROM notifications
      `,
      [weekStart, weekEnd, weekStart, weekEnd]
    );
    notificationsGenerated = Number(notificationsRows[0]?.notifications_generated || 0);
    notificationsUnread = Number(notificationsRows[0]?.notifications_unread || 0);
  } catch {
    notificationsGenerated = 0;
    notificationsUnread = 0;
  }

  const ordersCurrent = Number(ordersRows[0]?.orders_current || 0);
  const ordersPrevious = Number(ordersRows[0]?.orders_previous || 0);
  const revenueCurrent = Number(ordersRows[0]?.revenue_current || 0);
  const revenuePrevious = Number(ordersRows[0]?.revenue_previous || 0);

  const ordersGrowthPct = ordersPrevious > 0
    ? ((ordersCurrent - ordersPrevious) / ordersPrevious) * 100
    : 0;

  const revenueGrowthPct = revenuePrevious > 0
    ? ((revenueCurrent - revenuePrevious) / revenuePrevious) * 100
    : 0;

  return {
    period: {
      weekStart: toISODate(weekStart),
      weekEnd: toISODate(weekEnd),
      previousWeekStart: toISODate(prevWeekStart),
      previousWeekEnd: toISODate(prevWeekEnd),
    },
    kpis: {
      ordersCurrent,
      ordersPrevious,
      ordersGrowthPct: Number(ordersGrowthPct.toFixed(1)),
      revenueCurrent,
      revenuePrevious,
      revenueGrowthPct: Number(revenueGrowthPct.toFixed(1)),
      avgDeliveryHours: Number(Number(ordersRows[0]?.avg_delivery_hours || 0).toFixed(1)),
      claimsCreated: Number(claimsRows[0]?.claims_created || 0),
      claimsResolved: Number(claimsRows[0]?.claims_resolved || 0),
      claimsOpen: Number(claimsRows[0]?.claims_open || 0),
      callsTotal: Number(callsRows[0]?.calls_total || 0),
      callsClaim: Number(callsRows[0]?.calls_claim || 0),
      customerMessages,
      notificationsGenerated,
      notificationsUnread,
    },
    statusDistribution: statusRows.map((r) => ({ status: r.status, total: Number(r.total || 0) })),
    topBrands: brandRows.map((r) => ({ brand: r.brand, total: Number(r.total || 0) })),
  };
};

const buildWeeklyDeliveriesDataset = async () => {
  const { weekStart, weekEnd } = getWeekRange();

  const [kpiRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        SUM(CASE WHEN delivered_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS delivered_count,
        SUM(CASE WHEN delivered_at BETWEEN ? AND ? THEN COALESCE(price, 0) + COALESCE(core_fee, 0) ELSE 0 END) AS delivered_revenue,
        SUM(CASE WHEN delivered_at BETWEEN ? AND ? THEN COALESCE(down_payment, 0) ELSE 0 END) AS collected_amount,
        SUM(CASE WHEN delivered_at BETWEEN ? AND ? THEN (COALESCE(price, 0) + COALESCE(core_fee, 0)) - COALESCE(down_payment, 0) ELSE 0 END) AS pending_balance,
        SUM(CASE WHEN delivered_at BETWEEN ? AND ? AND ((COALESCE(price, 0) + COALESCE(core_fee, 0)) - COALESCE(down_payment, 0)) > 0 THEN 1 ELSE 0 END) AS deliveries_with_pending,
        SUM(CASE WHEN status = 'Entregado' AND delivered_at IS NULL THEN 1 ELSE 0 END) AS invalid_delivery_date_count
      FROM orders
      WHERE deleted_at IS NULL
    `,
    [
      weekStart, weekEnd,
      weekStart, weekEnd,
      weekStart, weekEnd,
      weekStart, weekEnd,
      weekStart, weekEnd,
    ]
  );

  const [financialRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        COALESCE(NULLIF(TRIM(payment_method), ''), 'N/A') AS payment_method,
        COUNT(*) AS deliveries,
        SUM(COALESCE(price, 0) + COALESCE(core_fee, 0)) AS gross_amount,
        SUM(COALESCE(down_payment, 0)) AS collected_amount,
        SUM((COALESCE(price, 0) + COALESCE(core_fee, 0)) - COALESCE(down_payment, 0)) AS pending_amount
      FROM orders
      WHERE deleted_at IS NULL
        AND delivered_at BETWEEN ? AND ?
      GROUP BY COALESCE(NULLIF(TRIM(payment_method), ''), 'N/A')
      ORDER BY gross_amount DESC
    `,
    [weekStart, weekEnd]
  );

  const [deliveryModeRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        SUM(CASE WHEN shipping_toggle = 1 THEN 1 ELSE 0 END) AS home_delivery,
        SUM(CASE WHEN shipping_toggle = 0 OR shipping_toggle IS NULL THEN 1 ELSE 0 END) AS store_pickup
      FROM orders
      WHERE deleted_at IS NULL
        AND delivered_at BETWEEN ? AND ?
    `,
    [weekStart, weekEnd]
  );

  const [detailsRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        o.id,
        o.order_code,
        o.delivered_at,
        o.brand,
        o.model,
        o.year,
        o.product_type,
        o.product_specs,
        o.price,
        o.core_fee,
        o.down_payment,
        o.payment_method,
        c.first_name,
        c.last_name,
        c.phone
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      WHERE o.deleted_at IS NULL
        AND o.delivered_at BETWEEN ? AND ?
      ORDER BY o.delivered_at DESC
      LIMIT 30
    `,
    [weekStart, weekEnd]
  );

  const deliveredCount = Number(kpiRows[0]?.delivered_count || 0);
  const deliveredRevenue = Number(kpiRows[0]?.delivered_revenue || 0);

  return {
    period: {
      weekStart: toISODate(weekStart),
      weekEnd: toISODate(weekEnd),
    },
    kpis: {
      deliveredCount,
      deliveredRevenue,
      collectedAmount: Number(kpiRows[0]?.collected_amount || 0),
      pendingBalance: Number(kpiRows[0]?.pending_balance || 0),
      deliveriesWithPending: Number(kpiRows[0]?.deliveries_with_pending || 0),
      invalidDeliveryDateCount: Number(kpiRows[0]?.invalid_delivery_date_count || 0),
      avgTicket: deliveredCount > 0 ? Number((deliveredRevenue / deliveredCount).toFixed(2)) : 0,
      homeDelivery: Number(deliveryModeRows[0]?.home_delivery || 0),
      storePickup: Number(deliveryModeRows[0]?.store_pickup || 0),
    },
    financialByPaymentMethod: financialRows.map((r) => ({
      paymentMethod: r.payment_method,
      deliveries: Number(r.deliveries || 0),
      grossAmount: Number(r.gross_amount || 0),
      collectedAmount: Number(r.collected_amount || 0),
      pendingAmount: Number(r.pending_amount || 0),
    })),
    deliveryDetails: detailsRows.map((r) => ({
      id: Number(r.id),
      orderCode: r.order_code,
      deliveredAt: r.delivered_at,
      vehicle: [r.year, r.brand, r.model].filter(Boolean).join(' '),
      productType: r.product_type,
      productSpecs: r.product_specs,
      customerName: [r.first_name, r.last_name].filter(Boolean).join(' '),
      customerPhone: r.phone || null,
      price: Number(r.price || 0),
      coreFee: Number(r.core_fee || 0),
      downPayment: Number(r.down_payment || 0),
      paymentMethod: r.payment_method || 'N/A',
    })),
  };
};

const buildStatusRequestDataset = async (dateFrom: string, dateTo: string) => {
  const rangeStart = normalizeRangeStart(dateFrom);
  const rangeEnd = normalizeRangeEnd(dateTo);

  const [kpiRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        COUNT(*) AS tracked_orders,
        SUM(CASE WHEN status = 'Pagado' THEN 1 ELSE 0 END) AS paid_orders,
        SUM(CASE WHEN status = 'En Preparación' THEN 1 ELSE 0 END) AS preparing_orders,
        SUM(COALESCE(price, 0) + COALESCE(core_fee, 0)) AS tracked_revenue,
        MIN(created_at) AS oldest_order_date,
        MAX(created_at) AS newest_order_date
      FROM orders
      WHERE deleted_at IS NULL
        AND status IN ('Pagado', 'En Preparación')
        AND created_at BETWEEN ? AND ?
    `
    ,
    [rangeStart, rangeEnd]
  );

  const [detailRows] = await pool.query<RowDataPacket[]>(
    `
      SELECT
        o.id,
        o.order_code,
        o.status,
        o.created_at,
        o.year,
        o.brand,
        o.model,
        o.sub_model,
        o.vin_nr,
        o.stock_nr,
        o.product_type,
        o.product_specs,
        o.description,
        o.price,
        o.core_fee,
        c.first_name,
        c.last_name,
        c.phone
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      WHERE o.deleted_at IS NULL
        AND o.status IN ('Pagado', 'En Preparación')
        AND o.created_at BETWEEN ? AND ?
      ORDER BY o.created_at ASC, o.id ASC
      LIMIT 200
    `
    ,
    [rangeStart, rangeEnd]
  );

  return {
    period: {
      weekStart: toISODate(rangeStart),
      weekEnd: toISODate(rangeEnd),
    },
    kpis: {
      trackedOrders: Number(kpiRows[0]?.tracked_orders || 0),
      paidOrders: Number(kpiRows[0]?.paid_orders || 0),
      preparingOrders: Number(kpiRows[0]?.preparing_orders || 0),
      trackedRevenue: Number(kpiRows[0]?.tracked_revenue || 0),
      oldestOrderDate: normalizeDateValue(kpiRows[0]?.oldest_order_date),
      newestOrderDate: normalizeDateValue(kpiRows[0]?.newest_order_date),
    },
    statusRequestDetails: detailRows.map((row) => ({
      id: Number(row.id),
      orderCode: row.order_code,
      status: row.status,
      createdAt: row.created_at,
      vehicle: [row.year, row.brand, row.model, row.sub_model].filter(Boolean).join(' '),
      year: row.year,
      brand: row.brand,
      model: row.model,
      subModel: row.sub_model,
      vin: row.vin_nr,
      stockNr: row.stock_nr,
      productType: row.product_type,
      productSpecs: row.product_specs,
      description: row.description,
      customerName: [row.first_name, row.last_name].filter(Boolean).join(' '),
      customerPhone: row.phone || null,
      price: Number(row.price || 0),
      coreFee: Number(row.core_fee || 0),
      total: Number(row.price || 0) + Number(row.core_fee || 0),
    })),
  };
};

const parsePayload = (payload: any) => {
  if (!payload) return null;
  if (typeof payload === 'string') {
    try {
      return JSON.parse(payload);
    } catch {
      return null;
    }
  }
  return payload;
};

export const mapWeeklyReportRow = (row: any): WeeklyReportRecord => ({
  id: row.id,
  reportType: row.report_type,
  weekStart: normalizeDateValue(row.week_start),
  weekEnd: normalizeDateValue(row.week_end),
  title: row.title,
  summary: row.summary,
  model: row.model,
  generatedBy: row.generated_by,
  createdAt: row.created_at,
  payload: parsePayload(row.payload_json),
});

export const generateAndStoreWeeklyReport = async (
  generatedBy?: number | null,
  avoidDuplicate: boolean = true
): Promise<{ report: WeeklyReportRecord; created: boolean; dataset: any }> => {
  await ensureReportsTable();
  const dataset = await buildWeeklyDataset();

  let existingId: number | null = null;

  if (avoidDuplicate) {
    const [existingRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
        FROM ai_reports
        WHERE report_type = 'weekly' AND week_start = ? AND week_end = ?
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [dataset.period.weekStart, dataset.period.weekEnd]
    );

    if (existingRows.length > 0) {
      existingId = Number(existingRows[0].id);
    }
  }

  const generated = await generateWeeklyReportFromData(dataset);

  if (existingId) {
    await pool.query(
      `
        UPDATE ai_reports
        SET title = ?, summary = ?, payload_json = ?, model = ?, generated_by = ?
        WHERE id = ?
      `,
      [
        generated.title,
        generated.summary,
        JSON.stringify({
          ...generated,
          dataset,
          reportSuggestions: generated.reportSuggestions || [],
        }),
        generated.model || process.env.GITHUB_MODEL_ID || 'gpt-4o-mini',
        generatedBy || null,
        existingId,
      ]
    );

    const [updatedRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
        FROM ai_reports
        WHERE id = ?
        LIMIT 1
      `,
      [existingId]
    );

    return {
      report: mapWeeklyReportRow(updatedRows[0]),
      created: false,
      dataset,
    };
  }

  const [inserted] = await pool.query<ResultSetHeader>(
    `
      INSERT INTO ai_reports (
        report_type, week_start, week_end, title, summary, payload_json, model, generated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      'weekly',
      dataset.period.weekStart,
      dataset.period.weekEnd,
      generated.title,
      generated.summary,
      JSON.stringify({
        ...generated,
        dataset,
        reportSuggestions: generated.reportSuggestions || [],
      }),
      generated.model || process.env.GITHUB_MODEL_ID || 'gpt-4o-mini',
      generatedBy || null,
    ]
  );

  const [rows] = await pool.query<RowDataPacket[]>(
    `
      SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
      FROM ai_reports
      WHERE id = ?
      LIMIT 1
    `,
    [inserted.insertId]
  );

  return {
    report: mapWeeklyReportRow(rows[0]),
    created: true,
    dataset,
  };
};

export const listWeeklyReportsData = async (limit: number = 10): Promise<WeeklyReportRecord[]> => {
  await ensureReportsTable();

  const [rows] = await pool.query<RowDataPacket[]>(
    `
      SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
      FROM ai_reports
      WHERE report_type = 'weekly'
      ORDER BY created_at DESC
      LIMIT ?
    `,
    [limit]
  );

  return rows.map(mapWeeklyReportRow);
};

export const generateAndStoreWeeklyDeliveriesReport = async (
  generatedBy?: number | null,
  avoidDuplicate: boolean = true
): Promise<{ report: WeeklyReportRecord; created: boolean; dataset: any }> => {
  await ensureReportsTable();
  const dataset = await buildWeeklyDeliveriesDataset();

  let existingId: number | null = null;

  if (avoidDuplicate) {
    const [existingRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
        FROM ai_reports
        WHERE report_type = 'deliveries_weekly' AND week_start = ? AND week_end = ?
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [dataset.period.weekStart, dataset.period.weekEnd]
    );

    if (existingRows.length > 0) {
      existingId = Number(existingRows[0].id);
    }
  }

  const generated = await generateWeeklyDeliveriesReportFromData(dataset);

  if (existingId) {
    await pool.query(
      `
        UPDATE ai_reports
        SET title = ?, summary = ?, payload_json = ?, model = ?, generated_by = ?
        WHERE id = ?
      `,
      [
        generated.title,
        generated.summary,
        JSON.stringify({
          ...generated,
          dataset,
          reportSuggestions: generated.reportSuggestions || [],
        }),
        generated.model || process.env.GITHUB_MODEL_ID || 'gpt-4o-mini',
        generatedBy || null,
        existingId,
      ]
    );

    const [updatedRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
        FROM ai_reports
        WHERE id = ?
        LIMIT 1
      `,
      [existingId]
    );

    return {
      report: mapWeeklyReportRow(updatedRows[0]),
      created: false,
      dataset,
    };
  }

  const [inserted] = await pool.query<ResultSetHeader>(
    `
      INSERT INTO ai_reports (
        report_type, week_start, week_end, title, summary, payload_json, model, generated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      'deliveries_weekly',
      dataset.period.weekStart,
      dataset.period.weekEnd,
      generated.title,
      generated.summary,
      JSON.stringify({
        ...generated,
        dataset,
        reportSuggestions: generated.reportSuggestions || [],
      }),
      generated.model || process.env.GITHUB_MODEL_ID || 'gpt-4o-mini',
      generatedBy || null,
    ]
  );

  const [rows] = await pool.query<RowDataPacket[]>(
    `
      SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
      FROM ai_reports
      WHERE id = ?
      LIMIT 1
    `,
    [inserted.insertId]
  );

  return {
    report: mapWeeklyReportRow(rows[0]),
    created: true,
    dataset,
  };
};

export const listWeeklyDeliveriesReportsData = async (limit: number = 10): Promise<WeeklyReportRecord[]> => {
  await ensureReportsTable();

  const [rows] = await pool.query<RowDataPacket[]>(
    `
      SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
      FROM ai_reports
      WHERE report_type = 'deliveries_weekly'
      ORDER BY created_at DESC
      LIMIT ?
    `,
    [limit]
  );

  return rows.map(mapWeeklyReportRow);
};

export const generateAndStoreStatusRequestReport = async (
  generatedBy?: number | null,
  avoidDuplicate: boolean = true,
  dateFrom?: string,
  dateTo?: string,
): Promise<{ report: WeeklyReportRecord; created: boolean; dataset: any }> => {
  await ensureReportsTable();
  if (!dateFrom || !dateTo) {
    throw new Error('Missing date range for status request report');
  }

  const dataset = await buildStatusRequestDataset(dateFrom, dateTo);

  let existingId: number | null = null;

  if (avoidDuplicate) {
    const [existingRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
        FROM ai_reports
        WHERE report_type = 'status_request' AND week_start = ? AND week_end = ?
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [dataset.period.weekStart, dataset.period.weekEnd]
    );

    if (existingRows.length > 0) {
      existingId = Number(existingRows[0].id);
    }
  }

  const generated = await generateStatusRequestReportFromData(dataset);

  if (existingId) {
    await pool.query(
      `
        UPDATE ai_reports
        SET title = ?, summary = ?, payload_json = ?, model = ?, generated_by = ?
        WHERE id = ?
      `,
      [
        generated.title,
        generated.summary,
        JSON.stringify({
          ...generated,
          dataset,
          reportSuggestions: generated.reportSuggestions || [],
        }),
        generated.model || process.env.GITHUB_MODEL_ID || 'gpt-4o-mini',
        generatedBy || null,
        existingId,
      ]
    );

    const [updatedRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
        FROM ai_reports
        WHERE id = ?
        LIMIT 1
      `,
      [existingId]
    );

    return {
      report: mapWeeklyReportRow(updatedRows[0]),
      created: false,
      dataset,
    };
  }

  const [inserted] = await pool.query<ResultSetHeader>(
    `
      INSERT INTO ai_reports (
        report_type, week_start, week_end, title, summary, payload_json, model, generated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      'status_request',
      dataset.period.weekStart,
      dataset.period.weekEnd,
      generated.title,
      generated.summary,
      JSON.stringify({
        ...generated,
        dataset,
        reportSuggestions: generated.reportSuggestions || [],
      }),
      generated.model || process.env.GITHUB_MODEL_ID || 'gpt-4o-mini',
      generatedBy || null,
    ]
  );

  const [rows] = await pool.query<RowDataPacket[]>(
    `
      SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
      FROM ai_reports
      WHERE id = ?
      LIMIT 1
    `,
    [inserted.insertId]
  );

  return {
    report: mapWeeklyReportRow(rows[0]),
    created: true,
    dataset,
  };
};

export const listStatusRequestReportsData = async (limit: number = 10): Promise<WeeklyReportRecord[]> => {
  await ensureReportsTable();

  const [rows] = await pool.query<RowDataPacket[]>(
    `
      SELECT id, report_type, week_start, week_end, title, summary, payload_json, model, generated_by, created_at
      FROM ai_reports
      WHERE report_type = 'status_request'
      ORDER BY created_at DESC
      LIMIT ?
    `,
    [limit]
  );

  return rows.map(mapWeeklyReportRow);
};

export const deleteAIReportById = async (id: number): Promise<boolean> => {
  await ensureReportsTable();

  const [result] = await pool.query<ResultSetHeader>(
    'DELETE FROM ai_reports WHERE id = ? LIMIT 1',
    [id]
  );

  return result.affectedRows > 0;
};
