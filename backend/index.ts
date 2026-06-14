import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Routes
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import aiRoutes from './routes/ai';
import smartCartRoutes from './routes/smartCarts';
import squadCartRoutes from './routes/squadCarts';
import orderRoutes from './routes/orders';
import addressRoutes from './routes/addresses';

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/smart-carts', smartCartRoutes);
app.use('/api/squad-carts', squadCartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/addresses', addressRoutes);

// Basic health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Amazon SmartCart AI Backend is running' });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Amazon SmartCart AI Backend is healthy' });
});

import http from 'http';

// Start server
const server = http.createServer(app);
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
