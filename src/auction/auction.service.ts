import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from '@solana/web3.js';
import { AuctionRepository } from './auction.repository';
import { CreateAuctionDto } from './dto/create-auction.dto';
import { SENDER_AUCTION_QUEUE } from 'src/constants';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { CreateBidDto } from './dto/create-bid.dto';
import { BidRepository } from './bid.repository';
import { confirmTransaction } from 'src/utils/confirmTransaction';
import { AuctionStatus } from '@prisma/client';
import {
  createTransferInstruction,
  getAssociatedTokenAddress,
  getMint,
} from '@solana/spl-token';
import * as bs58 from 'bs58';
import { WithdrawCreatorDto } from './dto/withdraw-creator-dto';
import { sign } from 'tweetnacl';
import { LikeAuctionDto } from './dto/like-auction.dto';

@Injectable()
export class AuctionService {
  constructor(
    private readonly auctionRepository: AuctionRepository,
    private readonly bidRepository: BidRepository,
    @Inject('Solana') private readonly connection: Connection,
    @InjectQueue(SENDER_AUCTION_QUEUE) private readonly senderQueue: Queue,
  ) {}

  async create(createAuctionDto: CreateAuctionDto) {
    const {
      bidTokenMint,
      endTime,
      initialBid,
      nftMint,
      seller,
      startTime,
      tx,
      image,
      name,
      nftType,
      bidIncrementPercent,
      collectionName,
      tokenName,
      attributes,
      fee,
    } = createAuctionDto;

    try {
      const txbuffer = tx as unknown as { data: Buffer };
      const transaction = Transaction.from(txbuffer.data);

      const rawTransaction = transaction.serialize();

      const txSignature =
        await this.connection.sendRawTransaction(rawTransaction);

      const txSigExists = await this.auctionRepository.get({
        where: {
          tx: txSignature,
        },
      });

      if (txSigExists) {
        throw new BadRequestException('Transaction already exists');
      }

      const confirmed = await confirmTransaction({
        connection: this.connection,
        tx: txSignature,
      });

      if (!confirmed) {
        throw new BadRequestException('Transaction not confirmed');
      }

      const auction = await this.auctionRepository.create({
        data: {
          bidTokenMint,
          endTime: new Date(endTime),
          startTime: new Date(startTime),
          initialBid: Number(initialBid),
          nftMint,
          seller,
          image,
          name,
          nftType,
          bidIncrementPercent,
          tx: txSignature,
          collectionName,
          tokenName,
          attributes,
          fee,
        },
      });

      const startTimeMillis = new Date(auction.startTime).getTime();
      const endTimeMillis = new Date(auction.endTime).getTime();

      const timeUntilEnd = endTimeMillis - startTimeMillis;

      await this.senderQueue.add(
        'create-auction',
        {
          auctionId: auction.id,
          endTime: auction.endTime,
          nftType: auction.nftType,
        },
        {
          delay: timeUntilEnd,
          attempts: 5,
        },
      );

      return auction;
    } catch (error) {
      return error;
    }
  }

  async get(id: string) {
    const auction = await this.auctionRepository.get({
      where: { id },
      include: { bids: true },
    });
    if (!auction) {
      throw new NotFoundException('Auction not found');
    }
    const validBids = auction.bids
      .filter((b) => b.tx !== 'undefined')
      .sort((a, b) => b.amount - a.amount);
    return { ...auction, bids: validBids };
  }

  async getAll() {
    const auctions = await this.auctionRepository.getAll({
      include: { bids: true },
    });

    return auctions.map((auction) => {
      const validBids = auction.bids
        .filter((b) => b.tx !== 'undefined')
        .sort((a, b) => b.amount - a.amount);

      return { ...auction, bids: validBids };
    });
  }

  async placeBid(createBidDto: CreateBidDto) {
    const { auctionId, bidder, amount, tx } = createBidDto;

    const auction = await this.auctionRepository.get({
      where: {
        id: auctionId,
      },
      include: {
        bids: true,
      },
    });

    if (!auction || auction.status !== 'OPEN') {
      throw new BadRequestException('Invalid Auction');
    }

    if (auction.highestBid !== 0) {
      const required =
        Number(auction.highestBid) * (auction.bidIncrementPercent / 100);

      if (amount < required + Number(auction.highestBid)) {
        throw new BadRequestException('Invalid Bid');
      }
    } else {
      const required = Number(auction.initialBid);

      if (amount < required) {
        throw new BadRequestException('Invalid Bid');
      }
    }

    const bid = await this.bidRepository.upsert({
      where: {
        auctionId,
        bidder,
      },
      create: {
        auctionId,
        bidder,
        amount,
        tx: 'undefined',
      },
      update: {
        auctionId,
        bidder,
        amount,
        tx: 'undefined',
      },
    });

    const keypair = Keypair.fromSecretKey(
      bs58.default.decode(process.env.PK as string),
    );

    const txbuffer = tx as unknown as { data: Buffer };

    const transaction = Transaction.from(txbuffer.data);

    if (auction.highestBidder) {
      transaction.partialSign(keypair);
    }

    const rawTransaction = transaction.serialize();

    const txSignature =
      await this.connection.sendRawTransaction(rawTransaction);

    const confirmed = await confirmTransaction({
      connection: this.connection,
      tx: txSignature,
    });

    if (!confirmed) {
      throw new BadRequestException('Transaction not confirmed');
    }

    const currentHigh = auction.highestBid ?? 0;

    if (bid.amount > currentHigh) {
      await this.auctionRepository.update({
        where: { id: auctionId },
        data: {
          highestBid: bid.amount,
          highestBidder: bidder,
        },
      });

      await this.bidRepository.update({
        where: {
          id: bid.id,
        },
        data: {
          tx: txSignature,
        },
      });
    }

    const now = new Date();
    const timeRemaining = auction.endTime.getTime() - now.getTime();
    const fiveMinutesMs = 5 * 60 * 1000;

    if (timeRemaining <= fiveMinutesMs) {
      const diff = fiveMinutesMs - timeRemaining;
      const newEndTime = new Date(auction.endTime.getTime() + diff);

      await this.auctionRepository.update({
        where: { id: auctionId },
        data: { endTime: newEndTime },
      });
    }

    return bid;
  }

