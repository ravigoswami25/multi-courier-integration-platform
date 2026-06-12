export default () => ({
  urbanebolt: {
    baseUrl:
      process.env.URBANEBOLT_BASE_URL ?? 'https://uat.urbanebolt.in',
    customerCode: process.env.URBANEBOLT_CUSTOMER_CODE ?? 'UEBCUS0008',
    username: process.env.URBANEBOLT_USERNAME ?? '',
    password: process.env.URBANEBOLT_PASSWORD ?? '',
    timeoutMs: parseInt(process.env.URBANEBOLT_TIMEOUT_MS ?? '10000', 10),
  },
  delhivery: {
    baseUrl:
      process.env.DELHIVERY_BASE_URL ??
      'https://staging-express.delhivery.com',
    apiToken: process.env.DELHIVERY_API_TOKEN ?? '',
    clientName: process.env.DELHIVERY_CLIENT_NAME ?? '',
    pickupLocation: process.env.DELHIVERY_PICKUP_LOCATION ?? '',
    shippingMode:
      process.env.DELHIVERY_SHIPPING_MODE === 'Express' ? 'Express' : 'Surface',
    sellerGstTin: process.env.DELHIVERY_SELLER_GST_TIN ?? '',
    hsnCode: process.env.DELHIVERY_HSN_CODE ?? '6109',
    timeoutMs: parseInt(process.env.DELHIVERY_TIMEOUT_MS ?? '10000', 10),
  },
});
