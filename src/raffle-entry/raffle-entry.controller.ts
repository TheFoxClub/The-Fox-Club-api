import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { RaffleEntryService } from './raffle-entry.service';
import { CreateRaffleEntryDto } from './dto/create-raffle-entry.dto';

@Controller('raffle-entry')
export class RaffleEntryController {
  constructor(private readonly raffleEntryService: RaffleEntryService) { }

  @Post()
  create(@Body() createRaffleEntryDto: CreateRaffleEntryDto) {
    return this.raffleEntryService.create(createRaffleEntryDto);
  }

  @Post('spl')
  createSpl(@Body() createRaffleEntryDto: CreateRaffleEntryDto) {
    return this.raffleEntryService.createSpl(createRaffleEntryDto);
  }

  @Get(':wallet/:raffleId')
  findByWallet(
    @Param('wallet') wallet: string,
    @Param('raffleId') raffleId: string,
  ) {
    return this.raffleEntryService.findByWallet(wallet, raffleId);
  }

  @Get(':raffleId')
  history(@Param('raffleId') raffleId: string) {
    return this.raffleEntryService.history(raffleId);
  }
}
