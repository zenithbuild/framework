---
title: "@zenithbuild/router API"
description: "Navigate between pages, subscribe to route events and author enhanced links."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 105
---

# @zenithbuild/router API

Generated from `@zenithbuild/router@0.9.0-rc.2`. Edit the package source or the reference generator to change this page.

Navigate between pages, subscribe to route events and author enhanced links.

Import the default component from `@zenithbuild/router/ZenLink.zen` to render an enhanced anchor. For programmatic navigation, use the router module. Route events support transitions and other browser behavior. Keep authorization in the page’s server guard and load.

These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.

See the [ZenLink reference](/docs/reference/zenlink) for worked examples.

## @zenithbuild/router

```text
_dispatchRouteEvent  // internal hook
_getAdvisoryRoutePolicy  // internal hook
_getRouteProtectionPolicy  // internal hook
back(): void
createRouter(config: RouterConfig): RouterInstance
forward(): void
getCurrentPath(): string
matchRoute(routes: RouteEntry[], pathname: string): MatchResult | null
navigate(path: string): Promise<void>
off(eventName: string, handler: RouteEventHandler): void
on(eventName: string, handler: RouteEventHandler): void
onRouteChange(callback: (detail: RouteChangeDetail) => void): () => void
refreshCurrentRoute(): Promise<void>
setAdvisoryRoutePolicy(policy: AdvisoryRoutePolicy): void
setRouteProtectionPolicy(policy: RouteProtectionPolicy): void
zenNavigationShell(ref: { current?: Element | null; }, options?: { timeoutMs?: number; onStateChange?: ((state: { phase: ZenNavigationShellPhase; navigationId: number | null; navigationType: "push" | "pop" | null; }, context: { previousState: { phase: ZenNavigationShellPhase; navigationId: number | null; navigationType: "push" | "pop" | null; }; }) => void); } | null | undefined): { mount: () => () => void; destroy: () => void; getPhase: () => ZenNavigationShellPhase; getState: () => { phase: ZenNavigationShellPhase; navigationId: number | null; navigationType: "push" | "pop" | null; }; }
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/router/src/index.js)

## @zenithbuild/router/template

```text
renderRouterModule(opts: any): string
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/router/template.js)

## @zenithbuild/router/events

```text
type AdvisoryRoutePolicy
type RouteProtectionPolicy = AdvisoryRoutePolicy
_clearRouteEventListeners  // internal hook
_clearSubscribers  // internal hook
_dispatchRouteChange  // internal hook
_dispatchRouteEvent  // internal hook
_dispatchRouteEventAsync  // internal hook
_getAdvisoryRoutePolicy  // internal hook
_getRouteProtectionPolicy  // internal hook
_getSubscriberCount  // internal hook
off(eventName: string, handler: RouteEventHandler): void
on(eventName: string, handler: RouteEventHandler): void
onRouteChange(callback: (detail: RouteChangeDetail) => void): () => void
setAdvisoryRoutePolicy(policy: AdvisoryRoutePolicy): void
setRouteProtectionPolicy(policy: RouteProtectionPolicy): void
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/router/src/events.ts)

## @zenithbuild/router/ZenLink.zen

Default component export. Its props are

```ts
interface Props {
  href?: string;
  class?: string;
  target?: string;
  rel?: string;
  id?: string;
  title?: string;
  ariaLabel?: string;
  ariaCurrent?: string;
  ariaDisabled?: string;
  elementRef?: any;
  onClick?: (event: MouseEvent) => void;
  onHoverIn?: (event: PointerEvent) => void;
  onHoverOut?: (event: PointerEvent) => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
}
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/router/src/ZenLink.zen)
