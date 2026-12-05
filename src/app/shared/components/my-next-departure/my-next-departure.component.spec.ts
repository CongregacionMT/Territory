import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Departure } from '@core/models/Departures';
import { MyDeparture, MyDeparturesService } from '@core/services/my-departures.service';
import { todayIsoDate } from '../../utils/day-card.utils';
import { MyNextDepartureComponent } from './my-next-departure.component';

describe('MyNextDepartureComponent', () => {
  const next = signal<MyDeparture | null>(null);

  const render = (): HTMLElement => {
    TestBed.configureTestingModule({
      imports: [MyNextDepartureComponent],
      providers: [provideRouter([]), { provide: MyDeparturesService, useValue: { next } }],
    });
    const fixture = TestBed.createComponent(MyNextDepartureComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('shows nothing when the person does not lead a departure', () => {
    next.set(null);
    expect(render().textContent?.trim()).toBe('');
  });

  it('says when, at what time, where, and links straight to each territory', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    next.set({
      weekId: '2026-11-23',
      departure: {
        departureId: 'd1',
        date: todayIsoDate(tomorrow),
        schedule: '10:00',
        point: 'Paraguay y Rosario',
        territory: ['N°1', 'N°4'],
        location: 'wheelwright',
        maps: 'https://maps.example',
      } as Departure,
    });
    const element = render();
    const territories = Array.from(element.querySelectorAll('a[href^="/territorios/"]'));

    expect(element.textContent).toContain('Te toca conducir');
    expect(element.textContent).toContain('Mañana ·');
    expect(element.textContent).toContain('a las 10:00 hs');
    expect(element.textContent).toContain('Paraguay y Rosario');
    expect(territories.map((a) => a.textContent?.trim())).toEqual([
      'Territorio N°1',
      'Territorio N°4',
    ]);
    expect(territories[0].getAttribute('href')).toContain('departureId=d1');
    expect(element.textContent).toContain('Cómo llegar');
  });
});
