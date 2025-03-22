import { Module } from '@nestjs/common';
import { RaffleVerifiedController } from './raffle-verified.controller';
import { RaffleVerifiedRepository } from './raffle-verified.repository';
import { PrismaService } from 'src/common/prisma.service';
import { RaffleVerifiedService } from './raffle-verified.service';

@Module({
  controllers: [RaffleVerifiedController],
  providers: [RaffleVerifiedRepository, RaffleVerifiedService, PrismaService],
  exports: [RaffleVerifiedRepository],
})
export class RaffleVerifiedModule {}
