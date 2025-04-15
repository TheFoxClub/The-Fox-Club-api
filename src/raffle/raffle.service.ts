import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RaffleRepository } from './raffle.repository';
import { CreateRaffleDto } from './dto/create-raffle.dto';
import { Transaction, PublicKey, Connection } from '@solana/web3.js';
import { Metaplex } from '@metaplex-foundation/js';
import { RaffleVerifiedRepository } from 'src/raffle-verified/raffle-verified.repository';
import { InjectQueue } from '@nestjs/bullmq';
import { NOTIFIER_QUEUE, SENDER_QUEUE } from 'src/constants';
import { Queue } from 'bullmq';
import { Client, TextChannel, EmbedBuilder } from 'discord.js';
import { LikeRaffleDto } from './dto/like-raffle.dto';
import * as bs58 from 'bs58';
import { sign } from 'tweetnacl';
import { RaffleEntryRepository } from 'src/raffle-entry/raffle-entry.repository';

@Injectable()
export class RaffleService {
  constructor(
    private readonly raffleRepository: RaffleRepository,
    private readonly raffleVerifiedRepository: RaffleVerifiedRepository,
    private raffleEntryRepository: RaffleEntryRepository,

    @Inject('Solana') private readonly connection: Connection,
    @InjectQueue(SENDER_QUEUE) private readonly senderQueue: Queue,
    @InjectQueue(NOTIFIER_QUEUE) private readonly notifierQueue: Queue,

    private readonly client: Client,
  ) {}

  async create(createRaffleDto: CreateRaffleDto) {
    const {
      type,
      address,
      tokenName,
      creator,
      tx,
      mint,
      startTime,
      endTime,
      price,
      attributes,
      image,
      name,
      collectionName,
      description,
      nftType,
      fee,
    } = createRaffleDto;

    try {
      const txbuffer = tx as unknown as { data: Buffer };

      const transaction = Transaction.from(txbuffer.data);
      const clientInstructions = transaction.instructions;
      // is valid

      const rawTransaction = transaction.serialize();
      const txSignature =
        await this.connection.sendRawTransaction(rawTransaction);

      const txSigExists = await this.raffleRepository.get({
        where: {
          tx: txSignature,
        },
      });

      if (txSigExists) {
        throw new BadRequestException('Transaction already exists');
      }

      const raffle = await this.raffleRepository.create({
        data: {
          fee,
          type,
          address,
          tokenName,
          creator,
          endTime: new Date(endTime),
          startTime: new Date(startTime),
          image: image,
          name: name,
          mint,
          price: Number(price),
          collectionName: collectionName || 'project',
          attributes,
          tx: txSignature,
          description: description,
          nftType,
        },
      });

      const startTimeMillis = new Date(raffle.startTime).getTime();
      const endTimeMillis = new Date(raffle.endTime).getTime();

      const timeUntilEnd = endTimeMillis - startTimeMillis;

      await this.senderQueue.add(
        'create-raffle',
        {
          raffleId: raffle.id,
          endTime: raffle.endTime,
          nftType: raffle.nftType,
        },
        {
          delay: timeUntilEnd,
          attempts: 5,
        },
      );

      // await this.notifierQueue.add(
      //   'send-discord-message',
      //   {
      //     raffleId: raffle.id,
      //     messageType: '1-day-reminder',
      //   },
      //   {
      //     delay: timeUntilEnd - 24 * 60 * 60 * 1000,
      //     attempts: 1,
      //   },
      // );

      // await this.notifierQueue.add(
      //   'send-discord-message',
      //   {
      //     raffleId: raffle.id,
      //     messageType: '1-hour-reminder',
      //   },
      //   {
      //     delay: timeUntilEnd - 60 * 60 * 1000,
      //     attempts: 1,
      //   },
      // );

      // const channel = await this.client.channels.fetch(
      //   process.env.DISCORD_CHANNEL_ID,
      // );

      // if (!channel || !(channel instanceof TextChannel)) {
      //   throw new Error('Channel not found or is not a text channel');
      // }

      // const embedMsg = new EmbedBuilder()
      //   .setTitle('New raffle created')
      //   .setURL(`https://raffles.frenslabs.io/raffles/${raffle.id}`)
      //   .setImage(image)
      //   .setFields([
      //     {
      //       name: 'Name',
      //       value: name,
      //     },
      //     {
      //       name: 'Creator',
      //       value: creator,
      //     },
      //     {
      //       name: 'Price',
      //       value: `${raffle.price} ${raffle.tokenName}`,
      //     },
      //   ]);

      // await channel.send({
      //   content: '<@&1305812467003293776>',
      //   embeds: [embedMsg],
      // });

      return raffle;
    } catch (error) {
      console.log(error);
      return error;
    }
  }

