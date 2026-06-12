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
        DELHIVERY_BASE_URL: Joi.string()
          .default('https://staging-express.delhivery.com'),
        DELHIVERY_API_TOKEN: Joi.string().allow('').default(''),
        DELHIVERY_CLIENT_NAME: Joi.string().allow('').default(''),
        DELHIVERY_PICKUP_LOCATION: Joi.string().allow('').default(''),
        DELHIVERY_SHIPPING_MODE: Joi.string()
          .valid('Surface', 'Express')
          .default('Surface'),
        DELHIVERY_SELLER_GST_TIN: Joi.string().allow('').default(''),
        DELHIVERY_HSN_CODE: Joi.string().default('6109'),
        DELHIVERY_TIMEOUT_MS: Joi.number().default(10000),
      }),
    }),
  ],
})
export class ConfigModule {}
