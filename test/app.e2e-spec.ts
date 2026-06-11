import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { E2eTestModule } from './e2e-test.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { RequestIdInterceptor } from '../src/common/interceptors/request-id.interceptor';

const sampleOrder = {
  courier_partner: 'mock',
  order_id: `E2E-${Date.now()}`,
  payment_mode: 'PREPAID',
  pickup_address: {
    name: 'Warehouse',
    phone: '9876543210',
    address_line1: '123 Industrial Area',
    city: 'Gurgaon',
    state: 'Haryana',
    pincode: '122001',
  },
  delivery_address: {
    name: 'Customer',
    phone: '9123456789',
    address_line1: '456 Main Street',
    city: 'Delhi',
    state: 'Delhi',
    pincode: '110001',
  },
  package: {
    weight_kg: 1.5,
    description: 'Books',
  },
};

describe('Multi-Courier Platform (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ??
      'postgresql://courier:courier@localhost:5432/courier_platform';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [E2eTestModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new RequestIdInterceptor());
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /health', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('ok');
      });
  });

  it('POST /api/v1/orders creates mock order', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .send(sampleOrder)
      .expect(201);

    expect(res.body.order_id).toBe(sampleOrder.order_id);
    expect(res.body.courier_partner).toBe('mock');
    expect(res.body.awb_number).toBeDefined();
  });

  it('POST /api/v1/orders is idempotent on order_id', async () => {
    const orderId = `E2E-IDEM-${Date.now()}`;
    const payload = { ...sampleOrder, order_id: orderId };

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .send(payload)
      .expect(201);

    const res = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .send(payload)
      .expect(201);

    expect(res.body.order_id).toBe(orderId);
  });

  it('GET /api/v1/orders/:id/track', async () => {
    const orderId = `E2E-TRACK-${Date.now()}`;
    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .send({ ...sampleOrder, order_id: orderId })
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}/track`)
      .expect(200);

    expect(res.body.order_id).toBe(orderId);
    expect(res.body.status).toBeDefined();
  });

  it('POST /api/v1/orders/bulk returns batch_id', async () => {
    const ts = Date.now();
    const res = await request(app.getHttpServer())
      .post('/api/v1/orders/bulk')
      .send({
        orders: [
          { ...sampleOrder, order_id: `BULK-A-${ts}` },
          { ...sampleOrder, order_id: `BULK-B-${ts}` },
        ],
      })
      .expect(202);

    expect(res.body.batch_id).toBeDefined();

    await new Promise((r) => setTimeout(r, 500));

    const batch = await request(app.getHttpServer())
      .get(`/api/v1/batches/${res.body.batch_id}`)
      .expect(200);

    expect(batch.body.total_count).toBe(2);
    expect(batch.body.items).toHaveLength(2);
  });

  it('returns normalized error for unknown courier', () => {
    return request(app.getHttpServer())
      .post('/api/v1/orders')
      .send({
        ...sampleOrder,
        order_id: `E2E-UNKNOWN-${Date.now()}`,
        courier_partner: 'invalid',
      })
      .expect(400)
      .expect((res) => {
        expect(res.body.error.code).toBe('UNKNOWN_COURIER');
        expect(res.body.error.request_id).toBeDefined();
      });
  });
});
