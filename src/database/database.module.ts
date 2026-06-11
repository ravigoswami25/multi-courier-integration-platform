import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Order } from './entities/order.entity';
import { TrackingHistory } from './entities/tracking-history.entity';
import { Batch } from './entities/batch.entity';
import { BatchItem } from './entities/batch-item.entity';

function isSupabaseUrl(url: string): boolean {
  return url.includes('supabase.com');
}

function isPgbouncerUrl(url: string): boolean {
  return url.includes('pgbouncer=true') || url.includes(':6543/');
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const databaseUrl = configService.get<string>('databaseUrl');
        if (!databaseUrl) {
          throw new Error('DATABASE_URL is required');
        }

        const directUrl = configService.get<string>('databaseDirectUrl');
        const useSupabase = isSupabaseUrl(databaseUrl);
        const usePgbouncer = isPgbouncerUrl(databaseUrl);

        // Prefer direct connection for schema sync; pooler for runtime queries
        const connectionUrl =
          configService.get<string>('nodeEnv') !== 'production' &&
          directUrl
            ? directUrl
            : databaseUrl;

        return {
          type: 'postgres' as const,
          url: connectionUrl,
          entities: [Order, TrackingHistory, Batch, BatchItem],
          synchronize: configService.get<string>('nodeEnv') !== 'production',
          logging: configService.get<string>('nodeEnv') === 'development',
          ssl: useSupabase ? { rejectUnauthorized: false } : undefined,
          extra: useSupabase
            ? {
                ssl: { rejectUnauthorized: false },
                max: 10,
                ...(usePgbouncer && !directUrl
                  ? { prepareThreshold: 0 }
                  : {}),
              }
            : undefined,
        };
      },
    }),
    TypeOrmModule.forFeature([Order, TrackingHistory, Batch, BatchItem]),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
