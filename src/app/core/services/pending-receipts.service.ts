import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { TerritoryDataService } from './territory-data.service';

export interface PendingReceipt {
  weekId: string;
  departureId: string;
}

const STORAGE_KEY = 'pending-departure-receipts';

/**
 * Departures whose card was sent without internet still have to be marked as "received".
 * That mark is a server transaction (it must not overwrite an admin's changes), so it waits
 * here and is applied as soon as the device is online again.
 */
@Injectable({ providedIn: 'root' })
export class PendingReceiptsService {
  private readonly data = inject(TerritoryDataService);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly _pending = signal<PendingReceipt[]>(read());
  private flushing = false;

  readonly pending = this._pending.asReadonly();

  constructor() {
    this.window?.addEventListener('online', () => void this.flush());
  }

  add(receipt: PendingReceipt): void {
    const exists = this._pending().some(
      (r) => r.weekId === receipt.weekId && r.departureId === receipt.departureId,
    );
    if (!exists) this.save([...this._pending(), receipt]);
  }

  /** Applies every pending mark it can; the ones that still fail stay for next time. */
  async flush(): Promise<void> {
    if (this.flushing || this._pending().length === 0 || !navigator.onLine) return;
    this.flushing = true;
    try {
      const stillPending: PendingReceipt[] = [];
      for (const receipt of this._pending()) {
        const done = await this.data.tryMarkDepartureAsReceived(
          receipt.weekId,
          receipt.departureId,
        );
        if (!done) stillPending.push(receipt);
      }
      this.save(stillPending);
    } finally {
      this.flushing = false;
    }
  }

  private save(receipts: PendingReceipt[]): void {
    this._pending.set(receipts);
    try {
      if (receipts.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(receipts));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage blocked: the receipts still flush during this visit.
    }
  }
}

function read(): PendingReceipt[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? (JSON.parse(stored) as PendingReceipt[]) : [];
  } catch {
    return [];
  }
}
