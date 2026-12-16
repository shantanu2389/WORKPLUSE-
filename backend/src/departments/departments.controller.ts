import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentOrg } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { OrganizationGuard } from '../common/guards/organization.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { OrganizationContext } from '../common/interfaces/authenticated-request.interface';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';

@UseGuards(JwtAuthGuard, OrganizationGuard, RolesGuard)
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Get()
  findAll(@CurrentOrg() org: OrganizationContext) {
    return this.departmentsService.findAll(org.organizationId);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.HR_MANAGER)
  @Post()
  create(
    @CurrentOrg() org: OrganizationContext,
    @Body() dto: CreateDepartmentDto,
  ) {
    return this.departmentsService.create(org.organizationId, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.HR_MANAGER)
  @Delete(':id')
  remove(
    @CurrentOrg() org: OrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.departmentsService.remove(org.organizationId, id);
  }
}
