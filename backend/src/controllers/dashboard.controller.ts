import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { RowDataPacket } from 'mysql2';

type Period = 'day' | 'week' | 'month' | 'year';

const SALES_STATUS_FILTER = "LOWER(status) NOT IN ('cotización', 'cotizacion', 'cancelado', 'cancelada', 'archivado', 'archivada', 'reembolsado', 'reembolsada')";
const SALES_STATUS_FILTER_O2 = "LOWER(o2.status) NOT IN ('cotización', 'cotizacion', 'cancelado', 'cancelada', 'archivado', 'archivada', 'reembolsado', 'reembolsada')";
const ACTIVE_STATUS_FILTER = "status NOT IN ('Archivado', 'Cancelado', 'Cotización', 'Reembolsado')";
const NOT_DELETED_FILTER = 'deleted_at IS NULL';

const getPeriodSQL = (period: Period) => {
  switch (period) {
    case 'day':
      return {
        current:  `created_at >= CURDATE()`,
        previous: `created_at >= CURDATE() - INTERVAL 1 DAY AND created_at < CURDATE()`,
        range:    `created_at >= CURDATE()`,
        groupBy:  `HOUR(created_at)`,
        format:   `'%H:00'`,
        label:    'Hoy'
      };
    case 'week':
      return {
        // Rolling last 7 days including today
        current:  `created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)`,
        // Previous 7 days before current window
        previous: `created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) AND created_at < DATE_SUB(CURDATE(), INTERVAL 6 DAY)`,
        // Range for chart: last 7 days
        range:    `created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)`,
        groupBy:  `DATE(created_at)`,
        format:   `'%a'`,
        label:    'Últimos 7 Días'
      };

    case 'month':
      return {
        current:  `created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')`,
        previous: `created_at >= DATE_FORMAT(NOW() - INTERVAL 1 MONTH, '%Y-%m-01') AND created_at < DATE_FORMAT(NOW(), '%Y-%m-01')`,
        range:    `created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')`,
        groupBy:  `DATE(created_at)`,
        format:   `'%d %b'`,
        label:    'Este Mes'
      };
    case 'year':
      return {
        current:  `created_at >= DATE_FORMAT(NOW(), '%Y-01-01')`,
        previous: `created_at >= DATE_FORMAT(NOW() - INTERVAL 1 YEAR, '%Y-01-01') AND created_at < DATE_FORMAT(NOW(), '%Y-01-01')`,
        range:    `created_at >= DATE_FORMAT(NOW(), '%Y-01-01')`,
        groupBy:  `MONTH(created_at)`,
        format:   `'%b'`,
        label:    'Este Año'
      };
  }
};

