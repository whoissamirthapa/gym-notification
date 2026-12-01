import { prisma } from '../db/prisma.js';

export const campaignRepository = {
  /**
   * Fetch a campaign along with all associated branch records.
   */
  async findByIdWithBranches(campaignId: number) {
    return prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        branches: {
          include: { branch: true },
        },
      },
    });
  },
};
