import { User } from '../types/api';

/**
 * Which shell a session lands in. Pure + unit-tested.
 * Two PUBLIC roles (worker/employer); admin is an internal protected shell
 * that only a server-assigned role=admin account can reach — it is never
 * offered at signup (RoleSelection only lists worker/employer).
 */
export type Shell = 'bootstrapping' | 'auth' | 'worker' | 'employer' | 'admin' | 'suspended';

export const resolveShell = (input: {
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  user: User | null;
}): Shell => {
  if (input.isBootstrapping) {
    return 'bootstrapping';
  }
  if (!input.isAuthenticated || !input.user) {
    return 'auth';
  }
  if (input.user.is_suspended) {
    return 'suspended';
  }
  switch (input.user.role) {
    case 'worker':
      return 'worker';
    case 'employer':
      return 'employer';
    case 'admin':
      return 'admin';
    default:
      return 'auth';
  }
};
