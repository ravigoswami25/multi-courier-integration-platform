export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  bulkConcurrency: parseInt(process.env.BULK_CONCURRENCY ?? '10', 10),
  courierRetryCount: parseInt(process.env.COURIER_RETRY_COUNT ?? '3', 10),
  courierRetryBaseDelayMs: parseInt(
    process.env.COURIER_RETRY_BASE_DELAY_MS ?? '500',
    10,
  ),
});
