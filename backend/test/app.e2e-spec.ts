import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from '../src/app.module';
import { NotificationsService } from '../src/notifications/notifications.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { RedisService } from '../src/redis/redis.service';

describe('App (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let prismaMock: {
    $connect: ReturnType<typeof vi.fn>;
    $disconnect: ReturnType<typeof vi.fn>;
    user: { findUnique: ReturnType<typeof vi.fn> };
    membership: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
    department: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    employee: {
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      $connect: vi.fn(),
      $disconnect: vi.fn(),
      user: { findUnique: vi.fn().mockResolvedValue(null) },
      membership: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      department: {
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      employee: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(RedisService)
      .useValue({
        ping: vi.fn().mockResolvedValue({ status: 'up', latencyMs: 1 }),
        getJson: vi.fn().mockResolvedValue(null),
        setJson: vi.fn().mockResolvedValue(true),
        delByPrefix: vi.fn().mockResolvedValue(undefined),
      })
      .overrideProvider(NotificationsService)
      .useValue({
        enqueueEmployeeWelcome: vi.fn().mockResolvedValue(true),
      })
      .compile();

    jwtService = moduleFixture.get(JwtService);
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  it('/api/v1/auth/login (POST) rejects invalid payload', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: '123' })
      .expect(400);
  });

  it('/api/v1/auth/me (GET) requires authentication', () => {
    return request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('/api/v1/employees (GET) requires authentication', () => {
    return request(app.getHttpServer()).get('/api/v1/employees').expect(401);
  });

  it('/api/v1/employees (GET) returns employees for authenticated member', async () => {
    const token = await jwtService.signAsync({
      sub: 'user-1',
      email: 'owner@acme.com',
      organizationId: 'org-1',
    });

    prismaMock.membership.findUnique.mockResolvedValueOnce({
      organizationId: 'org-1',
      role: Role.OWNER,
    });
    prismaMock.employee.findMany.mockResolvedValueOnce([
      {
        id: '11111111-1111-4111-8111-111111111111',
        organizationId: 'org-1',
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@acme.com',
        employeeCode: 'EMP-001',
      },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/v1/employees')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].email).toBe('jane@acme.com');
  });

  it('/api/v1/employees (POST) allows OWNER and blocks EMPLOYEE role', async () => {
    const token = await jwtService.signAsync({
      sub: 'user-1',
      email: 'owner@acme.com',
      organizationId: 'org-1',
    });

    prismaMock.membership.findUnique.mockResolvedValueOnce({
      organizationId: 'org-1',
      role: Role.OWNER,
    });
    prismaMock.employee.create.mockResolvedValueOnce({
      id: '22222222-2222-4222-8222-222222222222',
      organizationId: 'org-1',
      firstName: 'John',
      lastName: 'Smith',
      email: 'john@acme.com',
      employeeCode: 'EMP-002',
    });

    const created = await request(app.getHttpServer())
      .post('/api/v1/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        firstName: 'John',
        lastName: 'Smith',
        email: 'john@acme.com',
        employeeCode: 'EMP-002',
      })
      .expect(201);

    expect(created.body.employeeCode).toBe('EMP-002');

    prismaMock.membership.findUnique.mockResolvedValueOnce({
      organizationId: 'org-1',
      role: Role.EMPLOYEE,
    });

    await request(app.getHttpServer())
      .post('/api/v1/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        firstName: 'Blocked',
        lastName: 'User',
        email: 'blocked@acme.com',
      })
      .expect(403);
  });

  it('/api/v1/redis/health (GET) reports redis status', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/redis/health')
      .expect(200);

    expect(response.body.module).toBe('redis');
    expect(response.body.status).toBe('up');
  });

  afterEach(async () => {
    await app.close();
  });
});
