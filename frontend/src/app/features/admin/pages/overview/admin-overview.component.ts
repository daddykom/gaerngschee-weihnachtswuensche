import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
} from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { TranslatePipe } from '@ngx-translate/core';
import { ORDER_STATUS_WORKFLOW } from '../../../../shared/models/order.model';
import { AdminOrdersActions } from '../../../../store/admin-orders/admin-orders.actions';
import {
  adminOrdersFeature,
  selectAdminFilteredOrders,
} from '../../../../store/admin-orders/admin-orders.feature';

@Component({
  selector: 'app-admin-overview',
  imports: [
    TranslatePipe,
    RouterLink,
    MatButtonModule,
    MatChipsModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    FormField,
  ],
  templateUrl: './admin-overview.component.html',
  styleUrl: './admin-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOverviewComponent {
  private readonly store = inject(Store);
  readonly orders = this.store.selectSignal(selectAdminFilteredOrders);
  readonly itemCount = computed(() =>
    this.orders().reduce((total, order) => total + order.items.length, 0),
  );
  readonly formState = this.store.selectSignal(adminOrdersFeature.selectForm);
  readonly searchFormValue = computed(() => this.formState().search);
  readonly searchModel = linkedSignal(() => this.searchFormValue());
  readonly searchForm = form(this.searchModel);
  readonly loadStatus = this.store.selectSignal(adminOrdersFeature.selectLoadStatus);
  readonly selectedStatuses = computed(() => this.formState().filters.statuses);
  readonly selectedCategories = computed(() => this.formState().filters.categories);
  readonly statusOptions = ORDER_STATUS_WORKFLOW;
  readonly categoryOptions = ['gift', 'voucher'];

  constructor() {
    effect(() => {
      const { email, orderNumber, onlyWithoutFulfiller } = this.searchModel();
      const previous = this.searchFormValue();
      if (
        email !== previous.email ||
        orderNumber !== previous.orderNumber ||
        onlyWithoutFulfiller !== previous.onlyWithoutFulfiller
      ) {
        this.store.dispatch(
          AdminOrdersActions.formChanged({
            changes: {
              search: {
                ...previous,
                ...(email !== previous.email ? { email } : {}),
                ...(orderNumber !== previous.orderNumber ? { orderNumber } : {}),
                ...(onlyWithoutFulfiller !== previous.onlyWithoutFulfiller
                  ? { onlyWithoutFulfiller }
                  : {}),
              },
            },
          }),
        );
      }
    });
  }

  statusChanged(statuses: string[]): void {
    this.store.dispatch(
      AdminOrdersActions.formChanged({
        changes: { filters: { statuses, categories: this.selectedCategories() } },
      }),
    );
  }

  categoryChanged(categories: string[]): void {
    this.store.dispatch(
      AdminOrdersActions.formChanged({
        changes: { filters: { statuses: this.selectedStatuses(), categories } },
      }),
    );
  }

  removeStatus(status: string): void {
    this.statusChanged(this.selectedStatuses().filter((value) => value !== status));
  }

  removeCategory(category: string): void {
    this.categoryChanged(this.selectedCategories().filter((value) => value !== category));
  }
}
