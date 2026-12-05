import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MorePageComponent } from './more-page.component';
import { APP_VERSION } from '@core/config/app-version';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { signal } from '@angular/core';
import { CardReviewsService } from '@core/services/card-reviews.service';

describe('MorePageComponent', () => {
  let component: MorePageComponent;
  let fixture: ComponentFixture<MorePageComponent>;

  const pendingCount = signal(0);
  const isAdmin = signal(false);

  beforeEach(async () => {
    pendingCount.set(0);
    isAdmin.set(false);
    await TestBed.configureTestingModule({
      imports: [MorePageComponent],
      providers: [
        { provide: CardReviewsService, useValue: { pendingCount } },
        {
          provide: AuthService,
          useValue: {
            isAdmin,
            isDriver: isAdmin,
            driverName: signal('Ana'),
            showLoginButton: signal(false),
            logout: () => undefined,
          },
        },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MorePageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the app version', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain(`Versión ${APP_VERSION}`);
  });

  describe('appearance', () => {
    const options = (): HTMLButtonElement[] =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('[role="radiogroup"] button'),
      );

    beforeEach(() => localStorage.clear());

    it('offers system, light and dark', () => {
      expect(options().map((o) => o.textContent?.trim())).toEqual(['Sistema', 'Claro', 'Oscuro']);
    });

    it('applies the chosen theme and marks it as selected', () => {
      options()[1].click();
      TestBed.tick();
      fixture.detectChanges();

      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(options()[1].getAttribute('aria-checked')).toBe('true');
      expect(options()[2].getAttribute('aria-checked')).toBe('false');
      expect(localStorage.getItem('theme-preference')).toBe('light');
    });
  });

  describe('administration', () => {
    const render = (): HTMLElement => {
      isAdmin.set(true);
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };

    it('is hidden from everybody but admins', () => {
      expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Editar salidas');
    });

    it('groups the tools by Salidas, Territorios and Personas', () => {
      const element = render();
      const groups = Array.from(element.querySelectorAll('[role="group"]')).map((g) => ({
        title: g.querySelector('h3')?.textContent?.trim(),
        links: Array.from(g.querySelectorAll('a')).map((a) => a.textContent?.trim()),
      }));

      expect(groups).toEqual([
        {
          title: 'Salidas',
          links: ['Editar salidas', 'Publicadores por grupo', 'Estadísticas de salidas'],
        },
        {
          title: 'Territorios',
          links: ['Registro de territorios', 'Estadísticas de territorios', 'Campañas'],
        },
        { title: 'Personas', links: ['Usuarios y conductores', 'Visita del circuito'] },
      ]);
    });

    it('shows on Registro how many cards are waiting for review', () => {
      pendingCount.set(5);
      const registro = Array.from(render().querySelectorAll('a')).find((a) =>
        a.textContent?.includes('Registro de territorios'),
      );

      expect(registro?.textContent).toContain('5 por revisar');
    });
  });
});