export const getStats = async (req: Request, res: Response, next: NextFunction) => {
  const period = (req.query.period as Period) || 'month';
  const p = getPeriodSQL(period);
  const scopedSalesWhere = `${NOT_DELETED_FILTER} AND ${SALES_STATUS_FILTER}`;
  const scopedActiveWhere = `${NOT_DELETED_FILTER} AND ${ACTIVE_STATUS_FILTER}`;

  try {
    // 1. Period Sales & Growth
    const [salesStats]: any = await pool.query(`
      SELECT 
        SUM(CASE WHEN ${p.current} THEN price ELSE 0 END) as currentPeriod,
        SUM(CASE WHEN ${p.previous} THEN price ELSE 0 END) as previousPeriod,
        (
          SELECT SUM(COALESCE(o2.price, 0))
          FROM orders o2
          WHERE o2.deleted_at IS NULL
            AND ${SALES_STATUS_FILTER_O2}
            AND o2.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
        ) as weeklySales,
        SUM(price) as total
      FROM orders 
      WHERE ${scopedSalesWhere}
    `);
    
    // 2. Active Orders count scoped to period
    const [counts]: any = await pool.query(`
      SELECT 
        (SELECT COUNT(*) FROM orders WHERE ${scopedActiveWhere} AND ${p.current}) as activeOrders,
        (SELECT COUNT(*) FROM call_register WHERE ${p.current}) as newLeads,
        (SELECT COUNT(*) FROM claims WHERE status = 'Pending') as pendingClaims,
        (SELECT AVG(TIMESTAMPDIFF(HOUR, created_at, delivered_at)) / 24 
         FROM (SELECT created_at, delivered_at FROM orders WHERE delivered_at IS NOT NULL AND created_at IS NOT NULL AND delivered_at >= created_at AND deleted_at IS NULL ORDER BY delivered_at DESC LIMIT 50) as recent_deliveries) as avgProcessingTime,
        (SELECT LEAST((COUNT(DISTINCT o.id) / NULLIF((SELECT COUNT(*) FROM call_register WHERE ${p.current}), 0)) * 100, 100) FROM orders o WHERE o.deleted_at IS NULL AND ${p.current}) as conversionRate,
        (SELECT (COUNT(DISTINCT loyal.customer_id) / NULLIF((SELECT COUNT(DISTINCT customer_id) FROM orders WHERE deleted_at IS NULL), 0)) * 100 FROM (SELECT customer_id FROM orders WHERE deleted_at IS NULL GROUP BY customer_id HAVING COUNT(*) > 1) as loyal) as retentionRate
    `);

    // 2b. Legacy overview widgets (system-wide)
    const [legacyTotals]: any = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM orders WHERE deleted_at IS NULL) as totalOrders,
        (SELECT COUNT(*) FROM orders WHERE deleted_at IS NULL AND status NOT IN ('Entregado', 'Archivado', 'Cancelado', 'Reembolsado')) as totalActiveOrders,
        (SELECT COUNT(*) FROM customers WHERE deleted_at IS NULL) as totalCustomers,
        (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL) as totalUsers,
        (SELECT COALESCE(SUM(price), 0) FROM orders WHERE deleted_at IS NULL AND created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')) as monthlySales
    `);



    // 3. Status Distribution scoped to period
    const [statusDist]: any = await pool.query(`
      SELECT status as name, COUNT(*) as value 
      FROM orders 
      WHERE ${NOT_DELETED_FILTER} AND ${p.current}
      GROUP BY status
    `);

    // 3b. Full status distribution for legacy status board
    const [statusDistAll]: any = await pool.query(`
      SELECT status as name, COUNT(*) as value
      FROM orders
      WHERE ${NOT_DELETED_FILTER}
      GROUP BY status
    `);

    // 4. Top 5 Brands scoped to period
    const [topBrands]: any = await pool.query(`
      SELECT brand as name, COUNT(*) as orders
      FROM orders 
      WHERE ${NOT_DELETED_FILTER} AND brand IS NOT NULL AND ${p.current}
      GROUP BY brand 
      ORDER BY orders DESC 
      LIMIT 5
    `);

    const [qualityMetrics]: any = await pool.query(`
      SELECT 
        o.product_type as name,
        COUNT(o.id) as total,
        COUNT(c.id) as claims,
        ROUND((COUNT(c.id) / COUNT(o.id)) * 100, 1) as rate
      FROM orders o
      LEFT JOIN claims c ON o.id = c.order_id
      WHERE o.deleted_at IS NULL AND o.product_type IS NOT NULL AND o.created_at >= (
        SELECT MIN(created_at) FROM orders WHERE ${p.current}
      )
      GROUP BY o.product_type
      ORDER BY total DESC
      LIMIT 6
    `);

    // 6. Chart Data dynamically grouped
    const [chartData]: any = await pool.query(`
      SELECT 
        DATE_FORMAT(created_at, ${p.format}) as name,
        SUM(price) as sales,
        COUNT(*) as orders
      FROM orders 
      WHERE ${scopedSalesWhere} AND ${p.range}
      GROUP BY ${p.groupBy}
      ORDER BY ${p.groupBy} ASC
    `);

    const currentSales = salesStats[0].currentPeriod || 0;
    const prevSales    = salesStats[0].previousPeriod || 0;
    const salesGrowth  = prevSales > 0 ? ((currentSales - prevSales) / prevSales) * 100 : 0;

    res.json({
      period,
      periodLabel: p.label,
      totalSales: salesStats[0].total || 0,
      currentPeriodSales: currentSales,
      weeklySales: salesStats[0].weeklySales || 0,
      salesGrowth: salesGrowth.toFixed(1),
      activeOrders: counts[0].activeOrders || 0,
      newLeads: counts[0].newLeads || 0,
      pendingClaims: counts[0].pendingClaims || 0,
      avgProcessingTime: parseFloat(counts[0].avgProcessingTime || 0).toFixed(1),
      conversionRate: parseFloat(counts[0].conversionRate || 0).toFixed(1),
      retentionRate: parseFloat(counts[0].retentionRate || 0).toFixed(1),
      statusDistribution: statusDist,
      statusDistributionAll: statusDistAll,
      legacyOverview: {
        totalOrders: Number(legacyTotals[0]?.totalOrders || 0),
        totalActiveOrders: Number(legacyTotals[0]?.totalActiveOrders || 0),
        totalCustomers: Number(legacyTotals[0]?.totalCustomers || 0),
        totalUsers: Number(legacyTotals[0]?.totalUsers || 0),
        monthlySales: Number(legacyTotals[0]?.monthlySales || 0)
      },
      topBrands,
      qualityMetrics,
      chartData: chartData.length > 0 ? chartData : [
        { name: '-', sales: 0, orders: 0 }
      ]
    });
  } catch (error) {
    next(error);
  }
};
