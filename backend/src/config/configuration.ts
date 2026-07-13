import { plainToInstance } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsString, Matches, validateSync } from 'class-validator';

class EnvVars {
  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  @IsString()
  @IsNotEmpty()
  JWT_SECRET: string;

  @IsString()
  JWT_EXPIRES_IN: string = '7d';

  /// 32 bytes, hex-encoded. Enforced here rather than at first use so a bad key
  /// fails the boot instead of the first integration save.
  @Matches(/^[0-9a-fA-F]{64}$/, {
    message: 'ENCRYPTION_KEY must be 64 hex characters (32 bytes). Generate with: openssl rand -hex 32',
  })
  ENCRYPTION_KEY: string;

  @IsString()
  @IsNotEmpty()
  ANTHROPIC_API_KEY: string;

  @IsString()
  ANTHROPIC_MODEL: string = 'claude-opus-4-8';

  @IsString()
  SLACK_SIGNING_SECRET: string = '';

  @IsInt()
  PORT: number = 3001;

  @IsString()
  CORS_ORIGIN: string = 'http://localhost:3000';

  @IsIn(['development', 'production', 'test'])
  NODE_ENV: string = 'development';
}

export function validateEnv(raw: Record<string, unknown>): EnvVars {
  const parsed = plainToInstance(EnvVars, raw, { enableImplicitConversion: true });
  const errors = validateSync(parsed, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map((e) => Object.values(e.constraints ?? {}).join(', '))
      .join('\n  - ');
    throw new Error(`Invalid environment configuration:\n  - ${details}`);
  }

  return parsed;
}