  async get(id: string) {
    const raffle = await this.raffleRepository.get({
      where: {
        id,
      },
    });
    if (!raffle) {
      throw new NotFoundException('Raffle not found');
    }
    return raffle;
  }

  async getAll(wallet?: string) {
    const raffles = await this.raffleRepository.getAll();

    if (wallet) {
      const raffleIds = raffles.map((r) => r.id);
      const walletEntriesCountList =
        await this.raffleEntryRepository.groupByRaffleId(wallet, raffleIds);

      const countMap = walletEntriesCountList.reduce(
        (acc, item) => {
          acc[item.raffleId] = item.count;
          return acc;
        },
        {} as Record<string, number>,
      );

      return raffles.map((raffle) => ({
        ...raffle,
        walletEntriesCount: countMap[raffle.id] || 0,
      }));
    }

    return raffles;
  }

  async like(likeRaffleDto: LikeRaffleDto) {
    const { raffleId, wallet, signature } = likeRaffleDto;

    const signMessageArray = new Uint8Array(bs58.default.decode(signature));
    const publicKey = new PublicKey(wallet);

    const raffle = await this.raffleRepository.get({
      where: {
        id: raffleId,
      },
    });

    if (!raffle) {
      throw new BadRequestException('Raffle not found!');
    }

    if (raffle.likes.includes(wallet)) {
      throw new BadRequestException('Already liked!');
    }

    if (
      !sign.detached.verify(
        new TextEncoder().encode(`Like ${raffle.name}`),
        signMessageArray,
        publicKey.toBytes(),
      )
    ) {
      throw new BadRequestException('Invalid Signature');
    }

    return await this.raffleRepository.update({
      where: {
        id: raffle.id,
      },
      data: {
        likes: {
          push: wallet,
        },
      },
    });
  }

  async unlike(likeRaffleDto: LikeRaffleDto) {
    const { raffleId, wallet, signature } = likeRaffleDto;

    const signMessageArray = new Uint8Array(bs58.default.decode(signature));
    const publicKey = new PublicKey(wallet);

    const raffle = await this.raffleRepository.get({
      where: {
        id: raffleId,
      },
    });

    if (!raffle) {
      throw new BadRequestException('Raffle not found!');
    }

    if (!raffle.likes.includes(wallet)) {
      throw new BadRequestException('Already unliked!');
    }

    if (
      !sign.detached.verify(
        new TextEncoder().encode(`Unlike ${raffle.name}`),
        signMessageArray,
        publicKey.toBytes(),
      )
    ) {
      throw new BadRequestException('Invalid Signature');
    }

    return await this.raffleRepository.update({
      where: {
        id: raffle.id,
      },
      data: {
        likes: {
          set: raffle.likes.filter((likedWallet) => likedWallet !== wallet),
        },
      },
    });
  }

  async sendMessage() {
    //   const channel = await this.client.channels.fetch(
    //     process.env.DISCORD_CHANNEL_ID,
    //   );

    //   if (!channel || !(channel instanceof TextChannel)) {
    //     throw new Error('Channel not found or is not a text channel');
    //   }

    //   const embedMsg = new EmbedBuilder()
    //     .setTitle('Congratulations!')
    //     .setURL('https://raffles.frenslabs.io/raffles/67536a8a0cc8eed3cc9fcf89')
    //     .setImage(
    //       'https://shdw-drive.genesysgo.net/CYArtQMeYBCydLWJMvituA6TrckkrXnrvZixUQwbEdK3/31SipxUNLFcusCFtPriYCZRgmDevXnnMGhvfD63FjLdm-1732533320341.png',
    //     )
    //     .setFields([
    //       {
    //         name: 'Name',
    //         value: `FRENS #2526`,
    //       },
    //       {
    //         name: 'Winner',
    //         value: `J7eRgv7zHDoRSWeqjhVjhE89q4XQpMcKAF3F6uQaHqxs`,
    //       },
    //     ]);

    //   await channel.send({
    //     content: '<@&1305812467003293776>',
    //     embeds: [embedMsg],
    //   });
    //   return;

    return await this.raffleRepository.update({
      where: {
        id: '67686c6a6ea3a462825ae880',
      },
      data: {
        winner: 'AwGpXeUe5yoXPQFEY6yHTeEjKVeH5yNdusrcKBxmganX',
      },
    });
  }
}
