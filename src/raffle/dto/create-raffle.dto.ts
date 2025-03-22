import { PriceType } from '@prisma/client';
import { IsString, IsNotEmpty, IsNumber, IsPositive, IsEnum, IsOptional, IsBoolean } from 'class-validator';

export class CreateRaffleDto {
  @IsEnum(PriceType)
  type: PriceType;

  @IsString()
  @IsNotEmpty()
  nftType: string;

  @IsString()
  @IsNotEmpty()
  address: string;

  @IsString()
  @IsNotEmpty()
  tokenName: string;

  @IsString()
  @IsNotEmpty()
  tx: string;

  @IsString()
  @IsNotEmpty()
  creator: string;

  @IsString()
  @IsNotEmpty()
  mint: string;

  @IsNotEmpty()
  @IsNumber()
  price: number;

  @IsNotEmpty()
  endTime: Date;

  @IsNotEmpty()
  startTime: Date;

  @IsNotEmpty()
  attributes: any;

  @IsOptional()
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  image: string;

  @IsOptional()
  @IsString()
  collectionName: string;

  @IsOptional()
  @IsString()
  description: string;
  
  @IsNumber()
  fee: number
}
