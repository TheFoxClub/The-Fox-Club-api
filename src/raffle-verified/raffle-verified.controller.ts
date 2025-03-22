import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { RaffleVerifiedService } from './raffle-verified.service';
import { CreateRaffleVerifiedDto } from './dto/create-raffle-verified.dto';

@Controller('raffle-verified')
export class RaffleVerifiedController {
  constructor(private readonly raffleVerifiedService: RaffleVerifiedService) {}

  @Post()
  create(@Body() createRaffleVerifiedDto: CreateRaffleVerifiedDto) {
    return this.raffleVerifiedService.create(createRaffleVerifiedDto);
  }

  @Get(':candyId')
  get(@Param('candyId') candyId: string) {
    return this.raffleVerifiedService.get(candyId);
  }

  @Get()
  findAll() {
    return this.raffleVerifiedService.getAll();
  }
}
