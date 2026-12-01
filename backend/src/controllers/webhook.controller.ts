import { Request, Response } from 'express';
import { SendNotFoundError } from '../repositories/webhookEvent.repository.js';
import { processWebhookEvent, WebhookEventSchema } from '../services/webhook.service.js';
import { validateWithSchema } from '../utils/index.js';

export async function handleProviderWebhook(req: Request, res: Response): Promise<void> {
  try {
    const validation = validateWithSchema(WebhookEventSchema, req.body);
    if (!validation.success) {
      res.status(400).json({
        error: 'Invalid webhook payload',
        details: validation.errors,
      });
      return;
    }

    const result = await processWebhookEvent(validation.data);
    res.status(200).json(result);
  } catch (err: unknown) {
    if (err instanceof SendNotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    console.error('Webhook error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
