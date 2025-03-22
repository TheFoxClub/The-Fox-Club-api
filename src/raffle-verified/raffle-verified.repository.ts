import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class RaffleVerifiedRepository {
  constructor(private readonly prisma: PrismaService) {}

  create = this.prisma.raffleVerified.create;

  createMany = this.prisma.raffleVerified.createMany;

  getAll = this.prisma.raffleVerified.findMany;

  get = this.prisma.raffleVerified.findUnique;
}
