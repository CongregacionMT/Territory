import { TestBed } from '@angular/core/testing';
import { PendingReceiptsService } from './pending-receipts.service';
import { TerritoryDataService } from './territory-data.service';

describe('PendingReceiptsService', () => {
  const tryMark = vi.fn<(weekId: string, departureId: string) => Promise<boolean>>();
  let online: ReturnType<typeof vi.spyOn>;

  const create = (): PendingReceiptsService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: TerritoryDataService, useValue: { tryMarkDepartureAsReceived: tryMark } },
      ],
    });
    return TestBed.inject(PendingReceiptsService);
  };

  beforeEach(() => {
    localStorage.clear();
    tryMark.mockReset();
    online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  });

  afterEach(() => online.mockRestore());

  it('keeps each receipt once and remembers them after the app closes', () => {
    create().add({ weekId: 'w', departureId: 'a' });
    const service = create();
    service.add({ weekId: 'w', departureId: 'a' });

    expect(service.pending()).toEqual([{ weekId: 'w', departureId: 'a' }]);
  });

  it('marks them when there is internet and forgets the ones that worked', async () => {
    tryMark.mockImplementation((_w, id) => Promise.resolve(id === 'a'));
    const service = create();
    service.add({ weekId: 'w', departureId: 'a' });
    service.add({ weekId: 'w', departureId: 'b' });

    await service.flush();

    expect(tryMark).toHaveBeenCalledTimes(2);
    expect(service.pending()).toEqual([{ weekId: 'w', departureId: 'b' }]);
  });

  it('does nothing while offline', async () => {
    online.mockReturnValue(false);
    const service = create();
    service.add({ weekId: 'w', departureId: 'a' });

    await service.flush();

    expect(tryMark).not.toHaveBeenCalled();
    expect(service.pending()).toHaveLength(1);
  });

  it('retries when the device comes back online', async () => {
    tryMark.mockResolvedValue(true);
    const service = create();
    service.add({ weekId: 'w', departureId: 'a' });

    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(service.pending()).toHaveLength(0));
  });
});
