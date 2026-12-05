import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginPageComponent } from './login-page.component';
import { AuthService } from '@core/services/auth.service';
import { SpinnerService } from '@core/services/spinner.service';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { of } from 'rxjs';
import { User } from '@core/models/User';

describe('LoginPageComponent', () => {
  let component: LoginPageComponent;
  let fixture: ComponentFixture<LoginPageComponent>;
  let mockAuthService: {
    login: ReturnType<typeof vi.fn>;
    getDrivers: ReturnType<typeof vi.fn>;
    loginAsDriver: ReturnType<typeof vi.fn>;
  };
  let mockSpinnerService: {
    cargarSpinner: ReturnType<typeof vi.fn>;
    cerrarSpinner: ReturnType<typeof vi.fn>;
  };
  let mockRouter: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockAuthService = {
      login: vi.fn().mockReturnValue(of([])),
      getDrivers: vi.fn().mockReturnValue(of([])),
      loginAsDriver: vi.fn(),
    };

    mockSpinnerService = {
      cargarSpinner: vi.fn(),
      cerrarSpinner: vi.fn(),
    };

    mockRouter = {
      navigate: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [LoginPageComponent, ReactiveFormsModule],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: SpinnerService, useValue: mockSpinnerService },
        { provide: Router, useValue: mockRouter },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    localStorage.clear();
    fixture = TestBed.createComponent(LoginPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should create form with empty user and password', () => {
    expect(component).toBeTruthy();
    expect(component.formLogin.get('user')?.value).toBe('');
    expect(component.formLogin.get('password')?.value).toBe('');
  });

  it('should toggle password visibility', () => {
    expect(component.passwordVisible()).toBe(false);
    component.togglePasswordVisibility();
    expect(component.passwordVisible()).toBe(true);
  });

  it('should set loginError if user not found', () => {
    mockAuthService.login.mockReturnValue(of([]));

    component.formLogin.patchValue({ user: 'invalid', password: '123' });
    component.loginWithUser();

    expect(mockSpinnerService.cargarSpinner).toHaveBeenCalled();
    expect(mockAuthService.login).toHaveBeenCalledWith('invalid', '123');
    expect(component.loginError()).toBe(true);
    expect(mockSpinnerService.cerrarSpinner).toHaveBeenCalled();
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it('should navigate to Salidas on successful login', () => {
    const mockUser: User = { user: 'admin', rol: 'admin', uid: '1', nombre: 'Admin', clave: '123' };
    mockAuthService.login.mockReturnValue(of([mockUser]));

    component.formLogin.patchValue({ user: 'admin', password: '123' });
    component.loginWithUser();

    expect(mockAuthService.login).toHaveBeenCalledWith('admin', '123');
    expect(mockRouter.navigate).toHaveBeenCalledWith(['salidas']);
    expect(mockSpinnerService.cerrarSpinner).toHaveBeenCalled();
  });

  it('should load drivers on init', () => {
    const driver: User = { user: 'd', rol: 'conductor', uid: '2', nombre: 'Driver', clave: '' };
    mockAuthService.getDrivers.mockReturnValue(of([driver]));

    component.ngOnInit();

    expect(component.drivers()).toEqual([driver]);
  });

  it('should login as driver and navigate to Salidas', () => {
    const driver: User = { user: 'd', rol: 'conductor', uid: '2', nombre: 'Driver', clave: '' };

    component.loginAsDriver(driver);

    expect(mockAuthService.loginAsDriver).toHaveBeenCalledWith(driver);
    expect(mockRouter.navigate).toHaveBeenCalledWith(['salidas']);
  });

  describe('password field', () => {
    const field = (): HTMLInputElement =>
      (fixture.nativeElement as HTMLElement).querySelector('#password-input') as HTMLInputElement;

    it('is a real password field, so password managers work and nothing is shown by default', () => {
      expect(field().type).toBe('password');
      expect(field().getAttribute('autocomplete')).toBe('current-password');
    });

    it('can be shown and hidden again', () => {
      component.togglePasswordVisibility();
      fixture.detectChanges();
      expect(field().type).toBe('text');

      component.togglePasswordVisibility();
      fixture.detectChanges();
      expect(field().type).toBe('password');
    });

    it('does not rely on the old text-security trick', () => {
      expect(field().getAttribute('style') ?? '').not.toContain('text-security');
    });
  });
});
