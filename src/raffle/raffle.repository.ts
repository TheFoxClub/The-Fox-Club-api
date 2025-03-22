import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class RaffleRepository {
  constructor(private readonly prisma: PrismaService) {}

  create = this.prisma.raffle.create;

  getAll = this.prisma.raffle.findMany;

  get = this.prisma.raffle.findUnique;

  update = this.prisma.raffle.update;
}
