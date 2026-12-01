import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EmailTestForm, EmailTestTemplate } from '../../store/email-test/email-test.state';

@Injectable({ providedIn: 'root' })
export class EmailTestService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/admin/email-test`;

  listTemplates(): Observable<{ templates: EmailTestTemplate[] }> {
    return this.http.get<{ templates: EmailTestTemplate[] }>(this.url, {
      withCredentials: true,
    });
  }

  send(form: EmailTestForm): Observable<{ emailSentTo: string }> {
    return this.http.post<{ emailSentTo: string }>(this.url, form, {
      withCredentials: true,
    });
  }
}
