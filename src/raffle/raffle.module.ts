import { Module } from '@nestjs/common';
import { RaffleController } from './raffle.controller';
import { RaffleRepository } from './raffle.repository';
import { RaffleVerifiedRepository } from 'src/raffle-verified/raffle-verified.repository';
import { RaffleService } from './raffle.service';
import { PrismaService } from 'src/common/prisma.service';
import { Connection } from '@solana/web3.js';
import { Metaplex } from '@metaplex-foundation/js';
import { TokenRepository } from 'src/token/token.repository';
import { BullModule } from '@nestjs/bullmq';
import { NOTIFIER_QUEUE, SENDER_QUEUE } from 'src/constants';
import { SenderConsumer } from './sender.consumer';
import { RaffleEntryRepository } from 'src/raffle-entry/raffle-entry.repository';
import { NecordModule } from 'necord';
import { IntentsBitField } from 'discord.js';
import { NotifierConsumer } from './notifier.consumer';

@Module({
  imports: [
    BullModule.registerQueue({
      name: SENDER_QUEUE,
    }),
    BullModule.registerQueue({
      name: NOTIFIER_QUEUE
    }),
    NecordModule.forRoot({
      token: process.env.DISCORD_TOKEN,
      intents: [IntentsBitField.Flags.Guilds],
  })
  ],
  controllers: [RaffleController],
  providers: [
    {
      provide: 'Solana',
      useValue: new Connection('https://mainnet.helius-rpc.com/?api-key=1b3f0633-9470-47b7-a13a-5e633b953626'),
    },
    {
      provide: 'Metaplex',
      useFactory: (connection: Connection) => {
        return new Metaplex(connection);
      },
      inject: ['Solana'],
    },
    RaffleRepository,
    RaffleVerifiedRepository,
    RaffleEntryRepository,
    TokenRepository,
    RaffleService,
    PrismaService,
    SenderConsumer,
    NotifierConsumer
  ],
  exports: [RaffleRepository],
})
export class RaffleModule {}
