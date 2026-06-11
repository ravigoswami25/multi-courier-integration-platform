export default () => ({
  urbanebolt: {
    baseUrl:
      process.env.URBANEBOLT_BASE_URL ?? 'https://uat.urbanebolt.in',
    customerCode: process.env.URBANEBOLT_CUSTOMER_CODE ?? 'UEBCUS0008',
    username: process.env.URBANEBOLT_USERNAME ?? '',
    password: process.env.URBANEBOLT_PASSWORD ?? '',
    timeoutMs: parseInt(process.env.URBANEBOLT_TIMEOUT_MS ?? '10000', 10),
  },
});
