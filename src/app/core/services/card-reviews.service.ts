import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { Card } from '@core/models/Card';
import { AuthService } from './auth.service';
import { TerritoryDataService } from './territory-data.service';

/**
 * Cards sent by drivers that an admin has not reviewed yet, so the menu can point them out.
 * Only listens for admins.
 */
@Injectable({ providedIn: 'root' })
export class CardReviewsService {
  private readonly auth = inject(AuthService);
  private readonly data = inject(TerritoryDataService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cards = signal<Card[]>([]);
  private connected = false;

  readonly pendingCount = computed(
    () => this.cards().filter((card) => !card.revisionComplete).length,
  );

  constructor() {
    effect(() => {
      if (this.auth.isAdmin()) untracked(() => this.connect());
    });
  }

  private connect(): void {
    if (this.connected) return;
    this.connected = true;
    this.data
      .getRevisionCardTerritorie()
      .pipe(
        catchError(() => of([] as Card[])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((cards) => this.cards.set(cards));
  }
}
