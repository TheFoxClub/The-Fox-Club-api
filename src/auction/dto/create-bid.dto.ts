import { IsNotEmpty, IsNumber, IsPositive, IsString } from 'class-validator';

export class CreateBidDto {
  @IsNotEmpty()
  @IsString()
  auctionId: string;

  @IsNotEmpty()
  @IsString()
  bidder: string;

  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsString()
  @IsNotEmpty()
  tx: string;
}
