import { Routes } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { pickupEffects } from '../../store/pickup/pickup.effects';
import { pickupFeature } from '../../store/pickup/pickup.feature';

export const pickupRoutes: Routes = [
  {
    path: '',
    providers: [provideState(pickupFeature), provideEffects(pickupEffects)],
    data: { pageTitle: 'app.pickup.title' },
    loadComponent: () =>
      import('./pages/pickup/pickup-container').then((m) => m.PickupContainerComponent),
  },
];
