import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { initialState as frontendConfigState } from '../../../../store/frontend-config/frontend-config.state';
import { initialState as fulfillerOrdersState } from '../../../../store/fulfiller-orders/fulfiller-orders.state';
import { FulfillerReservationDialog } from './fulfiller-reservation-dialog';

describe('FulfillerReservationDialog', () => {
  let component: FulfillerReservationDialog;
  let fixture: ComponentFixture<FulfillerReservationDialog>;
  let store: MockStore;
  let originalScrollIntoView: PropertyDescriptor | undefined;
  let scrollIntoView: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    originalScrollIntoView = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'scrollIntoView',
    );
    scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    await TestBed.configureTestingModule({
      imports: [FulfillerReservationDialog],
      providers: [
        provideMockStore({
          initialState: {
            frontendConfig: {
              ...frontendConfigState,
              data: {
                ...frontendConfigState.data,
                publicConfigs: [
                  { variableName: 'fulfiller_handover_date', value: '17.–19. Dezember 2026' },
                  { variableName: 'fulfiller_handover_location', value: 'Saal A\nHauptstrasse 1' },
                ],
              },
            },
            fulfillerOrders: fulfillerOrdersState,
          },
        }),
        provideTranslateService(),
        provideRouter([]),
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            id: 'item-1',
            wishNumber: '12-1',
            title: 'Edited title',
            currentDescription: 'Bauklötze',
            giftLink: 'https://example.com/gift',
            personalMessage: 'Private team message',
            currentReason: 'Private legacy message',
            fulfillmentStatus: 'available',
            reservedAt: null,
            reservationExpiresAt: null,
          },
        },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FulfillerReservationDialog);
    component = fixture.componentInstance;
    store = TestBed.inject(MockStore);
    await fixture.whenStable();
  });

  afterEach(() => {
    if (originalScrollIntoView) {
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScrollIntoView);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the public wish details without private messages', () => {
    const details = fixture.nativeElement.querySelector('.reservation-dialog__details');
    expect(details.textContent).toContain('Edited title');
    expect(details.textContent).toContain('Bauklötze');
    expect(details.querySelector('a').getAttribute('href')).toBe('https://example.com/gift');
    expect(details.querySelector('a').textContent.trim()).toBe(
      'app.fulfiller.reservationDialog.giftLink',
    );
    expect(details.textContent).not.toContain('app.order.items.');
    expect(fixture.nativeElement.textContent).not.toContain('Private');
    expect(fixture.nativeElement.textContent).toContain('17.–19. Dezember 2026');
  });

  it('shows reservation errors inside the dialog', async () => {
    store.setState({
      frontendConfig: frontendConfigState,
      fulfillerOrders: {
        ...fulfillerOrdersState,
        reservationStatus: 'error',
        reservationErrorCode: 'RATE_LIMITED',
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    const alert = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert).toBeTruthy();
    expect(document.activeElement).toBe(alert);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('focuses and scrolls to the first invalid field without submitting', () => {
    const dispatch = vi.spyOn(store, 'dispatch');
    const input = fixture.nativeElement.querySelector('input[type="email"]');

    component.submit();

    expect(component.form.email().touched()).toBe(true);
    expect(component.form.privacyAccepted().touched()).toBe(true);
    expect(document.activeElement).toBe(input);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('focuses the privacy checkbox when only consent is invalid', async () => {
    component.model.set({ email: 'person@example.com', privacyAccepted: false });
    await fixture.whenStable();

    component.submit();

    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('input[type="checkbox"]'),
    );
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
  });

  it('does not scroll when the dialog is opened without errors', () => {
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('preserves address line breaks in the handover details', () => {
    const address = fixture.nativeElement.querySelector(
      '[aria-labelledby="handover-heading"] dd.gl-text--multiline',
    );
    expect(address.textContent).toBe('Saal A\nHauptstrasse 1');
  });
});
