import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Role } from '../enums/role.enum';

/**
 * Ensures that users can only access resources from their own company
 * Platform admins bypass this check (they can access all companies)
 */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Platform admins can access all tenants
    if (user.role === Role.PLATFORM_ADMIN) {
      return true;
    }

    // All other users must have a company ID
    if (!user.companyId) {
      throw new ForbiddenException('User does not belong to any company');
    }

    // Check if the requested resource belongs to the user's company
    const requestedCompanyId = request.params.companyId || request.query.companyId;

    if (requestedCompanyId && requestedCompanyId !== user.companyId) {
      throw new ForbiddenException('Access denied to resources from other companies');
    }

    return true;
  }
}
