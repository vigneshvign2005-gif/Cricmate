import { RoleName } from '../types/api';

export function formatRoleLabel(role: string): string {
  return role.replace('ROLE_', '').replace(/_/g, ' ');
}

export function formatFormatLabel(format: string): string {
  return format.replace(/_/g, ' ');
}

export function formatNrr(nrr: number): string {
  const sign = nrr > 0 ? '+' : '';
  return `${sign}${nrr.toFixed(3)}`;
}

export function hasAnyRole(userRoles: RoleName[] | undefined, allowed: RoleName[]): boolean {
  if (!userRoles || userRoles.length === 0) return false;
  return allowed.some((r) => userRoles.includes(r));
}

export function extractApiError(err: unknown, fallback = 'Something went wrong'): string {
  if (typeof err === 'object' && err !== null) {
    const anyErr = err as {
      code?: string;
      response?: { status?: number; data?: { message?: string } };
      request?: unknown;
      message?: string;
    };
    if (anyErr.response?.data?.message) return anyErr.response.data.message;
    if (anyErr.code === 'ECONNABORTED') {
      return 'Request timed out. Check that the CricMate backend server is running and responsive.';
    }
    if (!anyErr.response && (anyErr.message === 'Network Error' || anyErr.code === 'ERR_NETWORK')) {
      return 'Cannot reach the CricMate backend server. Verify the server is running, MySQL is connected, and the API URL/CORS origin is correct.';
    }
    if (anyErr.message) return anyErr.message;
  }
  return fallback;
}
