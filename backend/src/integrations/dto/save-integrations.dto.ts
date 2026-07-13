import { IsOptional, IsString, IsUrl, ValidateIf } from 'class-validator';

/**
 * Every field is optional: the dashboard submits only the fields the user
 * actually edited, and the service merges them into what's already stored.
 * An empty string means "clear this credential".
 */
export class SaveIntegrationsDto {
  @IsOptional()
  @IsString()
  stripeApiKey?: string;

  @IsOptional()
  @IsString()
  stripeWebhookSecret?: string;

  @IsOptional()
  @IsString()
  pandadocApiKey?: string;

  @IsOptional()
  @IsString()
  ghlApiKey?: string;

  @IsOptional()
  @IsString()
  ghlLocationId?: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Slack webhook URL must be a https:// URL' })
  slackWebhookUrl?: string;
}
