import { Injectable } from '@nestjs/common';
import { TokenRepository } from './token.repository';

@Injectable()
export class TokenService {
  constructor(private readonly tokenRepository: TokenRepository) {}

  async getAll() {
    const tokens = await this.tokenRepository.getAll();
    return tokens;
  }
}
