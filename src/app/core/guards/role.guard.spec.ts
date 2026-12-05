import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  const isAdmin = signal(false);
  const isDriver = signal(false);

  const run = (role: 'admin' | 'driver'): boolean | UrlTree =>
    TestBed.runInInjectionContext(() =>
      roleGuard(role)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;

  beforeEach(() => {
    isAdmin.set(false);
    isDriver.set(false);
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { isAdmin, isDriver } }],
    });
  });

  it('lets an admin into admin and driver sections', () => {
    isAdmin.set(true);
    isDriver.set(true);

    expect(run('admin')).toBe(true);
    expect(run('driver')).toBe(true);
  });

  it('lets a driver into driver sections only', () => {
    isDriver.set(true);

    expect(run('driver')).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(run('admin') as UrlTree)).toBe('/auth');
  });

  it('sends an anonymous visitor to the login', () => {
    const result = run('driver');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/auth');
  });
});
