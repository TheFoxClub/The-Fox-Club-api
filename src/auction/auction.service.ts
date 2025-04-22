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
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import * as bs58 from 'bs58';
import { WithdrawBidDto } from './dto/withdraw-bid-dto';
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
    const validBids = auction.bids.filter((b) => !b.withdrawn);
    const sumsByWallet = validBids.reduce(
      (acc, bid) => {
        const amt = Number(bid.amount);
        acc[bid.bidder] = (acc[bid.bidder] || 0) + amt;
        return acc;
      },
      {} as Record<string, number>,
    );
    const bidsSummed = Object.entries(sumsByWallet)
      .map(([bidder, totalAmount]) => ({ bidder, totalAmount }))
      .sort((a, b) => b.totalAmount - a.totalAmount);
    return { ...auction, bids: bidsSummed };
  }

  async getAll() {
    const auctions = await this.auctionRepository.getAll({
      include: { bids: true },
    });

    return auctions.map((auction) => {
      const validBids = auction.bids.filter((b) => !b.withdrawn);
      const sumsByWallet = validBids.reduce(
        (acc, bid) => {
          const amt = Number(bid.amount);
          acc[bid.bidder] = (acc[bid.bidder] || 0) + amt;
          return acc;
        },
        {} as Record<string, number>,
      );
      const bidsSummed = Object.entries(sumsByWallet)
        .map(([bidder, totalAmount]) => ({ bidder, totalAmount }))
        .sort((a, b) => b.totalAmount - a.totalAmount);
      return { ...auction, bids: bidsSummed };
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

    const agg = await this.bidRepository.aggregate({
      _sum: { amount: true },
      where: { auctionId, bidder: bidder },
    });

    const userBids = auction.bids.filter(
      (b) => b.bidder === bidder && b.withdrawn === false,
    );

    const previousTotal = userBids.reduce(
      (sum, b) => sum + Number(b.amount),
      0,
    );

    if (previousTotal === 0) {
      if (amount < auction.initialBid) {
        throw new BadRequestException(
          `The first bid must be at least ${auction.initialBid}`,
        );
      }
    } else {
      const required =
        Number(previousTotal) * (auction.bidIncrementPercent / 100);

      if (amount < required) {
        throw new BadRequestException(
          `The minimum bid is now ${required} (increment of ${auction.bidIncrementPercent}%)`,
        );
      }
    }

    const txbuffer = tx as unknown as { data: Buffer };

    const transaction = Transaction.from(txbuffer.data);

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

    const bid = await this.bidRepository.create({
      data: {
        auctionId,
        bidder,
        amount,
        tx: txSignature,
      },
    });

    const newTotal = previousTotal + amount;
    const currentHigh = auction.highestBid ?? 0;

    if (newTotal > currentHigh) {
      await this.auctionRepository.update({
        where: { id: auctionId },
        data: {
          highestBid: newTotal,
          highestBidder: bidder,
        },
      });
    }

    return bid;
  }

  async withdrawBid(withdrawBidDto: WithdrawBidDto) {
    const { auctionId, bidder, signature } = withdrawBidDto;

    const signMessageArray = new Uint8Array(bs58.default.decode(signature));
    const publicKey = new PublicKey(bidder);

    if (
      !sign.detached.verify(
        new TextEncoder().encode(`Withdraw bid from ${auctionId}`),
        signMessageArray,
        publicKey.toBytes(),
      )
    ) {
      throw new UnauthorizedException('Invalid Signature');
    }

    const auction = await this.auctionRepository.get({
      where: { id: auctionId },
      include: { bids: true },
    });
    if (
      !auction ||
      auction.status !== AuctionStatus.ENDED ||
      auction.highestBidder === bidder
    ) {
      throw new BadRequestException('No withdrawal allowed');
    }

    const userBids = auction.bids.filter(
      (b) => b.bidder === bidder && b.withdrawn === false,
    );

    const totalAmount = userBids.reduce((sum, b) => sum + Number(b.amount), 0);

    if (totalAmount === 0) {
      throw new BadRequestException('There are no bids to redeem');
    }

    const updateResult = await this.bidRepository.updateMany({
      where: { auctionId, bidder, withdrawn: false },
      data: { withdrawn: true },
    });
    if (updateResult.count === 0) {
      throw new BadRequestException('Withdrawal already processed');
    }

    const tx = new Transaction();
    if (auction.tokenName === 'SOL') {
      tx.add(
        SystemProgram.transfer({
          fromPubkey: new PublicKey(process.env.ADMIN),
          toPubkey: new PublicKey(bidder),
          lamports: totalAmount * LAMPORTS_PER_SOL,
        }),
      );
    } else {
      const mint = new PublicKey(auction.bidTokenMint);
      const vaultAta = await getAssociatedTokenAddress(
        mint,
        new PublicKey(process.env.ADMIN),
        true,
      );
      const bidderAta = await getAssociatedTokenAddress(
        mint,
        new PublicKey(bidder),
      );

      const { decimals } = await getMint(this.connection, mint);

      tx.add(
        createTransferInstruction(
          vaultAta,
          bidderAta,
          new PublicKey(process.env.ADMIN),
          totalAmount * Math.pow(10, decimals),
          [],
          TOKEN_PROGRAM_ID,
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
      await this.bidRepository.updateMany({
        where: { auctionId, bidder, withdrawn: true },
        data: { withdrawn: false },
      });
      throw new BadRequestException(`Withdrawal failed: ${err.message}`);
    }

    return { totalAmount, signature: txSignature };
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
