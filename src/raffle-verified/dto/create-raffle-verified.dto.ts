import { IsNotEmpty, IsString } from 'class-validator';

export class CreateRaffleVerifiedDto {
  @IsString()
  @IsNotEmpty()
  project: string;

  @IsString()
  @IsNotEmpty()
  image: string;

  @IsString()
  @IsNotEmpty()
  candyId: string;

  @IsString()
  @IsNotEmpty()
  type: string;
}
