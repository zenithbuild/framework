---
title: "Framework API reference"
description: "Find the package, import path, and signature for the Zenith API you use."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 90
---

# Framework API reference

The package pages list exported modules, function parameters, return types, and component props from Zenith 0.9.0-rc.2. Use the import path printed above each signature group. Use the pinned package version to reproduce the listing.

## Building an application

| Task | Package reference |
| --- | --- |
| Install Zenith, configure a project, resolve paths or inspect the IR schema | [Core](/docs/api/core) |
| Start the development server, build or preview a deployment target | [CLI](/docs/api/cli) |
| Manage reactive values, subscribe to events or clean up on unmount | [Runtime](/docs/api/runtime) |
| Link to a page, navigate programmatically or observe route events | [Router and ZenLink](/docs/api/router) |
| Optimize images or handle image requests | [Optional image package](/docs/api/image) |

Inside a `.zen` file, compiler-provided declarations have their own authoring rules. For example, use `ref<T>()` for a DOM node and `on:click={handler}` for an event. To protect a route, return the authorization result from its server `guard(ctx)`. [Primitives and Patterns](/docs/reference/primitives-patterns) · [Server Data API](/docs/reference/server-data-api)

## TypeScript support in RC2

The 0.9.0-rc.2 packages ship declaration files alongside 23 of their 25 JavaScript entry points. For `@zenithbuild/compiler` and `@zenithbuild/router/template`, use the signatures in this reference when working in TypeScript. Those two entry points ship JavaScript without a matching declaration file.

## Writing build tools

| Task | Package reference |
| --- | --- |
| Compile a source file or source string and read the IR and diagnostics | [Compiler](/docs/api/compiler) |
| Find the platform-specific executable for bundling | [Bundler](/docs/api/bundler) |

The compiler and bundler wrappers select their platform packages. An application usually needs only core as a direct dependency. To move an existing project onto the candidate, follow [Migrate from Zenith 0.8](/docs/getting-started/migrate-from-0-8).
