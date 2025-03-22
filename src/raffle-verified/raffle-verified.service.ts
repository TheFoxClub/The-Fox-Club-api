import {
  BadRequestException,
  NotFoundException,
  Injectable,
} from '@nestjs/common';
import { RaffleVerifiedRepository } from './raffle-verified.repository';
import { CreateRaffleVerifiedDto } from './dto/create-raffle-verified.dto';

@Injectable()
export class RaffleVerifiedService {
  constructor(
    private readonly raffleVerifiedRepository: RaffleVerifiedRepository,
  ) {}

  async create(createRaffleVerifiedDto: CreateRaffleVerifiedDto) {
    const { candyId, project, type, image } = createRaffleVerifiedDto;
    const existRaffleVerified = await this.raffleVerifiedRepository.get({
      where: {
        candyId,
      },
    });

    if (existRaffleVerified) {
      throw new BadRequestException('raffle verified already exists');
    }
    const raffleVerified = await this.raffleVerifiedRepository.create({
      data: {
        image,
        candyId,
        project,
        type
      },
    });
    return raffleVerified;
  }

  async getAll() {
    const data = await this.raffleVerifiedRepository.getAll();
    return data;
  }

  async get(candyId: string) {
    const raffleVerified = await this.raffleVerifiedRepository.get({
      where: {
        candyId,
      },
    });
    if (!raffleVerified) {
      throw new NotFoundException();
    }
    return raffleVerified;
  }
}
