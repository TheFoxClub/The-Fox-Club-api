import { MiddlewareConsumer, Module, RequestMethod } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserModule } from './user/user.module';
import { RaffleVerifiedModule } from './raffle-verified/raffle-verified.module';
import { RaffleVerifiedMiddleware } from './raffle-verified/raffle-verified.middleware';
import { RaffleModule } from './raffle/raffle.module';
import { RaffleEntryModule } from './raffle-entry/raffle-entry.module';
import { TokenModule } from './token/token.module';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule } from '@nestjs/config';
import { AuctionModule } from './auction/auction.module';

const parsedURL = new URL(process.env.REDISCLOUD_URL);

const username = parsedURL.username;
const password = parsedURL.password;
const host = parsedURL.hostname;
const port = Number(parsedURL.port);

@Module({
  imports: [
    ConfigModule.forRoot(),
    UserModule,
    RaffleModule,
    RaffleVerifiedModule,
    RaffleEntryModule,
    AuctionModule,
    TokenModule,
    BullModule.forRoot({
      connection: {
        host,
        port,
        username,
        password,
      },
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RaffleVerifiedMiddleware).forRoutes({
      path: 'raffle-verified',
      method: RequestMethod.POST,
    });
  }
}
