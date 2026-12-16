import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { EmployeesService } from './employees.service';

describe('EmployeesService', () => {
  let service: EmployeesService;
  let prisma: {
    employee: {
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    department: {
      findFirst: ReturnType<typeof vi.fn>;
    };
  };
  let redisService: {
    getJson: ReturnType<typeof vi.fn>;
    setJson: ReturnType<typeof vi.fn>;
    delByPrefix: ReturnType<typeof vi.fn>;
  };
  let notificationsService: {
    enqueueEmployeeWelcome: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    prisma = {
      employee: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      department: {
        findFirst: vi.fn(),
      },
    };

    redisService = {
      getJson: vi.fn().mockResolvedValue(null),
      setJson: vi.fn().mockResolvedValue(true),
      delByPrefix: vi.fn().mockResolvedValue(undefined),
    };

    notificationsService = {
      enqueueEmployeeWelcome: vi.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeesService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redisService },
        { provide: NotificationsService, useValue: notificationsService },
      ],
    }).compile();

    service = module.get<EmployeesService>(EmployeesService);
  });

  it('returns cached employees on Redis hit without querying Prisma', async () => {
    const cached = [{ id: 'emp-1', firstName: 'Jane', lastName: 'Doe' }];
    redisService.getJson.mockResolvedValueOnce(cached);

    const result = await service.findAll('org-1');

    expect(result).toEqual(cached);
    expect(prisma.employee.findMany).not.toHaveBeenCalled();
  });

  it('queries Prisma and caches employees on Redis miss', async () => {
    const rows = [{ id: 'emp-1', firstName: 'Jane', lastName: 'Doe' }];
    prisma.employee.findMany.mockResolvedValueOnce(rows);

    const result = await service.findAll('org-1', { search: 'jane' });

    expect(result).toEqual(rows);
    expect(prisma.employee.findMany).toHaveBeenCalledTimes(1);
    expect(redisService.setJson).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundException when employee is not in organization', async () => {
    prisma.employee.findFirst.mockResolvedValueOnce(null);

    await expect(service.findOne('org-1', 'emp-missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates an employee, invalidates cache, and queues onboarding job', async () => {
    prisma.department.findFirst.mockResolvedValueOnce({ id: 'dept-1' });
    prisma.employee.create.mockResolvedValueOnce({
      id: 'emp-1',
      organizationId: 'org-1',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@acme.com',
      employeeCode: 'EMP-001',
    });

    const created = await service.create('org-1', {
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'Jane@Acme.com',
      employeeCode: 'EMP-001',
      departmentId: 'dept-1',
    });

    expect(created.id).toBe('emp-1');
    expect(redisService.delByPrefix).toHaveBeenCalledWith(
      'org:org-1:employees:',
    );
    expect(notificationsService.enqueueEmployeeWelcome).toHaveBeenCalledWith({
      organizationId: 'org-1',
      employeeId: 'emp-1',
      email: 'jane@acme.com',
      firstName: 'Jane',
      lastName: 'Doe',
    });
  });

  it('throws BadRequestException if departmentId does not belong to organization', async () => {
    prisma.department.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.create('org-1', {
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@acme.com',
        departmentId: 'dept-other',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ConflictException on duplicate employee email or code', async () => {
    prisma.employee.create.mockRejectedValueOnce({ code: 'P2002' });

    await expect(
      service.create('org-1', {
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@acme.com',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates an employee and invalidates cache', async () => {
    prisma.employee.findFirst.mockResolvedValueOnce({
      id: 'emp-1',
      organizationId: 'org-1',
    });
    prisma.employee.update.mockResolvedValueOnce({
      id: 'emp-1',
      firstName: 'Janet',
    });

    const updated = await service.update('org-1', 'emp-1', {
      firstName: 'Janet',
    });

    expect(updated.firstName).toBe('Janet');
    expect(redisService.delByPrefix).toHaveBeenCalledWith(
      'org:org-1:employees:',
    );
  });

  it('removes an employee and invalidates cache', async () => {
    prisma.employee.findFirst.mockResolvedValueOnce({
      id: 'emp-1',
      organizationId: 'org-1',
    });
    prisma.employee.delete.mockResolvedValueOnce({ id: 'emp-1' });

    const result = await service.remove('org-1', 'emp-1');

    expect(result).toEqual({
      message: 'Employee deleted successfully',
      id: 'emp-1',
    });
    expect(redisService.delByPrefix).toHaveBeenCalledWith(
      'org:org-1:employees:',
    );
  });

  it('does not select salary fields in the employee directory', async () => {
    prisma.employee.findMany.mockResolvedValueOnce([]);

    await service.findAll('org-1');

    const query = prisma.employee.findMany.mock.calls[0][0];

    expect(query.select).not.toHaveProperty('baseSalary');
    expect(query.select).not.toHaveProperty('currency');
  });

  it('does not select salary fields in employee details', async () => {
    prisma.employee.findFirst.mockResolvedValueOnce({
      id: 'emp-1',
      firstName: 'Jane',
    });

    await service.findOne('org-1', 'emp-1');

    const query = prisma.employee.findFirst.mock.calls[0][0];

    expect(query.select).not.toHaveProperty('baseSalary');
    expect(query.select).not.toHaveProperty('currency');
  });

  it('returns compensation through the dedicated compensation method', async () => {
    prisma.employee.findFirst.mockResolvedValueOnce({
      id: 'emp-1',
      baseSalary: '50000.00',
      currency: 'INR',
    });

    const result = await service.getCompensation('org-1', 'emp-1');

    expect(result.baseSalary).toBe('50000.00');

    const query = prisma.employee.findFirst.mock.calls[0][0];

    expect(query.where).toEqual({
      id: 'emp-1',
      organizationId: 'org-1',
    });
    expect(query.select.baseSalary).toBe(true);
  });

});
