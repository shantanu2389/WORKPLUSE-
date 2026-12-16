import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto } from './dto/create-department.dto';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(organizationId: string) {
    return this.prisma.department.findMany({
      where: { organizationId },
      include: {
        _count: {
          select: { employees: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async create(organizationId: string, dto: CreateDepartmentDto) {
    try {
      return await this.prisma.department.create({
        data: {
          organizationId,
          name: dto.name.trim(),
          code: dto.code?.trim().toUpperCase() || null,
          description: dto.description?.trim() || null,
        },
        include: {
          _count: {
            select: { employees: true },
          },
        },
      });
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Department with this name or code already exists',
        );
      }
      throw error;
    }
  }

  async remove(organizationId: string, id: string) {
    const department = await this.prisma.department.findFirst({
      where: { id, organizationId },
    });

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    await this.prisma.department.delete({ where: { id } });
    return { message: 'Department deleted successfully', id };
  }
}
