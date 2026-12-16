import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';

import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { QueryEmployeesDto } from './dto/query-employees.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';


const employeeDirectorySelect = {
  id: true,
  organizationId: true,
  departmentId: true,
  employeeCode: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  jobTitle: true,
  employmentType: true,
  status: true,
  hireDate: true,
  createdAt: true,
  updatedAt: true,
  department: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },
} satisfies Prisma.EmployeeSelect;


@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly notificationsService: NotificationsService,
  ) {}

  health() {
    return { module: 'employees', status: 'ready' };
  }

  private cachePrefix(organizationId: string) {
    return `org:${organizationId}:employees:`;
  }

  private async ensureDepartmentInOrg(
    organizationId: string,
    departmentId: string,
  ) {
    const department = await this.prisma.department.findFirst({
      where: { id: departmentId, organizationId },
    });

    if (!department) {
      throw new BadRequestException(
        'Department does not exist in this organization',
      );
    }
  }

  async findAll(organizationId: string, query: QueryEmployeesDto = {}) {
    const search = query.search?.trim() || '';
    const cacheKey = `${this.cachePrefix(organizationId)}list:${search}:${query.departmentId ?? ''}:${query.status ?? ''}`;

    const cached = await this.redisService.getJson<unknown[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const where: Prisma.EmployeeWhereInput = {
      organizationId,
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { employeeCode: { contains: search, mode: 'insensitive' } },
              { jobTitle: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const employees = await this.prisma.employee.findMany({
  where,
  select: employeeDirectorySelect,
  orderBy: [{ createdAt: 'desc' }],
});

    await this.redisService.setJson(cacheKey, employees, 60);
    return employees;
  }

  async findOne(organizationId: string, id: string) {
  const employee = await this.prisma.employee.findFirst({
    where: { id, organizationId },
    select: employeeDirectorySelect,
  });

  if (!employee) {
    throw new NotFoundException('Employee not found');
  }

  return employee;
}

  async create(organizationId: string, dto: CreateEmployeeDto) {
    if (dto.departmentId) {
      await this.ensureDepartmentInOrg(organizationId, dto.departmentId);
    }

    const email = dto.email.trim().toLowerCase();
    const employeeCode =
      dto.employeeCode?.trim() || `EMP-${randomUUID().slice(0, 6).toUpperCase()}`;

    try {
      const employee = await this.prisma.employee.create({
        data: {
          organizationId,
          departmentId: dto.departmentId || null,
          employeeCode,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          email,
          phone: dto.phone?.trim() || null,
          jobTitle: dto.jobTitle?.trim() || null,
          employmentType: dto.employmentType,
          status: dto.status,
          hireDate: dto.hireDate ? new Date(dto.hireDate) : undefined,
          baseSalary: dto.baseSalary ?? 0,
          currency: dto.currency?.trim().toUpperCase() || 'USD',
        },
        select: employeeDirectorySelect,
      });

      await this.redisService.delByPrefix(this.cachePrefix(organizationId));
      await this.notificationsService.enqueueEmployeeWelcome({
        organizationId,
        employeeId: employee.id,
        email: employee.email,
        firstName: employee.firstName,
        lastName: employee.lastName,
      });

      return employee;
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Employee with this email or employee code already exists in the organization',
        );
      }
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateEmployeeDto) {
    await this.findOne(organizationId, id);

    if (dto.departmentId) {
      await this.ensureDepartmentInOrg(organizationId, dto.departmentId);
    }

    try {
      const employee = await this.prisma.employee.update({
        where: { id },
        data: {
          ...(dto.firstName !== undefined
            ? { firstName: dto.firstName.trim() }
            : {}),
          ...(dto.lastName !== undefined
            ? { lastName: dto.lastName.trim() }
            : {}),
          ...(dto.email !== undefined
            ? { email: dto.email.trim().toLowerCase() }
            : {}),
          ...(dto.employeeCode !== undefined
            ? { employeeCode: dto.employeeCode.trim() }
            : {}),
          ...(dto.phone !== undefined
            ? { phone: dto.phone ? dto.phone.trim() : null }
            : {}),
          ...(dto.jobTitle !== undefined
            ? { jobTitle: dto.jobTitle ? dto.jobTitle.trim() : null }
            : {}),
          ...(dto.departmentId !== undefined
            ? { departmentId: dto.departmentId || null }
            : {}),
          ...(dto.employmentType !== undefined
            ? { employmentType: dto.employmentType }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.hireDate !== undefined
            ? { hireDate: new Date(dto.hireDate) }
            : {}),
          ...(dto.baseSalary !== undefined
            ? { baseSalary: dto.baseSalary }
            : {}),
          ...(dto.currency !== undefined
            ? { currency: dto.currency.trim().toUpperCase() }
            : {}),
        },
        select: employeeDirectorySelect,
      });

      await this.redisService.delByPrefix(this.cachePrefix(organizationId));
      return employee;
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Employee with this email or employee code already exists in the organization',
        );
      }
      throw error;
    }
  }
async getCompensation(organizationId: string, id: string) {
  const employee = await this.prisma.employee.findFirst({
    where: {
      id,
      organizationId,
    },
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      baseSalary: true,
      currency: true,
    },
  });

  if (!employee) {
    throw new NotFoundException('Employee not found');
  }

  return employee;
}
  async remove(organizationId: string, id: string) {
    await this.findOne(organizationId, id);

    await this.prisma.employee.delete({
      where: { id },
    });

    await this.redisService.delByPrefix(this.cachePrefix(organizationId));

    return {
      message: 'Employee deleted successfully',
      id,
    };
  }
}
