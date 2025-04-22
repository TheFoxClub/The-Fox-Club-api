import { IsString, IsNotEmpty } from 'class-validator';

export class LikeAuctionDto {
  @IsString()
  @IsNotEmpty()
  auctionId: string;

  @IsString()
  @IsNotEmpty()
  wallet: string;

  @IsNotEmpty()
  signature: any;
}
