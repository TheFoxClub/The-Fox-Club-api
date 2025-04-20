import { IsString, IsNotEmpty, IsNumber, IsPositive } from 'class-validator';

export class CreateAuctionDto {
  @IsNotEmpty()
  @IsString()
  seller: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  image: string;

  @IsNotEmpty()
  @IsString()
  nftMint: string;

  @IsString()
  @IsNotEmpty()
  nftType: string;

  @IsNotEmpty()
  @IsString()
  bidTokenMint: string;

  @IsNotEmpty()
  startTime: Date;

  @IsNotEmpty()
  @IsString()
  endTime: Date;

  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  initialBid: number;

  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  bidIncrementPercent: number;

  @IsString()
  @IsNotEmpty()
  tx: string;

  @IsString()
  @IsNotEmpty()
  tokenName: string

  @IsString()
  @IsNotEmpty()
  collectionName: string;

  @IsNotEmpty()
  attributes: any;

  @IsNumber()
  fee: number
}
