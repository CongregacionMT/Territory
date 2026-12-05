import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@core/services/auth.service';

export type RequiredRole = 'admin' | 'driver';

/**
 * Keeps people without the needed role out of a section and sends them to the login.
 * This only orders the UI: the data itself is protected by the Firestore rules, not here.
 */
export const roleGuard =
  (role: RequiredRole): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const allowed = role === 'admin' ? auth.isAdmin() : auth.isDriver();
    return allowed || router.createUrlTree(['/auth']);
  };
