import { prisma } from '../db/prisma.js';

export const memberRepository = {
  /**
   * Fetch all members for a branch ordered strictly by member id ascending.
   */
  async findByBranchIdOrdered(branchId: number) {
    return prisma.member.findMany({
      where: { branchId },
      orderBy: { id: 'asc' },
    });
  },
};
