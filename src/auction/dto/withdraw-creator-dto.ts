import { IsNotEmpty, IsString } from 'class-validator';

export class WithdrawCreatorDto {
  @IsNotEmpty()
  @IsString()
  auctionId: string;

  @IsNotEmpty()
  @IsString()
  creator: string;

  @IsNotEmpty()
  signature: any
}
