import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FulfillerOrdersService } from './fulfiller-orders.service';

describe('FulfillerOrdersService', () => {
  it('sends the person type together with the public list filters', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting()],
    });

    TestBed.inject(FulfillerOrdersService).list('coat', 'gift', 'child').subscribe();

    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne(
      (candidate) => candidate.url === 'http://localhost:8083/public/fulfiller/orders',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('q')).toBe('coat');
    expect(request.request.params.get('category')).toBe('gift');
    expect(request.request.params.get('personType')).toBe('child');
    request.flush({ orders: [] });
    http.verify();
  });
});
