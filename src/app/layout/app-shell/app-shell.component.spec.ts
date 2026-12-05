import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { BreadcrumbService } from '@core/services/breadcrumb.service';
import { CardAlert, CardAlertsService } from '@core/services/card-alerts.service';
import { CardReviewsService } from '@core/services/card-reviews.service';
import { AppShellComponent } from './app-shell.component';

describe('AppShellComponent', () => {
  const isDriver = signal(false);
  const isAdmin = signal(false);
  let fixture: ComponentFixture<AppShellComponent>;
  const alerts = signal<CardAlert[]>([]);
  const delayed = signal<CardAlert[]>([]);
  const teamDelayed = signal<CardAlert[]>([]);
  const pendingCount = signal(0);

  const bottomNavLabels = (): string[] => {
    const nav = (fixture.nativeElement as HTMLElement).querySelector('nav.lg\\:hidden');
    return Array.from(nav?.querySelectorAll('a') ?? []).map((a) => a.textContent?.trim() ?? '');
  };

  const render = (): void => {
    fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
  };

  beforeEach(() => {
    isDriver.set(false);
    isAdmin.set(false);
    alerts.set([]);
    delayed.set([]);
    teamDelayed.set([]);
    pendingCount.set(0);
    TestBed.configureTestingModule({
      imports: [AppShellComponent],
      providers: [
        { provide: AuthService, useValue: { isDriver, isAdmin, driverName: signal('Lucía') } },
        { provide: CardAlertsService, useValue: { alerts, delayed, teamDelayed } },
        { provide: CardReviewsService, useValue: { pendingCount } },
      ],
    });
  });

  it('shows only Salidas, Carrito and Más to a visitor', () => {
    render();

    expect(bottomNavLabels()).toEqual(['Salidas', 'Carrito', 'Más']);
  });

  it('adds Territorios and Tarjetas for a driver', () => {
    isDriver.set(true);
    render();

    expect(bottomNavLabels()).toEqual(['Salidas', 'Carrito', 'Territorios', 'Tarjetas', 'Más']);
  });

  describe('cards still to send', () => {
    const alert: CardAlert = {
      weekId: '2026-11-23',
      daysDelayed: 3,
      departure: {
        departureId: 'd1',
        driver: 'Lucía',
        location: 'wheelwright',
        territory: ['N°4'],
        date: '2026-11-25',
        maps: '',
        point: 'Salón',
        schedule: '9:30',
        color: 'primary',
        group: 0,
      },
    };
    const element = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const banner = (): HTMLElement | null =>
      element().querySelector('app-card-alert-banner section');

    beforeEach(() => isDriver.set(true));

    it('shows nothing when the driver is up to date', () => {
      render();

      expect(element().querySelector('.card-badge')).toBeNull();
      expect(banner()).toBeNull();
    });

    it('warns in red, with animation and a badge, about a delayed card', () => {
      alerts.set([alert]);
      delayed.set([alert]);
      render();
      const send = banner()?.querySelector('a') as HTMLAnchorElement;

      expect(banner()?.textContent).toContain('Tenés 1 tarjeta atrasada');
      expect(banner()?.textContent).toContain('Territorio N°4 · Miércoles 25 · hace 3 días');
      expect(banner()?.className).toContain('bg-red-600');
      expect(banner()?.querySelector('.animate-ping')).not.toBeNull();
      expect(send.getAttribute('href')).toContain('departureId=d1');
      expect(element().querySelectorAll('.card-badge')).toHaveLength(2);
      expect(element().querySelector('.card-badge')?.textContent).toContain('1 tarjeta sin enviar');
    });

    it("uses amber without animation for today's card", () => {
      alerts.set([{ ...alert, daysDelayed: 0 }]);
      render();

      expect(banner()?.textContent).toContain('Falta enviar la tarjeta de hoy');
      expect(banner()?.className).toContain('bg-amber-400');
      expect(element().querySelector('.animate-ping')).toBeNull();
    });
  });

  describe("admins and other drivers' delayed cards", () => {
    const other = (id: string): CardAlert => ({
      weekId: '2026-11-23',
      daysDelayed: 4,
      departure: {
        departureId: id,
        driver: 'Marcos',
        location: 'wheelwright',
        territory: ['7'],
        date: '2026-11-25',
        maps: '',
        point: 'Plaza',
        schedule: '10:00',
        color: 'primary',
        group: 0,
      },
    });
    const badge = (): HTMLElement | null =>
      (fixture.nativeElement as HTMLElement).querySelector(
        'nav.lg\\:hidden a[href="/mis-tarjetas"] .card-badge',
      );

    beforeEach(() => {
      isDriver.set(true);
      isAdmin.set(true);
    });

    it('counts them in red on "Tarjetas", without pulsing, and no banner', () => {
      teamDelayed.set([other('m1'), other('m2')]);
      render();

      expect(badge()?.textContent).toContain('2 tarjetas atrasadas o sin enviar');
      expect(badge()?.querySelector('.bg-red-600')).not.toBeNull();
      expect(badge()?.querySelector('.animate-ping')).toBeNull();
      expect((fixture.nativeElement as HTMLElement).querySelector('#card-alert-title')).toBeNull();
    });

    it("does not count twice the admin's own delayed card, and pulses for it", () => {
      const mine = other('mine');
      alerts.set([mine]);
      delayed.set([mine]);
      teamDelayed.set([mine, other('m1')]);
      render();

      expect(badge()?.textContent).toContain('2 tarjetas');
      expect(badge()?.querySelector('.animate-ping')).not.toBeNull();
    });
  });

  describe('Volver', () => {
    const backButton = (): HTMLButtonElement | null =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Volver'),
      ) ?? null;

    const setTrail = (count: number): void => {
      const service = TestBed.inject(BreadcrumbService) as unknown as {
        showBreadcrumb: ReturnType<typeof signal<boolean>>;
        breadcrumbs: ReturnType<typeof signal<{ name: string; route: string }[]>>;
      };
      service.breadcrumbs.set(
        [
          { name: 'Territorios', route: '/territorios' },
          { name: 'Tarjeta', route: '/territorios/W-4' },
        ].slice(0, count),
      );
      service.showBreadcrumb.set(count > 1);
    };

    beforeEach(() => {
      TestBed.overrideProvider(BreadcrumbService, {
        useValue: { showBreadcrumb: signal(false), breadcrumbs: signal([]) },
      });
    });

    it('is hidden on a top-level section', () => {
      render();
      setTrail(1);
      fixture.detectChanges();

      expect(backButton()).toBeNull();
    });

    it('goes back in history when the person navigated inside the app', () => {
      render();
      setTrail(2);
      fixture.detectChanges();
      const router = TestBed.inject(Router);
      vi.spyOn(router, 'lastSuccessfulNavigation', 'get').mockReturnValue(
        signal({ previousNavigation: {} } as never),
      );
      const back = vi.spyOn(TestBed.inject(Location), 'back').mockImplementation(() => undefined);

      backButton()?.click();

      expect(back).toHaveBeenCalled();
    });

    it('goes up to the parent section when opened from an outside link', () => {
      render();
      setTrail(2);
      fixture.detectChanges();
      const router = TestBed.inject(Router);
      vi.spyOn(router, 'lastSuccessfulNavigation', 'get').mockReturnValue(signal(null));
      const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

      backButton()?.click();

      expect(navigate).toHaveBeenCalledWith('/territorios');
    });
  });

  it('lists the administration shortcuts in the side rail only for admins', () => {
    isDriver.set(true);
    render();
    const rail = (): HTMLElement | null =>
      (fixture.nativeElement as HTMLElement).querySelector('nav[aria-label="Administración"]');

    expect(rail()).toBeNull();

    isAdmin.set(true);
    fixture.detectChanges();

    expect(rail()?.textContent).toContain('Estadísticas');
  });

  describe('administration in the side rail', () => {
    const rail = (): HTMLElement =>
      (fixture.nativeElement as HTMLElement).querySelector(
        'nav[aria-label="Administración"]',
      ) as HTMLElement;

    beforeEach(() => {
      isDriver.set(true);
      isAdmin.set(true);
    });

    it('groups the tools and includes Editar salidas', () => {
      render();
      const titles = Array.from(rail().querySelectorAll('p')).map((p) => p.textContent?.trim());

      expect(titles).toEqual(['Salidas', 'Territorios', 'Personas']);
      expect(rail().querySelector('a[href="/salidas/editar"]')?.textContent).toContain(
        'Editar salidas',
      );
    });

    it('marks Registro and the "Más" tab with the cards waiting for review', () => {
      pendingCount.set(3);
      render();
      const element = fixture.nativeElement as HTMLElement;
      const registro = rail().querySelector('a[href="/registro-territorios"]');
      const mas = element.querySelector('nav.lg\\:hidden a[href="/mas"]');

      expect(registro?.querySelector('.card-badge')?.textContent).toContain('3');
      expect(mas?.querySelector('.card-badge')?.textContent).toContain('3 tarjetas por revisar');
      expect(element.querySelector('.animate-ping')).toBeNull();
    });

    it('shows no review count to a driver who is not an admin', () => {
      isAdmin.set(false);
      pendingCount.set(3);
      render();

      expect((fixture.nativeElement as HTMLElement).querySelector('.card-badge')).toBeNull();
    });
  });

  describe('collapsible side rail', () => {
    const rail = (): HTMLElement =>
      (fixture.nativeElement as HTMLElement).querySelector('aside') as HTMLElement;
    const toggle = (): HTMLButtonElement =>
      rail().querySelector('button[aria-expanded]') as HTMLButtonElement;

    beforeEach(() => localStorage.clear());

    it('starts expanded, with the section names visible', () => {
      render();

      expect(rail().className).toContain('w-[248px]');
      expect(toggle().getAttribute('aria-expanded')).toBe('true');
      expect(rail().textContent).toContain('Salidas');
    });

    it('collapses to icons only and keeps each link named for screen readers', () => {
      isDriver.set(true);
      render();

      toggle().click();
      fixture.detectChanges();

      expect(rail().className).toContain('w-[76px]');
      expect(toggle().getAttribute('aria-label')).toBe('Expandir menú');
      const salidas = rail().querySelector('nav a[href="/salidas"]') as HTMLElement;
      expect(salidas.textContent?.trim()).toBe('');
      expect(salidas.getAttribute('aria-label')).toBe('Salidas');
      expect(salidas.getAttribute('title')).toBe('Salidas');
    });

    it('remembers the choice for the next visit', () => {
      render();
      toggle().click();
      fixture.detectChanges();

      expect(localStorage.getItem('rail-collapsed')).toBe('true');

      fixture.destroy();
      render();
      expect(rail().className).toContain('w-[76px]');
    });

    it('still toggles when storage is blocked', () => {
      const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      render();

      toggle().click();
      fixture.detectChanges();

      expect(rail().className).toContain('w-[76px]');
      setItem.mockRestore();
    });
  });
});
