import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { Card } from '@core/models/Card';
import { AuthService } from './auth.service';
import { CardReviewsService } from './card-reviews.service';
import { TerritoryDataService } from './territory-data.service';

describe('CardReviewsService', () => {
  const isAdmin = signal(false);
  const cards = new Subject<Card[]>();
  const getRevisionCardTerritorie = vi.fn(() => cards);

  beforeEach(() => {
    isAdmin.set(false);
    getRevisionCardTerritorie.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAdmin } },
        { provide: TerritoryDataService, useValue: { getRevisionCardTerritorie } },
      ],
    });
  });

  it('counts only the cards not reviewed yet', () => {
    isAdmin.set(true);
    const service = TestBed.inject(CardReviewsService);
    TestBed.tick();

    cards.next([{ revisionComplete: false }, { revisionComplete: true }, {}] as Card[]);

    expect(service.pendingCount()).toBe(2);
  });

  it('does not read anything for someone who is not an admin', () => {
    const service = TestBed.inject(CardReviewsService);
    TestBed.tick();

    expect(getRevisionCardTerritorie).not.toHaveBeenCalled();
    expect(service.pendingCount()).toBe(0);
  });
});
