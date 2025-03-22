import { IsNotEmpty, IsString, IsNumber, IsPositive } from 'class-validator';

export class CreateRaffleEntryDto {
  @IsNotEmpty()
  @IsString()
  tx: string;

  @IsNotEmpty()
  @IsString()
  raffleId: string;

  @IsNotEmpty()
  @IsString()
  wallet: string;

  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  amount: number;
}
