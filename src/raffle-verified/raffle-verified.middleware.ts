import {
  BadRequestException,
  Injectable,
  NestMiddleware,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as bs58 from 'bs58';
import { sign } from 'tweetnacl';
import { PublicKey } from '@solana/web3.js';

@Injectable()
export class RaffleVerifiedMiddleware implements NestMiddleware {
  async use(req: Request, res: Response, next: NextFunction) {
    const { signature } = req.body;
    const signMessageArray = new Uint8Array(bs58.default.decode(signature));
    const publicKey = new PublicKey(
      'H8r37eLfV4RLY6aP217oyatoHtLLY3qtL611EeFZA66S',
    );

    if (
      !sign.detached.verify(
        new TextEncoder().encode('Lone Wolf Staking'),
        signMessageArray,
        publicKey.toBytes(),
      )
    ) {
      throw new BadRequestException('Invalid Signature');
    }

    next();
  }
}
