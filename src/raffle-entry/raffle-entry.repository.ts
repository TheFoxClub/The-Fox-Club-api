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
}
