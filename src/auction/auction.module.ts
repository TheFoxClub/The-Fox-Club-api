import { Module } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma.service';
import { Connection } from '@solana/web3.js';
import { BullModule } from '@nestjs/bullmq';
import { SENDER_AUCTION_QUEUE } from 'src/constants';
import { SenderConsumer } from './sender.consumer';
import { AuctionService } from './auction.service';
import { AuctionRepository } from './auction.repository';
import { BidRepository } from './bid.repository';
import { AuctionController } from './auction.controller';

@Module({
  imports: [
    BullModule.registerQueue({
      name: SENDER_AUCTION_QUEUE,
    }),
  ],
  controllers: [AuctionController],
  providers: [
    {
      provide: 'Solana',
      useValue: new Connection(process.env.RPC),
    },
    AuctionRepository,
    BidRepository,
    AuctionService,
    PrismaService,
    SenderConsumer,
  ],
  exports: [AuctionRepository, BidRepository],
})
export class AuctionModule {}
