import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class AuctionRepository {
  constructor(private readonly prisma: PrismaService) {}

  create = this.prisma.auction.create;

  getAll = this.prisma.auction.findMany;

  get = this.prisma.auction.findUnique;

  update = this.prisma.auction.update;
}
