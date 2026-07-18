import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { JWT_SECRET } from '../config/security';

dotenv.config();

export interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
    role: string;
  };
}

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  // Also support token as query param for file serving
  const queryToken = req.query.token as string;
  const activeToken = token || queryToken;

  if (!activeToken) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  jwt.verify(activeToken, JWT_SECRET, (err: any, user: any) => {
    if (err) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

export const authorizeRole = (roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }

    const currentRole = String(req.user.role || '').toLowerCase();
    const allowedRoles = roles.map((r) => String(r).toLowerCase());

    // Manager inherits admin permissions except AI reports and user management.
    if (currentRole === 'manager' && allowedRoles.includes('admin')) {
      const path = String(req.originalUrl || '').toLowerCase();
      const blockedForManager = path.includes('/api/ai/reports') || path.includes('/api/users');

      if (!blockedForManager) {
        return next();
      }
    }

    if (!allowedRoles.includes(currentRole)) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }
    next();
  };
};
