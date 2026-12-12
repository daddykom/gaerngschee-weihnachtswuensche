import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthActions } from '../../../../store/auth/auth.actions';
import { initialState as authInitialState } from '../../../../store/auth/auth.state';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent, RouterTestingModule],
      providers: [
        provideTranslateService(),
        provideMockStore({
          initialState: {
            auth: {
              data: {
                userId: null,
                group: null,
                requiredPasswordReset: false,
                emailCheckEmail: null,
                emailCheckYear: null,
                firstAccess: false,
                fairgateUserExists: null,
                fairgateStatus: null,
                childrenCount: null,
                adultsCount: null,
                salutation: null,
                sessionExpiresAt: null,
                sessionSecondsRemaining: null,
                email: null,
              },
            },
            frontendConfig: {
              data: {
                configs: [],
                publicConfigs: [
                  { variableName: 'campaign_year', value: '2026' },
                  { variableName: 'campaign_start_date', value: '2000-01-01' },
                  { variableName: 'campaign_end_date', value: '2999-01-01' },
                  { variableName: 'fulfiller_start_date', value: '2000-01-01' },
                  { variableName: 'fulfiller_end_date', value: '2999-01-01' },
                  { variableName: 'fulfiller_availability_status', value: 'open' },
                ],
              },
            },
          },
        }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
  });

  it('reads the campaign year from public configuration', () => {
    const component = fixture.componentInstance;

    expect(component.campaignYear()).toBe('2026');
  });

  it('opens fulfiller access within the configured date range', () => {
    expect(fixture.componentInstance.fulfillerStatus()).toBe('open');
  });

  it('shows the ended status when the backend reports an exhausted capacity', () => {
    const store = TestBed.inject(MockStore);
    store.setState({
      auth: { data: { ...authInitialState.data, group: null } },
      frontendConfig: {
        data: {
          configs: [],
          publicConfigs: [
            { variableName: 'campaign_year', value: '2026' },
            { variableName: 'campaign_start_date', value: '2000-01-01' },
            { variableName: 'campaign_end_date', value: '2999-01-01' },
            { variableName: 'fulfiller_start_date', value: '2000-01-01' },
            { variableName: 'fulfiller_end_date', value: '2999-01-01' },
            { variableName: 'fulfiller_availability_status', value: 'ended' },
            { variableName: 'donation_url', value: 'https://example.com/donate' },
          ],
        },
      },
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.fulfillerStatus()).toBe('ended');
    expect(fixture.componentInstance.donationUrl()).toBe('https://example.com/donate');
  });

  it('does not start the campaign before the configured start date', () => {
    const store = TestBed.inject(MockStore);
    store.setState({
      auth: { data: { ...authInitialState.data, group: null } },
      frontendConfig: {
        data: {
          configs: [],
          publicConfigs: [
            { variableName: 'campaign_year', value: '2026' },
            { variableName: 'campaign_start_date', value: '2999-01-01' },
            { variableName: 'campaign_end_date', value: '2999-12-31' },
          ],
        },
      },
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.campaignStatus()).toBe('not_started');
  });

  it('prefers the backend campaign availability status over the date range', () => {
    const store = TestBed.inject(MockStore);
    store.setState({
      auth: { data: { ...authInitialState.data, group: null } },
      frontendConfig: {
        data: {
          configs: [],
          publicConfigs: [
            { variableName: 'campaign_year', value: '2026' },
            { variableName: 'campaign_start_date', value: '2000-01-01' },
            { variableName: 'campaign_end_date', value: '2999-01-01' },
            { variableName: 'campaign_availability_status', value: 'capacity_reached' },
          ],
        },
      },
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.campaignStatus()).toBe('capacity_reached');
  });

  it('hides the submission link when the campaign capacity is reached', () => {
    const store = TestBed.inject(MockStore);
    store.setState({
      auth: { data: { ...authInitialState.data, group: null } },
      frontendConfig: {
        data: {
          configs: [],
          publicConfigs: [
            { variableName: 'campaign_year', value: '2026' },
            { variableName: 'campaign_start_date', value: '2000-01-01' },
            { variableName: 'campaign_end_date', value: '2999-01-01' },
            { variableName: 'campaign_availability_status', value: 'capacity_reached' },
          ],
        },
      },
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('a[routerlink="/start"]')).toBeNull();
    expect(compiled.textContent).toContain('app.home.submit.capacityReached');
  });

  it('dispatches logout for an authenticated user', () => {
    const store = TestBed.inject(MockStore);
    store.setState({
      auth: { data: { ...authInitialState.data, group: 'admin' } },
      frontendConfig: {
        data: {
          configs: [],
          publicConfigs: [
            { variableName: 'campaign_year', value: '2026' },
            { variableName: 'campaign_start_date', value: '2000-01-01' },
            { variableName: 'campaign_end_date', value: '2999-01-01' },
          ],
        },
      },
    });
    const dispatch = vi.spyOn(store, 'dispatch');
    fixture.detectChanges();

    fixture.componentInstance.logout();

    expect(dispatch).toHaveBeenCalledWith(AuthActions.logoutRequested());
  });
});
