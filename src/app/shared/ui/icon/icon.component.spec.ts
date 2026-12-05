import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IconComponent } from './icon.component';

describe('IconComponent', () => {
  let fixture: ComponentFixture<IconComponent>;

  const create = (name: 'map' | 'check', small = false): HTMLElement => {
    fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('name', name);
    fixture.componentRef.setInput('small', small);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('renders the icon class and hides itself from screen readers', () => {
    const element = create('map');

    expect(element.className).toContain('ic ic-map');
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });

  it('can be small', () => {
    expect(create('check', true).className).toContain('ic-sm');
  });
});
