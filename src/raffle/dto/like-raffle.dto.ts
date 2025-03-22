import { IsString, IsNotEmpty } from 'class-validator';

export class LikeRaffleDto {
  @IsString()
  @IsNotEmpty()
  raffleId: string;

  @IsString()
  @IsNotEmpty()
  wallet: string;

  @IsNotEmpty()
  signature: any;
}
