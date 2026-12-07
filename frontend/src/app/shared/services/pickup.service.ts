import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PickupLookupResult } from '../models/pickup.model';

@Injectable({ providedIn: 'root' })
export class PickupService {
  private readonly http = inject(HttpClient);

  lookupByOrderNumber(orderNumber: string): Observable<PickupLookupResult> {
    return this.http.get<PickupLookupResult>(
      `${environment.apiUrl}/user/pickups/${encodeURIComponent(orderNumber)}`,
      { withCredentials: true },
    );
  }

  lookupByToken(token: string): Observable<PickupLookupResult> {
    return this.http.get<PickupLookupResult>(
      `${environment.apiUrl}/user/pickups/token/${encodeURIComponent(token)}`,
      { withCredentials: true },
    );
  }
}
