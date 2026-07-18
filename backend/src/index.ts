import express from 'express';
import dotenv from 'dotenv';
dotenv.config();

import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import helmet from 'helmet';
import compression from 'compression';
import authRoutes from './routes/auth.routes';
import callRoutes from './routes/call.routes';
import orderRoutes from './routes/order.routes';
import customerRoutes from './routes/customer.routes';
import claimRoutes from './routes/claim.routes';
import userRoutes from './routes/user.routes';
import vinRoutes from './routes/vin.routes';
import dashboardRoutes from './routes/dashboard.routes';
import aiRoutes from './routes/ai.routes';
import notificationRoutes from './routes/notification.routes';
import systemRoutes from './routes/system.routes';
import warrantyRoutes from './routes/warranty.routes';
import invoiceRoutes from './routes/invoice.routes';
import { scanForStaleOrders, runWeeklyAIReportAutomation } from './services/notification.service';
import { errorMiddleware } from './middlewares/error.middleware';

// dotenv config was moved to the very top

const app = express();
const server = http.createServer(app);

const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:3000',
      'http://127.0.0.1:3000'
    ];

console.log('🚀 CORS: Orígenes permitidos:', ALLOWED_ORIGINS);

app.use(helmet({
  crossOriginResourcePolicy: false, // Required for serving uploads easily
}));
app.use(compression());
app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true
}));
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/users', userRoutes);
app.use('/api/vin', vinRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/system', systemRoutes);
app.use('/api/warranties', warrantyRoutes);
app.use('/api/invoices', invoiceRoutes);

// Error Handler
app.use(errorMiddleware);

// Socket.io
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ["GET", "POST"]
  }
});

io.on('connection', (socket) => {
  console.log('User connected');
  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

// App storage for Socket.io
app.set('io', io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  // Initial scan for notifications
  scanForStaleOrders();
  // Ensure weekly report exists for current week (no duplicate if already created)
  runWeeklyAIReportAutomation();
});
