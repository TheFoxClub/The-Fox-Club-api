import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class BidRepository {
  constructor(private readonly prisma: PrismaService) {}

  create = this.prisma.bid.create;

  getAll = this.prisma.bid.findMany;

  get = this.prisma.bid.findUnique;

  update = this.prisma.bid.update;

  upsert = this.prisma.bid.upsert;

  updateMany = this.prisma.bid.updateMany;

  aggregate = this.prisma.bid.aggregate;

  aggregateRaw = this.prisma.bid.aggregateRaw;


}
