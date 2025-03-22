import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { RaffleService } from './raffle.service';
import { CreateRaffleDto } from './dto/create-raffle.dto';
import { LikeRaffleDto } from './dto/like-raffle.dto';

@Controller('raffle')
export class RaffleController {
  constructor(private readonly raffleService: RaffleService) {}

  @Post()
  create(@Body() createRaffleDto: CreateRaffleDto) {
    return this.raffleService.create(createRaffleDto);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.raffleService.get(id);
  }

  @Get()
  getAll() {
    return this.raffleService.getAll();
  }

  @Post('like')
  like(@Body() likeRaffleDto: LikeRaffleDto) {
    return this.raffleService.like(likeRaffleDto);
  }

  @Post('unlike')
  unlike(@Body() likeRaffleDto: LikeRaffleDto) {
    return this.raffleService.unlike(likeRaffleDto);
  }

  @Get('sendMessage/discord')
  sendMessage() {
    return this.raffleService.sendMessage();
  }
}
