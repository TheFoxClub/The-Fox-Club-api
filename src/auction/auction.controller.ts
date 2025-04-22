import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CreateAuctionDto } from './dto/create-auction.dto';
import { AuctionService } from './auction.service';
import { CreateBidDto } from './dto/create-bid.dto';
import { WithdrawBidDto } from './dto/withdraw-bid-dto';
import { WithdrawCreatorDto } from './dto/withdraw-creator-dto';
import { LikeAuctionDto } from './dto/like-auction.dto';

@Controller('auction')
export class AuctionController {
  constructor(private readonly auctionService: AuctionService) {}

  @Post()
  create(@Body() createAuctionDto: CreateAuctionDto) {
    return this.auctionService.create(createAuctionDto);
  }

  @Post('place-bid')
  placeBid(@Body() createBidDto: CreateBidDto) {
    return this.auctionService.placeBid(createBidDto);
  }

  @Post('withdraw-bid')
  withdrawBid(@Body() withdrawBidDto: WithdrawBidDto) {
    return this.auctionService.withdrawBid(withdrawBidDto);
  }

  @Post('withdraw-creator')
  withdrawCreator(@Body() withdrawCreatorDto: WithdrawCreatorDto) {
    return this.auctionService.withdrawCreator(withdrawCreatorDto);
  }

  @Post('like')
  like(@Body() likeAuctionDto: LikeAuctionDto) {
    return this.auctionService.like(likeAuctionDto);
  }

  @Post('unlike')
  unlike(@Body() likeAuctionDto: LikeAuctionDto) {
    return this.auctionService.unlike(likeAuctionDto);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.auctionService.get(id);
  }

  @Get()
  async getAll() {
    return this.auctionService.getAll();
  }
}
