import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Extracts the tenant (company) ID from the authenticated user
 * Platform admins can have null companyId (access all tenants)
 */
export const Tenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string | null => {
    const request = ctx.switchToHttp().getRequest();
    return request.user?.companyId || null;
  },
);
