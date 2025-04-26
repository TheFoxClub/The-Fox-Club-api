import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { RaffleRepository } from 'src/raffle/raffle.repository';
import { RaffleEntryRepository } from './raffle-entry.repository';
import { CreateRaffleEntryDto } from './dto/create-raffle-entry.dto';
import { Connection, Transaction } from '@solana/web3.js';
import { confirmTransaction } from 'src/utils/confirmTransaction';
import { UserRepository } from 'src/user/user.repository';
import validEntryTx from 'src/utils/validEntryTx';
import verifyEntrySplTx from 'src/utils/validEntrySplTx';
import { sendPrize } from 'src/utils/sendPrize';

@Injectable()
export class RaffleEntryService {
  constructor(
    private raffleRepository: RaffleRepository,
    private raffleEntryRepository: RaffleEntryRepository,
    private userRepository: UserRepository,
    @Inject('Solana') private readonly connection: Connection,
  ) {}

  async create(createRaffleEntryDto: CreateRaffleEntryDto) {
    const { wallet, tx, amount, raffleId } = createRaffleEntryDto;

    try {
      const raffle = await this.raffleRepository.get({
        where: {
          id: raffleId,
        },
      });

      if (!raffle) {
        throw new BadRequestException('Raffle not found');
      }

      if (raffle.endTime && new Date() > new Date(raffle.endTime)) {
        throw new BadRequestException('Raffle already finished.');
      }

      const userTickets = await this.raffleEntryRepository.getAll({
        where: {
          wallet,
          raffleId,
        },
      });

      const txbuffer = tx as unknown as { data: Buffer };

      const transaction = Transaction.from(txbuffer.data);
      const clientInstructions = transaction.instructions;

      // const isValid = await validEntryTx(
      //   wallet,
      //   clientInstructions,
      //   amount,
      //   raffle.price,
      //   raffle.creator
      // );

      // if (!isValid) {
      //   throw new BadRequestException('Invalid transaction');
      // }

      const rawTransaction = transaction.serialize();

      const txSignature =
        await this.connection.sendRawTransaction(rawTransaction);

      console.log(txSignature);

      const alreadyExists = await this.raffleEntryRepository.get({
        where: {
          tx: txSignature,
        },
      });

      if (alreadyExists) {
        throw new BadRequestException('Transaction already exists');
      }

      const confirmed = await confirmTransaction({
        connection: this.connection,
        tx: txSignature,
      });

      if (!confirmed) {
        throw new BadRequestException('Transaction not confirmed');
      }

      await this.userRepository.upsert({
        where: {
          wallet,
        },
        create: {
          wallet,
        },
        update: {
          wallet,
        },
      });

      const user = await this.userRepository.get({
        where: {
          wallet,
        },
      });

      user.balance += (amount * raffle.price) / 0.01;

      const { id: userId, ...userRaw } = user;

      await this.userRepository.update({
        where: { id: userId },
        data: userRaw,
      });

      raffle.ticketsSold += amount;
      const { id, ...raw } = raffle;

      await this.raffleRepository.update({
        where: { id: id },
        data: raw,
      });

      const raffleEntry = await this.raffleEntryRepository.create({
        data: {
          raffleId,
          tx: txSignature,
          process: 'completed',
          purchasedTickets: amount,
          wallet,
        },
      });

      const totalEntrys = await this.raffleEntryRepository.getAll({
        where: {
          raffleId,
        },
      });

      return raffleEntry;
    } catch (error) {
      console.log(error);
      return error;
    }
  }

  async createSpl(createRaffleEntryDto: CreateRaffleEntryDto) {
    const { wallet, tx, amount, raffleId } = createRaffleEntryDto;

    const raffle = await this.raffleRepository.get({
      where: {
        id: raffleId,
      },
    });

    if (!raffle) {
      throw new BadRequestException('Raffle not found');
    }

    if (raffle.endTime && new Date() > new Date(raffle.endTime)) {
      throw new BadRequestException('Raffle already finished.');
    }

    const userTickets = await this.raffleEntryRepository.getAll({
      where: {
        wallet,
        raffleId,
      },
    });

    const txbuffer = tx as unknown as { data: Buffer };

    const transaction = Transaction.from(txbuffer.data);
    const instructions = transaction.instructions;

    // const isValid = await verifyEntrySplTx(
    //   this.connection,
    //   wallet,
    //   raffle.creator,
    //   instructions,
    //   raffle.address,
    //   amount,
    //   raffle.price
    // );

    // if (!isValid) {
    //   throw new BadRequestException('Invalid transaction');
    // }

    const rawTransaction = transaction.serialize();

    const txSignature =
      await this.connection.sendRawTransaction(rawTransaction);

    const alreadyExists = await this.raffleEntryRepository.get({
      where: {
        tx: txSignature,
      },
    });

    if (alreadyExists) {
      throw new BadRequestException('Transaction already exists');
    }

    const confirmed = await confirmTransaction({
      connection: this.connection,
      tx: txSignature,
    });

    if (!confirmed) {
      throw new BadRequestException('Transaction not confirmed');
    }

    await this.userRepository.upsert({
      where: {
        wallet,
      },
      create: {
        wallet,
      },
      update: {
        wallet,
      },
    });

    const user = await this.userRepository.get({
      where: {
        wallet,
      },
    });

    if (raffle.tokenName === '$FRENS') {
      user.balance += (amount * raffle.price) / 100000;
    } else if (raffle.tokenName === '$MINE') {
      user.balance += (amount * raffle.price) / 5000;
    } else if (raffle.tokenName === '$BASC') {
      user.balance += (amount * raffle.price) / 1;
    } else if (raffle.tokenName === '$MEG') {
      user.balance += (amount * raffle.price) / 1000000;
    } else if (raffle.tokenName === '$JUP') {
      user.balance += (amount * raffle.price) / 1;
    }

    const { id: userId, ...userRaw } = user;

    await this.userRepository.update({
      where: { id: userId },
      data: userRaw,
    });

    raffle.ticketsSold += amount;
    const { id, ...raw } = raffle;

    await this.raffleRepository.update({
      where: { id: id },
      data: raw,
    });

    const raffleEntry = await this.raffleEntryRepository.create({
      data: {
        raffleId,
        tx: txSignature,
        process: 'completed',
        purchasedTickets: amount,
        wallet,
      },
    });

    const totalEntrys = await this.raffleEntryRepository.getAll({
      where: {
        raffleId,
      },
    });

    return raffleEntry;
  }

  async findByWallet(wallet: string, raffleId: string) {
    const userTickets = await this.raffleEntryRepository.getAll({
      where: {
        wallet,
        raffleId,
      },
    });

    const totalAmount = userTickets.reduce((accumulator, ticket) => {
      return accumulator + ticket.purchasedTickets;
    }, 0);

    return totalAmount;
  }

  async history(raffleId: string) {
    const tickets = await this.raffleEntryRepository.getAll({
      where: {
        raffleId,
      },
    });

    const ticketCountByWallet = {};

    tickets.forEach((ticket) => {
      const { wallet, purchasedTickets } = ticket;
      if (!ticketCountByWallet[wallet]) {
        ticketCountByWallet[wallet] = { wallet, amount: purchasedTickets };
      } else {
        ticketCountByWallet[wallet].amount += purchasedTickets;
      }
    });

    const resultArray = Object.values(ticketCountByWallet);

    return resultArray;
  }
}
