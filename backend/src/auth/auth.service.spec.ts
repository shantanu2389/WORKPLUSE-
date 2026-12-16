import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let jwtService: {
    signAsync: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(),
    };

    jwtService = {
      signAsync: vi.fn().mockResolvedValue('mock-jwt-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should throw ConflictException when registering an existing email', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', email: 'test@example.com' });

    await expect(
      service.register({
        companyName: 'Acme Inc',
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'Test@Example.com',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should register a new company and owner user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.$transaction.mockImplementation(async (callback) =>
      callback({
        organization: {
          create: vi.fn().mockResolvedValue({
            id: 'org-1',
            name: 'Acme Inc',
            slug: 'acme-inc-12345678',
          }),
        },
        user: {
          create: vi.fn().mockResolvedValue({
            id: 'user-1',
            firstName: 'Jane',
            lastName: 'Doe',
            email: 'jane@example.com',
          }),
        },
        membership: {
          create: vi.fn().mockResolvedValue({
            role: 'OWNER',
          }),
        },
      }),
    );

    const result = await service.register({
      companyName: 'Acme Inc',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      password: 'password123',
    });

    expect(result.accessToken).toBe('mock-jwt-token');
    expect(result.membership.role).toBe('OWNER');
    expect(result.organization.name).toBe('Acme Inc');
  });

  it('should throw UnauthorizedException for invalid login credentials', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({
        email: 'missing@example.com',
        password: 'password123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should return accessToken and organizations on valid login', async () => {
    const passwordHash = await bcrypt.hash('password123', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      passwordHash,
      memberships: [
        {
          role: 'OWNER',
          organization: {
            id: 'org-1',
            name: 'Acme Inc',
            slug: 'acme-inc',
          },
        },
      ],
    });

    const result = await service.login({
      email: 'jane@example.com',
      password: 'password123',
    });

    expect(result.accessToken).toBe('mock-jwt-token');
    expect(result.organizations).toHaveLength(1);
    expect(result.organizations[0].role).toBe('OWNER');
  });

  it('should return current user and organizations for getMe', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      memberships: [
        {
          role: 'OWNER',
          organization: {
            id: 'org-1',
            name: 'Acme Inc',
            slug: 'acme-inc',
          },
        },
      ],
    });

    const result = await service.getMe('user-1');

    expect(result.user.email).toBe('jane@example.com');
    expect(result.organizations).toHaveLength(1);
  });
});
