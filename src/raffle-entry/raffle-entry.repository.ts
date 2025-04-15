import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class RaffleEntryRepository {
  constructor(private readonly prisma: PrismaService) {}

  create = this.prisma.raffleEntry.create;

  getAll = this.prisma.raffleEntry.findMany;

  get = this.prisma.raffleEntry.findUnique;

  update = this.prisma.raffleEntry.update;

  aggregate = this.prisma.raffleEntry.aggregateRaw

  async groupByRaffleId(wallet: string, raffleIds: string[]) {
    const results = await this.prisma.raffleEntry.groupBy({
      by: ['raffleId'],
      where: {
        wallet: wallet,
        raffleId: { in: raffleIds },
      },
      _sum: {
        purchasedTickets: true,
      },
    });

    // Mapeia o resultado para um formato mais amigável
    return results.map(item => ({
      raffleId: item.raffleId,
      count: item._sum.purchasedTickets || 0,
    }));
  }
}
