import { Injectable, signal, inject } from '@angular/core';
import { ActivationEnd, Router, ActivatedRouteSnapshot, UrlSegment } from '@angular/router';
import { BreadcrumbItem } from '../models/Breadcrumb';
import { filter } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class BreadcrumbService {
  private readonly _breadcrumbs = signal<BreadcrumbItem[]>([]);
  public readonly breadcrumbs = this._breadcrumbs.asReadonly();

  private readonly _showBreadcrumb = signal<boolean>(false);
  public readonly showBreadcrumb = this._showBreadcrumb.asReadonly();

  private readonly router = inject(Router);

  constructor() {
    this.router.events
      .pipe(filter((event): event is ActivationEnd => event instanceof ActivationEnd))
      .subscribe(() => {
        // Rebuild the breadcrumb logic based on the root route
        const root = this.router.routerState.snapshot.root;
        const breadcrumbs: BreadcrumbItem[] = [];

        this.addBreadcrumb(root, [], breadcrumbs);

        // Top-level sections are reached from the main navigation: the trail only helps on nested pages.
        this._showBreadcrumb.set(breadcrumbs.length > 1);

        this._breadcrumbs.set(breadcrumbs);
      });
  }

  private addBreadcrumb(
    route: ActivatedRouteSnapshot | null,
    url: string[],
    breadcrumbs: BreadcrumbItem[],
  ): void {
    if (route) {
      // Create path from route segments
      const routeUrl = route.url.map((segment: UrlSegment) => segment.path).join('/');

      if (routeUrl !== '') {
        url.push(routeUrl);
      }

      // Check if route has breadcrumb data
      if (route.data && route.data['breadcrumb']) {
        const breadcrumb: BreadcrumbItem = {
          name: route.data['breadcrumb'] as string,
          route: '/' + url.join('/'),
        };

        // Skip repeats: the same route, or a child that only inherited its parent's label
        // (Angular passes `data` down to children of an empty-path parent).
        const exists = breadcrumbs.find((b) => b.route === breadcrumb.route);
        const inheritedLabel = breadcrumbs.at(-1)?.name === breadcrumb.name;
        if (!exists && !inheritedLabel) {
          breadcrumbs.push(breadcrumb);
        }
      }

      // Recursively process children
      if (route.firstChild) {
        this.addBreadcrumb(route.firstChild, [...url], breadcrumbs);
      }
    }
  }
}
