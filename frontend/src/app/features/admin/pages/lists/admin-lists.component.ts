import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '@ngrx/store';
import { TranslatePipe } from '@ngx-translate/core';
import {
  AdminWishList,
  AdminWishListsService,
} from '../../../../shared/services/admin-wish-lists.service';
import { NotificationActions } from '../../../../store/notification/notification.actions';

@Component({
  selector: 'app-admin-lists',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  templateUrl: './admin-lists.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminListsComponent {
  private readonly lists = inject(AdminWishListsService);
  private readonly store = inject(Store);
  readonly loading = signal<AdminWishList | null>(null);

  download(list: AdminWishList): void {
    if (this.loading()) return;
    this.loading.set(list);
    this.lists.download(list).subscribe({
      next: (content) => this.save(content, list),
      error: () => {
        this.loading.set(null);
        this.store.dispatch(
          NotificationActions.show({
            variant: 'error',
            titleKey: 'app.admin.lists.errorTitle',
            messageKey: 'app.admin.lists.loadError',
          }),
        );
      },
      complete: () => this.loading.set(null),
    });
  }

  private save(content: Blob, list: AdminWishList): void {
    const url = URL.createObjectURL(content);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      list === 'reserved' ? 'nicht-gelieferte-reservierte-wuensche.xlsx' : 'offene-wuensche.xlsx';
    link.click();
    URL.revokeObjectURL(url);
  }
}
