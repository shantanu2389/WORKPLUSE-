import { Role } from '@prisma/client';
import { Request } from 'express';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  organizationId?: string;
  role?: Role;
}

export interface OrganizationContext {
  organizationId: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
  organization?: OrganizationContext;
}
