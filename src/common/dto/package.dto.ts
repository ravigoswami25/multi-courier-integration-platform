import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class PackageDto {
  @IsNumber()
  @Min(0.01)
  weight_kg: number;

  @IsOptional()
  dimensions?: {
    length_cm: number;
    width_cm: number;
    height_cm: number;
  };

  @IsString()
  @IsNotEmpty()
  description: string;
}
