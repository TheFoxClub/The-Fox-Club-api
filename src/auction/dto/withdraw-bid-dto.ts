import { IsNotEmpty, IsString } from 'class-validator';

export class WithdrawBidDto {
  @IsNotEmpty()
  @IsString()
  auctionId: string;

  @IsNotEmpty()
  @IsString()
  bidder: string;

  @IsNotEmpty()
  signature: any
}
