import { Module } from '@nestjs/common';
import { RaffleEntryController } from './raffle-entry.controller';
import { RaffleRepository } from 'src/raffle/raffle.repository';
import { RaffleEntryRepository } from './raffle-entry.repository';
import { RaffleEntryService } from './raffle-entry.service';
import { PrismaService } from 'src/common/prisma.service';
import { Connection } from '@solana/web3.js';
import { UserRepository } from 'src/user/user.repository';

@Module({
  controllers: [RaffleEntryController],
  providers: [
    {
      provide: 'Solana',
      useValue: new Connection('https://mainnet.helius-rpc.com/?api-key=1b3f0633-9470-47b7-a13a-5e633b953626'),
    },
    RaffleRepository,
    RaffleEntryRepository,
    UserRepository,
    RaffleEntryService,
    PrismaService,
  ],
  exports: [RaffleEntryRepository],
})
export class RaffleEntryModule {}
