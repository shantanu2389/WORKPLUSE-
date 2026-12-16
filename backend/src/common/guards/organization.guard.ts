import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user?.userId) {
      throw new ForbiddenException('Authentication required');
    }

    const headerOrgId = request.headers['x-organization-id'];
    const requestedOrgId = Array.isArray(headerOrgId)
      ? headerOrgId[0]?.trim()
      : headerOrgId?.trim();
    const targetOrgId = requestedOrgId || user.organizationId;

    const membership = targetOrgId
      ? await this.prisma.membership.findUnique({
          where: {
            userId_organizationId: {
              userId: user.userId,
              organizationId: targetOrgId,
            },
          },
        })
      : await this.prisma.membership.findFirst({
          where: { userId: user.userId },
          orderBy: { createdAt: 'asc' },
        });

    if (!membership) {
      throw new ForbiddenException(
        'You do not have access to this organization',
      );
    }

    request.organization = {
      organizationId: membership.organizationId,
      role: membership.role,
    };
    request.user.organizationId = membership.organizationId;
    request.user.role = membership.role;

    return true;
  }
}