  async withdrawCreator(withdrawCreatorDto: WithdrawCreatorDto) {
    const { auctionId, creator, signature } = withdrawCreatorDto;

    const signMessageArray = new Uint8Array(bs58.default.decode(signature));
    const publicKey = new PublicKey(creator);

    if (
      !sign.detached.verify(
        new TextEncoder().encode(`Withdraw from ${auctionId}`),
        signMessageArray,
        publicKey.toBytes(),
      )
    ) {
      throw new UnauthorizedException('Invalid Signature');
    }

    const auction = await this.auctionRepository.get({
      where: { id: auctionId },
    });
    if (
      !auction ||
      auction.status !== AuctionStatus.ENDED ||
      auction.seller !== creator
    ) {
      throw new BadRequestException('No withdrawal allowed');
    }
    if (auction.fundsWithdrawn) {
      throw new BadRequestException('Funds already withdrawn');
    }
    await this.auctionRepository.update({
      where: { id: auctionId },
      data: { fundsWithdrawn: true },
    });
    const amount = Number(auction.highestBid);
    const tx = new Transaction();
    if (auction.tokenName === 'SOL') {
      tx.add(
        SystemProgram.transfer({
          fromPubkey: new PublicKey(process.env.ADMIN),
          toPubkey: new PublicKey(creator),
          lamports: amount * LAMPORTS_PER_SOL,
        }),
      );
    } else {
      const mint = new PublicKey(auction.bidTokenMint);
      const vaultAta = await getAssociatedTokenAddress(
        mint,
        new PublicKey(process.env.ADMIN),
        true,
      );
      const creatorAta = await getAssociatedTokenAddress(
        mint,
        new PublicKey(creator),
      );
      const { decimals } = await getMint(this.connection, mint);
      tx.add(
        createTransferInstruction(
          vaultAta,
          creatorAta,
          new PublicKey(process.env.ADMIN),
          amount * Math.pow(10, decimals),
        ),
      );
    }
    tx.feePayer = new PublicKey(process.env.ADMIN);
    const { blockhash } = await this.connection.getLatestBlockhash();
    tx.recentBlockhash = blockhash;
    const keypair = Keypair.fromSecretKey(
      bs58.default.decode(process.env.PK as string),
    );
    tx.partialSign(keypair);
    const rawTx = tx.serialize();
    let txSignature: string;
    try {
      txSignature = await this.connection.sendRawTransaction(rawTx);
      const confirmed = await confirmTransaction({
        connection: this.connection,
        tx: txSignature,
      });
      if (!confirmed) {
        throw new Error('Transaction not confirmed');
      }
    } catch (err) {
      await this.auctionRepository.update({
        where: { id: auctionId },
        data: { fundsWithdrawn: false },
      });
      throw new BadRequestException(`Withdrawal failed: ${err.message}`);
    }
    return { amount, signature: txSignature };
  }

  async like(likeAuctionDto: LikeAuctionDto) {
    const { auctionId, wallet, signature } = likeAuctionDto;

    const signMessageArray = new Uint8Array(bs58.default.decode(signature));
    const publicKey = new PublicKey(wallet);

    const auction = await this.auctionRepository.get({
      where: {
        id: auctionId,
      },
    });

    if (!auction) {
      throw new BadRequestException('Auction not found!');
    }

    if (auction.likes.includes(wallet)) {
      throw new BadRequestException('Already liked!');
    }

    if (
      !sign.detached.verify(
        new TextEncoder().encode(`Like ${auction.name}`),
        signMessageArray,
        publicKey.toBytes(),
      )
    ) {
      throw new BadRequestException('Invalid Signature');
    }

    return await this.auctionRepository.update({
      where: {
        id: auction.id,
      },
      data: {
        likes: {
          push: wallet,
        },
      },
    });
  }

  async unlike(likeAuctionDto: LikeAuctionDto) {
    const { auctionId, wallet, signature } = likeAuctionDto;

    const signMessageArray = new Uint8Array(bs58.default.decode(signature));
    const publicKey = new PublicKey(wallet);

    const auction = await this.auctionRepository.get({
      where: {
        id: auctionId,
      },
    });

    if (!auction) {
      throw new BadRequestException('Auction not found!');
    }

    if (!auction.likes.includes(wallet)) {
      throw new BadRequestException('Already unliked!');
    }

    if (
      !sign.detached.verify(
        new TextEncoder().encode(`Unlike ${auction.name}`),
        signMessageArray,
        publicKey.toBytes(),
      )
    ) {
      throw new BadRequestException('Invalid Signature');
    }

    return await this.auctionRepository.update({
      where: {
        id: auction.id,
      },
      data: {
        likes: {
          set: auction.likes.filter((likedWallet) => likedWallet !== wallet),
        },
      },
    });
  }
}
