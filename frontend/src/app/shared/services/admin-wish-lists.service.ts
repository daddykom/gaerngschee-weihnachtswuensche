import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type AdminWishList = 'reserved' | 'open';

@Injectable({ providedIn: 'root' })
export class AdminWishListsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/lists`;

  download(list: AdminWishList): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${list}`, {
      responseType: 'blob',
      withCredentials: true,
    });
  }
}
