import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OrganizationGuard } from './organization.guard';
import { RolesGuard } from './roles.guard';

describe('OrganizationGuard & RolesGuard', () => {
  let prisma: {
    membership: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
  };
  let orgGuard: OrganizationGuard;
  let rolesGuard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    prisma = {
      membership: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
    };
    orgGuard = new OrganizationGuard(prisma as never);
    reflector = new Reflector();
    rolesGuard = new RolesGuard(reflector);
  });

  function createHttpContext(request: Record<string, unknown>) {
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as never;
  }

  it('resolves organization context from x-organization-id header', async () => {
    const request: Record<string, unknown> = {
      user: { userId: 'user-1', email: 'a@b.com' },
      headers: { 'x-organization-id': 'org-2' },
    };

    prisma.membership.findUnique.mockResolvedValueOnce({
      organizationId: 'org-2',
      role: Role.ADMIN,
    });

    const allowed = await orgGuard.canActivate(createHttpContext(request));

    expect(allowed).toBe(true);
    expect(request.organization).toEqual({
      organizationId: 'org-2',
      role: Role.ADMIN,
    });
  });

  it('throws ForbiddenException when user has no membership in requested org', async () => {
    const request: Record<string, unknown> = {
      user: { userId: 'user-1', email: 'a@b.com' },
      headers: { 'x-organization-id': 'org-forbidden' },
    };

    prisma.membership.findUnique.mockResolvedValueOnce(null);

    await expect(
      orgGuard.canActivate(createHttpContext(request)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('enforces @Roles metadata in RolesGuard', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([
      Role.OWNER,
      Role.ADMIN,
    ]);

    expect(
      rolesGuard.canActivate(
        createHttpContext({
          user: { userId: 'u1' },
          organization: { organizationId: 'org-1', role: Role.OWNER },
        }),
      ),
    ).toBe(true);

    expect(() =>
      rolesGuard.canActivate(
        createHttpContext({
          user: { userId: 'u1' },
          organization: { organizationId: 'org-1', role: Role.EMPLOYEE },
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
