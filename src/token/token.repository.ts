import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class TokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  create = this.prisma.token.create;

  createMany = this.prisma.token.createMany;

  getAll = this.prisma.token.findMany;

  get = this.prisma.token.findUnique;

  update = this.prisma.token.update;

  updateMany = this.prisma.token.updateMany;

  delete = this.prisma.token.delete;

  upsert = this.prisma.token.upsert;

  count = this.prisma.token.count;
}
