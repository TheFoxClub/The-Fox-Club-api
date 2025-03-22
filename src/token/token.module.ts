import { Module } from '@nestjs/common';
import { TokenRepository } from './token.repository';
import { PrismaService } from 'src/common/prisma.service';
import { TokenController } from './token.controller';
import { TokenService } from './token.service';

@Module({
  controllers: [TokenController],
  providers: [TokenService, TokenRepository, PrismaService],
  exports: [TokenRepository],
})
export class TokenModule {}
