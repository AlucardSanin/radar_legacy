import CryptoJS from 'crypto-js';
import { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const SECRET_KEY = process.env.AES_SECRET || 'super_secret_aes_key';

export const encryptData = (data: any): string => {
  return CryptoJS.AES.encrypt(JSON.stringify(data), SECRET_KEY).toString();
};

export const decryptData = (ciphertext: string): any => {
  const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET_KEY);
  const decryptedData = bytes.toString(CryptoJS.enc.Utf8);
  return JSON.parse(decryptedData);
};

// Middleware to decrypt incoming body if encrypted
export const decryptionMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.body && typeof req.body === 'string') {
    try {
      req.body = decryptData(req.body);
    } catch (error) {
      // If it fails to decrypt, assume it wasn't encrypted or invalid
      // In production, we might want to enforce encryption
    }
  }
  next();
};

// Middleware to encrypt outgoing response
export const encryptionMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const originalJson = res.json;
  res.json = function (data: any) {
    if (process.env.ENFORCE_ENCRYPTION === 'true') {
      const encrypted = encryptData(data);
      return originalJson.call(this, { data: encrypted });
    }
    return originalJson.call(this, data);
  };
  next();
};
