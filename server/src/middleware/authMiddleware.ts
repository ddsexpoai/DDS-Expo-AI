import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/tokenUtils';
import { db } from '../models/db';
import { config } from '../config';
import { AdminPermission, UserDocument, UserRole } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: UserDocument;
  userId?: string;
}

export function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (req.cookies && (req.cookies[config.accessCookieName] || req.cookies.ddsexpo_access_token)) {
    token = req.cookies[config.accessCookieName] || req.cookies.ddsexpo_access_token;
  }

  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Authentication required. No session token provided.',
      code: 'UNAUTHENTICATED',
    });
    return;
  }

  const payload = verifyAccessToken(token);
  if (!payload) {
    res.status(401).json({
      success: false,
      message: 'Your session has expired. Please log in again.',
      code: 'TOKEN_EXPIRED',
    });
    return;
  }

  const user = db.findUserById(payload.userId);
  if (!user) {
    res.status(401).json({
      success: false,
      message: 'User account not found.',
      code: 'USER_NOT_FOUND',
    });
    return;
  }

  if (user.isSuspended) {
    res.status(403).json({
      success: false,
      message: 'Your account has been temporarily suspended.',
      code: 'ACCOUNT_SUSPENDED',
    });
    return;
  }

  if (!user.isActive) {
    res.status(403).json({
      success: false,
      message: 'Your account has been deactivated.',
      code: 'ACCOUNT_INACTIVE',
    });
    return;
  }

  if (user.mustChangePassword) {
    const path = (req.originalUrl || req.url || '').split('?')[0];
    const allowed = ['/api/auth/me', '/api/auth/change-password', '/api/auth/logout'];
    if (!allowed.includes(path)) {
      res.status(403).json({
        success: false,
        message: 'You must change your temporary password before continuing.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
      return;
    }
  }

  req.user = user;
  req.userId = user.id;
  next();
}

export function optionalAuthenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (req.cookies && (req.cookies[config.accessCookieName] || req.cookies.ddsexpo_access_token)) {
    token = req.cookies[config.accessCookieName] || req.cookies.ddsexpo_access_token;
  }

  if (token) {
    const payload = verifyAccessToken(token);
    if (payload) {
      const user = db.findUserById(payload.userId);
      if (user && user.isActive && !user.isSuspended) {
        req.user = user;
        req.userId = user.id;
      }
    }
  }

  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
        code: 'UNAUTHENTICATED',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "You don't have permission to access this resource.",
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }

    next();
  };
}

export function hasAdminPermission(user: UserDocument, required: AdminPermission): boolean {
  if (user.role !== 'ADMIN') return false;
  const perms = user.adminPermissions;
  // Legacy super-admin accounts without explicit restricted permissions list default to ALL
  if (!perms || perms.length === 0) return true;
  if (perms.includes('ALL')) return true;
  return perms.includes(required);
}

export function requirePermission(...required: AdminPermission[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
        code: 'UNAUTHENTICATED',
      });
      return;
    }

    if (req.user.role !== 'ADMIN') {
      res.status(403).json({
        success: false,
        message: 'Administrative privileges required.',
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }

    const ok = required.some((perm) => hasAdminPermission(req.user!, perm));
    if (!ok) {
      db.createAuditLog({
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'RBAC_PERMISSION_DENIED',
        details: { required, userPermissions: req.user.adminPermissions || [] },
        ipAddress: req.ip,
      });
      res.status(403).json({
        success: false,
        message: `Missing required permission: ${required.join(' or ')}.`,
        code: 'FORBIDDEN_PERMISSION',
      });
      return;
    }

    next();
  };
}
