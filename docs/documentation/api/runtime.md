---
title: "@zenithbuild/runtime API"
description: "Manage reactive values, component lifetimes, browser access and DOM events."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 106
---

# @zenithbuild/runtime API

Generated from `@zenithbuild/runtime@0.9.0-rc.2`. Edit the package source or the reference generator to change this page.

Manage reactive values, component lifetimes, browser access and DOM events.

In a .zen script, use the compiler-provided primitives. Use `signal` for an identity with `get()` and `set(value)`, `ref<T>()` for a DOM node, and `zenMount` to own cleanup. The .zen declarations `state` and `ref` have compiler semantics. The module listings below describe JavaScript imports.

These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.

See the [Primitives and Patterns](/docs/reference/primitives-patterns) for worked examples.

## @zenithbuild/runtime

```text
collectRefs<T extends Element>(...refs: RefLike<T>[]): T[]
document(): Document | null
effect(effectOrDependencies: any, optionsOrEffect: any, scopeOverride?: null): (errors?: null) => void
hydrate(payload: any): (() => void) | undefined
mount(callback: any, scopeOverride?: null): () => void
presence<T extends Element>(ref: { current?: T | null; }, options?: { timeoutMs?: number; onPhaseChange?: ((phase: ZenPresencePhase, context: { node: T | null; previousPhase: ZenPresencePhase | null; present: boolean; }) => void); } | null | undefined): { mount: () => () => void; destroy: () => void; getPhase: () => ZenPresencePhase; setPresent: (nextPresent: boolean) => void; }
signal<T>(initialValue: T): ZenithSignal<T>
state<T extends PlainState>(initialValue: T): ZenithState<T>
window(): Window | null
zenDocument(): Document | null
zenEffect(effect: any, options?: null, scopeOverride?: null): (errors?: null) => void
zenMount(callback: any, scopeOverride?: null): () => void
zenOn(target: EventTarget | null, eventName: string, handler: EventListener, options?: AddEventListenerOptions | boolean): () => void
zenPresence<T extends Element>(ref: { current?: T | null; }, options?: { timeoutMs?: number; onPhaseChange?: ((phase: ZenPresencePhase, context: { node: T | null; previousPhase: ZenPresencePhase | null; present: boolean; }) => void); } | null | undefined): { mount: () => () => void; destroy: () => void; getPhase: () => ZenPresencePhase; setPresent: (nextPresent: boolean) => void; }
zenResize(handler: (size: ResizeSize) => void): () => void
zenWindow(): Window | null
zeneffect(effectOrDependencies: any, optionsOrEffect: any, scopeOverride?: null): (errors?: null) => void
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/runtime/src/index.js)

## @zenithbuild/runtime/template

```text
runtimeDevClientSource(): string
runtimeModuleProfileSnapshot(profile?: "default"): { profile: any; source: any; contributors: any; coverageBytes: any; }
runtimeModuleSource(): any
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/runtime/src/template.js)
