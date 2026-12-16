import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import {
  AuthenticatedRequest,
  AuthenticatedUser,
  OrganizationContext,
} from '../interfaces/authenticated-request.interface';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user;
  },
);

export const CurrentOrg = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OrganizationContext => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.organization!;
  },
);
