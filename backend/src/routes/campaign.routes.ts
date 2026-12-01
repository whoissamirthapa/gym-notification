import { Router } from 'express';
import {
  handlePlanCampaign,
  handleGetCampaignSummary,
  handleGetCampaignSends,
  handleCampaignStream,
} from '../controllers/campaign.controller.js';

export const campaignRouter: Router = Router();

campaignRouter.post('/:id/plan', handlePlanCampaign);
campaignRouter.get('/:id/summary', handleGetCampaignSummary);
campaignRouter.get('/:id/sends', handleGetCampaignSends);
campaignRouter.get('/:id/stream', handleCampaignStream);
