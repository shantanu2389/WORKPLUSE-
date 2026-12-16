import { Module } from '@nestjs/common';

import { OrganizationGuard } from '../common/guards/organization.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';

@Module({
  controllers: [DepartmentsController],
  providers: [DepartmentsService, OrganizationGuard, RolesGuard],
  exports: [DepartmentsService],
})
export class DepartmentsModule {}
