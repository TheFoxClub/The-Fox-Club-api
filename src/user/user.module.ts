import { Module } from '@nestjs/common';
import { UserRepository } from './user.repository';
import { PrismaService } from 'src/common/prisma.service';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { RaffleVerifiedRepository } from 'src/raffle-verified/raffle-verified.repository';
import { RaffleRepository } from 'src/raffle/raffle.repository';
import { RaffleEntryRepository } from 'src/raffle-entry/raffle-entry.repository';
import { AuctionRepository } from 'src/auction/auction.repository';
import { BidRepository } from 'src/auction/bid.repository';

@Module({
  controllers: [UserController],
  providers: [
    UserRepository,
    UserService,
    RaffleVerifiedRepository,
    RaffleEntryRepository,
    AuctionRepository,
    BidRepository,
    RaffleRepository,
    PrismaService,
  ],
  exports: [UserRepository],
})
export class UserModule {}
