import express, { Express, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { campaignRouter } from './routes/campaign.routes.js';
import { webhookRouter } from './routes/webhook.routes.js';

export const app: Express = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/campaigns', campaignRouter);
app.use('/webhooks', webhookRouter);

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 fallback
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found' });
});

// Malformed JSON / global error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({ error: 'Invalid JSON payload' });
    return;
  }
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});
