import { Module } from '@nestjs/common';

import { OrganizationGuard } from '../common/guards/organization.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';

@Module({
  controllers: [EmployeesController],
  providers: [EmployeesService, OrganizationGuard, RolesGuard],
  exports: [EmployeesService],
})
export class EmployeesModule {}
