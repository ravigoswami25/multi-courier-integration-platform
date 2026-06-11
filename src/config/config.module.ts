import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import appConfig from './app.config';
import databaseConfig from './database.config';
import courierConfig from './courier.config';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, courierConfig],
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'production', 'test')
          .default('development'),
        PORT: Joi.number().default(3000),
        DATABASE_URL: Joi.string().required(),
        DATABASE_DIRECT_URL: Joi.string().optional(),
        COURIER_RETRY_COUNT: Joi.number().default(3),
        COURIER_RETRY_BASE_DELAY_MS: Joi.number().default(500),
        BULK_CONCURRENCY: Joi.number().default(10),
        URBANEBOLT_BASE_URL: Joi.string()
          .default('https://uat.urbanebolt.in'),
        URBANEBOLT_CUSTOMER_CODE: Joi.string().default('UEBCUS0008'),
        URBANEBOLT_USERNAME: Joi.string().allow('').default(''),
        URBANEBOLT_PASSWORD: Joi.string().allow('').default(''),
        URBANEBOLT_TIMEOUT_MS: Joi.number().default(10000),
      }),
    }),
  ],
})
export class ConfigModule {}
