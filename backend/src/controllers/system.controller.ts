import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { RowDataPacket } from 'mysql2';
import fs from 'fs';
import path from 'path';

export const getAIStatus = async (req: Request, res: Response) => {
  const token = process.env.GITHUB_TOKEN;
  const model = process.env.GITHUB_MODEL_ID || 'gpt-4o-mini';
  
  res.json({
    status: token ? 'Active' : 'Missing Token',
    model: model,
    endpoints: {
      scan: '/api/notifications/trigger-scan',
      vision: '/api/vin/ocr'
    },
    lastUpdated: new Date().toISOString()
  });
};

export const listBackups = async (req: Request, res: Response) => {
  const backupDir = 'backups';
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir);
  }
  
  const files = fs.readdirSync(backupDir)
    .filter(f => f.endsWith('.sql'))
    .map(f => {
      const stats = fs.statSync(path.join(backupDir, f));
      return {
        filename: f,
        size: (stats.size / 1024 / 1024).toFixed(2) + ' MB',
        date: stats.mtime.toISOString()
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  res.json(files);
};

export const triggerBackup = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tables = [
      'users', 'customers', 'orders', 'claims', 'calls', 
      'logistics_lists', 'logistics_items', 'deliveries', 
      'delivery_orders', 'notifications'
    ];
    
    let sqlContent = `-- RADAR V2 Backup - ${new Date().toISOString()}\n\n`;
    
    for (const table of tables) {
      try {
        const [rows] = await pool.query<RowDataPacket[]>(`SELECT * FROM ${table}`);
        if (rows.length > 0) {
          sqlContent += `-- Table: ${table}\n`;
          const keys = Object.keys(rows[0]).join('`, `');
          sqlContent += `INSERT INTO \`${table}\` (\`${keys}\`) VALUES\n`;
          
          const values = rows.map(row => {
            const vals = Object.values(row).map(v => {
              if (v === null) return 'NULL';
              if (typeof v === 'string') return `'${v.replace(/'/g, "''")}'`;
              if (v instanceof Date) {
                const pad = (n: number) => String(n).padStart(2, '0');
                const d = v;
                return `'${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}'`;
              }
              return v;
            });
            return `(${vals.join(', ')})`;
          }).join(',\n');
          
          sqlContent += values + ';\n\n';
        }
      } catch (tableErr) {
        sqlContent += `-- Table: ${table} (SKIPPED - table not found)\n\n`;
      }
    }
    
    const filename = `backup-${Date.now()}.sql`;
    const backupDir = 'backups';
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);
    
    fs.writeFileSync(path.join(backupDir, filename), sqlContent);
    
    res.json({ message: 'Backup created successfully', filename });
  } catch (error) {
    next(error);
  }
};

export const downloadBackup = (req: Request, res: Response) => {
  const { filename } = req.params;
  const filePath = path.join('backups', filename);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ message: 'Backup file not found' });
  }
};
