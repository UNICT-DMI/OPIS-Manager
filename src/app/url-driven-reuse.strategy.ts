import { inject, Injectable, Injector } from '@angular/core';
import { ActivatedRouteSnapshot, BaseRouteReuseStrategy, Router } from '@angular/router';

/** Route `data` flag: rebuild the component when the user changes the URL by hand. */
export const RECREATE_ON_URL_EDIT = 'recreateOnUrlEdit';

/**
 * Angular reuses a component when only params or query params change. Pages flagged with
 * RECREATE_ON_URL_EDIT read their state from the URL once, so a link pasted into the address bar
 * or a back/forward step (trigger `popstate`/`hashchange`) must recreate them. In-app navigations
 * (trigger `imperative`, including the page's own query param sync) keep reusing the component.
 */
@Injectable({ providedIn: 'root' })
export class UrlDrivenReuseStrategy extends BaseRouteReuseStrategy {
  // Router depends on RouteReuseStrategy, so it is resolved lazily to avoid a DI cycle.
  private readonly _injector = inject(Injector);

  override shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    if (!super.shouldReuseRoute(future, curr)) return false;
    if (!future.data[RECREATE_ON_URL_EDIT]) return true;

    return this._injector.get(Router).currentNavigation()?.trigger === 'imperative';
  }
}
