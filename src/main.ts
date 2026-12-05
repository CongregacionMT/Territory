import {
  enableProdMode,
  importProvidersFrom,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
  LOCALE_ID,
} from '@angular/core';
import { environment } from './environments/environment';
import { ThemeService } from './app/core/services/theme.service';
import { provideFirebaseApp, initializeApp, getApp } from '@angular/fire/app';
import { provideMessaging, getMessaging } from '@angular/fire/messaging';
import { BrowserModule, bootstrapApplication } from '@angular/platform-browser';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withPreloading,
} from '@angular/router';
import { SelectivePreloadingStrategy } from './app/core/strategies/selective-preloading.strategy';
import { routes } from './app/app.routes';
import { ServiceWorkerModule } from '@angular/service-worker';
import { AppComponent } from './app/app.component';
import localeEs from '@angular/common/locales/es';
import { registerLocaleData } from '@angular/common';

registerLocaleData(localeEs, 'es');

if (environment.production) {
  enableProdMode();
}

bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    // Instantiate the theme before the first render so <html data-theme> is set immediately.
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
    importProvidersFrom(
      BrowserModule,
      ServiceWorkerModule.register('ngsw-worker.js', {
        enabled: environment.production,
        // Register the ServiceWorker as soon as the application is stable
        // or after 30 seconds (whichever comes first).
        registrationStrategy: 'registerWhenStable:30000',
      }),
    ),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      withPreloading(SelectivePreloadingStrategy),
    ),
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideMessaging(() => getMessaging(getApp())),
    { provide: LOCALE_ID, useValue: 'es' },
  ],
}).catch((err) => console.error(err));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./firebase-messaging-sw.js', { scope: '/firebase-cloud-messaging-push-scope' })
    .then((registration) => {
      console.log('Service Worker registrado correctamentes:', registration);
    })
    .catch((error) => {
      console.error('Error al registrar el Service Workers:', error);
    });
}
