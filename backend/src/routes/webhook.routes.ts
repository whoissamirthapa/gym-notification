import { Router } from 'express';
import { handleProviderWebhook } from '../controllers/webhook.controller.js';

export const webhookRouter: Router = Router();

webhookRouter.post('/provider', handleProviderWebhook);
