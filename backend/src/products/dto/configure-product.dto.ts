import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ConfigureProductDto {
  @IsString()
  @IsNotEmpty({ message: 'stripeProductId is required' })
  stripeProductId: string;

  @IsOptional()
  @IsString()
  productName?: string;

  @IsOptional()
  @IsString()
  contractTemplateId?: string;

  @IsOptional()
  @IsString()
  ghlTag?: string;

  @IsOptional()
  @IsString()
  welcomeEmailTemplateId?: string;

  @IsOptional()
  @IsBoolean()
  approvalMode?: boolean;
}
