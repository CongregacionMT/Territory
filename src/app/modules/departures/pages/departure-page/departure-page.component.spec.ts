import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { Group } from '@core/models/Group';
import { describe, beforeEach, it, expect } from 'vitest';
import { DeparturesStoreService } from '@core/services/departures-store.service';
import { getWeekId } from '@shared/utils/date-utils';
import { LastGroupService } from '../../services/last-group.service';
import { DeparturePageComponent } from './departure-page.component';

describe('DeparturePageComponent', () => {
  let component: DeparturePageComponent;
  let fixture: ComponentFixture<DeparturePageComponent>;

  const groups = signal<Group[] | undefined>([
    { id: 'Grupo 2', publishers: [] },
    { id: 'Grupo 1', publishers: [] },
  ]);
  let params: BehaviorSubject<ParamMap>;

  const create = (groupNumber?: string): HTMLElement => {
    const initial = groupNumber ? { number: groupNumber } : {};
    params = new BehaviorSubject(convertToParamMap(initial));
    TestBed.configureTestingModule({
      imports: [DeparturePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: DeparturesStoreService,
          useValue: {
            connect: () => undefined,
            groups,
            weeklyHistory: signal([]),
            weekDepartures: () => () => [],
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: initial, url: [] }, paramMap: params },
        },
      ],
    });
    fixture = TestBed.createComponent(DeparturePageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    localStorage.clear();
    groups.set([
      { id: 'Grupo 2', publishers: [] },
      { id: 'Grupo 1', publishers: [] },
    ]);
  });

  it('should create', () => {
    create();
    expect(component).toBeTruthy();
  });

  describe('group', () => {
    const groupLinks = (el: HTMLElement): HTMLAnchorElement[] =>
      Array.from(el.querySelectorAll('nav[aria-label="Grupos"] a'));

    it('shows every group in order, with the one on screen filled and marked as current', () => {
      const el = create('2');
      const links = groupLinks(el);

      expect(links.map((a) => (a.textContent ?? '').trim())).toEqual(['Grupo 1', 'Grupo 2']);
      expect(links[1].getAttribute('aria-current')).toBe('page');
      expect(links[1].className).toContain('bg-primary');
      expect(links[0].getAttribute('aria-current')).toBeNull();
      expect(links[0].getAttribute('href')).toBe('/salidas/grupo/1');
    });

    it('stays at the top while scrolling', () => {
      const nav = create('1').querySelector('nav[aria-label="Grupos"]') as HTMLElement;

      expect(nav.className).toContain('sticky');
    });

    it('switches group in place, keeping the week that was being looked at', () => {
      const el = create('1');
      component.navigateWeek(1);
      const week = component.selectedWeekId();

      params.next(convertToParamMap({ number: '2' }));
      fixture.detectChanges();

      expect(component.currentGroup()).toBe(2);
      expect(component.selectedWeekId()).toBe(week);
      expect(groupLinks(el)[1].getAttribute('aria-current')).toBe('page');
      expect(TestBed.inject(LastGroupService).get()).toBe('2');
    });

    it('shows no group buttons when the congregation has a single group', () => {
      groups.set([{ id: 'Grupo 1', publishers: [] }]);

      expect(groupLinks(create('0'))).toHaveLength(0);
    });

    it('remembers the group so Salidas opens straight on it next time', () => {
      create('3');
      fixture.detectChanges();

      expect(TestBed.inject(LastGroupService).get()).toBe('3');
    });

    it('does not remember anything when the route has no group', () => {
      create();

      expect(TestBed.inject(LastGroupService).get()).toBeNull();
    });

    it('offers printing from the page, through the print dialog of the group list', () => {
      const print = Array.from(create('1').querySelectorAll('a')).find((a) =>
        a.textContent?.includes('Imprimir salidas'),
      );

      expect(print?.getAttribute('href')).toBe('/salidas?imprimir=1');
    });
  });

  describe('Editar salidas', () => {
    const editLink = (el: HTMLElement): HTMLAnchorElement | null =>
      el.querySelector('a[href^="/salidas/editar"]');

    it('is offered to admins at the top of the page', () => {
      localStorage.setItem('tokenAdmin', 'x');
      const el = create('1');

      expect(editLink(el)?.textContent).toContain('Editar salidas');
    });

    it('opens the week being looked at', () => {
      localStorage.setItem('tokenAdmin', 'x');
      const el = create('1');
      component.navigateWeek(1);
      fixture.detectChanges();

      expect(editLink(el)?.getAttribute('href')).toBe(
        `/salidas/editar?semana=${component.selectedWeekId()}`,
      );
    });

    it('is not shown to everybody else', () => {
      expect(editLink(create('1'))).toBeNull();
    });
  });

  describe('week selector', () => {
    it('starts on the current week and moves one week at a time', () => {
      create('1');
      const current = getWeekId(new Date());
      expect(component.selectedWeekId()).toBe(current);

      component.navigateWeek(1);
      const next = component.selectedWeekId();
      expect(next > current).toBe(true);

      component.navigateWeek(-2);
      expect(component.selectedWeekId() < current).toBe(true);
    });

    it('opens the history from the date and goes back to the current week from there', () => {
      const el = create('1');
      component.navigateWeek(1);
      fixture.detectChanges();

      const dateButton = el.querySelector('button[aria-haspopup="dialog"]') as HTMLButtonElement;
      dateButton.click();
      fixture.detectChanges();

      expect(el.querySelector('[role="dialog"]')?.textContent).toContain('Historial de semanas');

      component.selectWeek('actual');
      fixture.detectChanges();

      expect(component.selectedWeekId()).toBe(getWeekId(new Date()));
      expect(el.querySelector('[role="dialog"]')).toBeNull();
    });

    it('shows a short week label on phones and the full one on larger screens', () => {
      const el = create('1');

      expect(el.querySelector('.sm\\:hidden')?.textContent).toContain(' – ');
      expect(el.querySelector('.hidden.sm\\:inline')?.textContent).toContain(' de ');
    });
  });
});
