import { plainToInstance } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min, validateSync } from 'class-validator';

export class EnvironmentVariables {
  @IsString()
  NODE_ENV: string = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 4000;

  @IsString()
  DB_HOST: string = 'localhost';

  @IsInt()
  DB_PORT: number = 5432;

  @IsString()
  DB_USERNAME: string = 'postgres';

  @IsString()
  DB_PASSWORD: string = 'postgres';

  @IsString()
  DB_NAME: string = 'ecommerce';

  @IsBoolean()
  @IsOptional()
  DB_SSL?: boolean = false;

  @IsString()
  REDIS_HOST: string = 'localhost';

  @IsInt()
  REDIS_PORT: number = 6379;

  @IsString()
  @IsOptional()
  REDIS_PASSWORD?: string;

  @IsString()
  JWT_ACCESS_SECRET!: string;

  @IsString()
  JWT_REFRESH_SECRET!: string;

  @IsString()
  JWT_ACCESS_EXPIRES_IN: string = '15m';

  @IsString()
  JWT_REFRESH_EXPIRES_IN: string = '7d';

  @IsString()
  CORS_ORIGINS: string = 'http://localhost:5173,http://localhost:8081';

  @IsString()
  PAYMENT_WEBHOOK_SECRET: string = 'whsec_dev_change_in_production';

  @IsString()
  @IsOptional()
  STRIPE_SECRET_KEY?: string;

  @IsString()
  UPLOAD_DIR: string = './uploads';

  @IsString()
  @IsOptional()
  SMTP_HOST?: string;

  @IsInt()
  @IsOptional()
  SMTP_PORT?: number = 587;

  @IsString()
  @IsOptional()
  SMTP_USER?: string;

  @IsString()
  @IsOptional()
  SMTP_PASS?: string;

  @IsString()
  EMAIL_FROM: string = 'no-reply@aethercommerce.io';

  @IsString()
  APP_URL: string = 'http://localhost:5173';
}

export function validateEnv(config: Record<string, unknown>) {
  const normalized = {
    ...config,
    PORT: config.PORT ? Number(config.PORT) : 4000,
    DB_PORT: config.DB_PORT ? Number(config.DB_PORT) : 5432,
    REDIS_PORT: config.REDIS_PORT ? Number(config.REDIS_PORT) : 6379,
    SMTP_PORT: config.SMTP_PORT ? Number(config.SMTP_PORT) : 587,
    DB_SSL: config.DB_SSL === 'true' || config.DB_SSL === true,
  };

  const validatedConfig = plainToInstance(EnvironmentVariables, normalized, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new Error(`Environment validation failed: ${errors.toString()}`);
  }
  return validatedConfig;
}
