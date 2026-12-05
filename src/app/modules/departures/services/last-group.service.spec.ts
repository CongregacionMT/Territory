import { TestBed } from '@angular/core/testing';
import { LastGroupService } from './last-group.service';

describe('LastGroupService', () => {
  let service: LastGroupService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(LastGroupService);
  });

  it('returns null when nothing was saved', () => {
    expect(service.get()).toBeNull();
  });

  it('remembers a group, including 0 for general departures', () => {
    service.set('2');
    expect(service.get()).toBe('2');

    service.set('0');
    expect(service.get()).toBe('0');
  });

  it('ignores values that are not a group number', () => {
    service.set('2');
    service.set('<script>');

    expect(service.get()).toBe('2');
  });

  it('discards a corrupted stored value', () => {
    localStorage.setItem('salidasGroup', 'abc');

    expect(service.get()).toBeNull();
  });

  it('forgets the group on clear', () => {
    service.set('3');
    service.clear();

    expect(service.get()).toBeNull();
  });

  it('keeps working when storage throws', () => {
    const getItem = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(service.get()).toBeNull();
    getItem.mockRestore();
  });
});
