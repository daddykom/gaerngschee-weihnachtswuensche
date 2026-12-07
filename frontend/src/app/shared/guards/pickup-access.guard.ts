import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { authFeature } from '../../store/auth/auth.feature';

export const pickupAccessGuard: CanActivateFn = (_, state) => {
  const group = inject(Store).selectSignal(authFeature.selectData)().group;
  const router = inject(Router);

  if (group === 'user' || group === 'admin') {
    return true;
  }

  return group === null
    ? router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })
    : router.parseUrl('/not-found');
};
