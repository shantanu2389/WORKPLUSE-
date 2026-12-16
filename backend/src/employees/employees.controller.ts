import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentOrg } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { OrganizationGuard } from '../common/guards/organization.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { OrganizationContext } from '../common/interfaces/authenticated-request.interface';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { QueryEmployeesDto } from './dto/query-employees.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeesService } from './employees.service';

@UseGuards(JwtAuthGuard, OrganizationGuard, RolesGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Get('health')
  health() {
    return this.employeesService.health();
  }

  @Get()
  findAll(
    @CurrentOrg() org: OrganizationContext,
    @Query() query: QueryEmployeesDto,
  ) {
    return this.employeesService.findAll(org.organizationId, query);
  }

  @Get(':id')
  findOne(
    @CurrentOrg() org: OrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.employeesService.findOne(org.organizationId, id);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.HR_MANAGER)
  @Post()
  create(
    @CurrentOrg() org: OrganizationContext,
    @Body() dto: CreateEmployeeDto,
  ) {
    return this.employeesService.create(org.organizationId, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.HR_MANAGER)
  @Patch(':id')
  update(
    @CurrentOrg() org: OrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEmployeeDto,
  ) {
    return this.employeesService.update(org.organizationId, id, dto);
  }

  @Roles(Role.OWNER, Role.ADMIN, Role.HR_MANAGER)
  @Delete(':id')
  remove(
    @CurrentOrg() org: OrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.employeesService.remove(org.organizationId, id);
  }
  @Roles(
  Role.OWNER,
  Role.ADMIN,
  Role.HR_MANAGER,
  Role.FINANCE_MANAGER,
)
@Get(':id/compensation')
getCompensation(
  @CurrentOrg() org: OrganizationContext,
  @Param('id', ParseUUIDPipe) id: string,
) {
  return this.employeesService.getCompensation(
    org.organizationId,
    id,
  );
}
}
