---
title: "Migrate from Zenith 0.8"
description: "Upgrade a 0.8 application, align its framework packages, and verify routes, components, and optional images."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["migration", "install", "compatibility"]
section: "Getting Started"
sectionOrder: 1
order: 7
---

# Migrate from Zenith 0.8

Use this guide to rehearse a v1 upgrade from a working 0.8.0 application. The published target covered here is **0.9.0-rc.2** on npm’s `train` channel. The stable `latest` release is 0.8.0. Use your existing application and package manager throughout the upgrade.

## Record the working 0.8 build

Start on a branch with the current manifest and lockfile committed. In an npm project, reinstall from the lockfile and run your usual build and application tests. Record a representative page URL, a form or navigation interaction, and any image output you rely on.

```sh
npm ci
npm ls @zenithbuild/core @zenithbuild/cli @zenithbuild/runtime @zenithbuild/router
npm run build
```

## Upgrade the framework packages together

A scaffolded app usually declares only core. It installs the matching CLI, runtime, router, compiler, and bundler. Pin core to the exact candidate and commit the resulting lockfile along with your manifest.

```sh
npm install --save-exact @zenithbuild/core@0.9.0-rc.2
npx zenith --version
npm ls @zenithbuild/core @zenithbuild/cli @zenithbuild/runtime @zenithbuild/router @zenithbuild/compiler @zenithbuild/bundler
```

If your manifest also declares any of those five packages directly, update each direct dependency to the same exact version in the same install. Keep development-only dependencies in their existing dependency group. For a Bun project, use `bun add --exact @zenithbuild/core@0.9.0-rc.2` and commit `bun.lock`. The native wrapper selects the binary for the machine running the build. CI must install optional platform dependencies.

The starter has its own version. `npm create zenith@latest` creates a new project. Existing projects upgrade their dependencies in place.

## Check images and local patches

0.8 projects using `<Image>`, remote transformations, or optimized public raster assets need the separate image package. Install it alongside core when your deployed server handles image requests.

```sh
npm install --save-exact @zenithbuild/image@0.9.0-rc.2
```

For an application that serves resized images, the relevant dependencies change as follows.

```diff
- "@zenithbuild/core": "0.8.0"
+ "@zenithbuild/core": "0.9.0-rc.2",
+ "@zenithbuild/image": "0.9.0-rc.2"
```

Keep the allowed origins in `images.remotePatterns`. Build a representative page and check a generated image or remote image response in the deployed target. A core-only build copies public raster files without optimization. A remote transformation that passes the URL checks needs the image service to respond successfully. If you relocate image-enabled Node output, install the production dependencies declared in the output’s own package.json before starting the server. [Image API](/docs/api/image)

Review patches and overrides against the new package versions. The candidate fixes overlapping helper imports, project-relative component identities, and the reconciliation of controlled form values. Remove a local fix for one of these behaviors after its original regression check passes on the published candidate.

## Update tools that inspect build output

Build tools and custom deployment scripts have three changes to check.

- **Deployment files.** The public router manifest describes routes and assets. Page handlers, resource handlers, and SSR binding plans belong to the server output. Deploy the complete target directory and preview it as a unit. An incomplete private manifest can produce a 503 in preview.
- **Compiler IR and diagnostics.** The IR version is still 1. Its required top-level keys now include `ref_bindings`. If you validate or construct IR, use the exported schema and preserve the compiler’s emitted ref bindings. Production bundles omit reactive source spans. Read those spans from development output when building an overlay. [Core schema](/docs/api/core)
- **Shared CSS.** A shared stylesheet is emitted once across routes. If two routes import the same stylesheets in opposite orders, the build warns and uses the earlier route’s order. Give both routes the same base-before-override order to preserve the intended cascade.

For example, align the second route’s imports with the first route.

```diff
- import "./overrides.css";
  import "./base.css";
+ import "./overrides.css";
```

The documented core configuration imports continue to work. A tool that copied configuration logic out of CLI internals can import its configuration helpers from `@zenithbuild/core/config`. Node tools can load a configuration file through `@zenithbuild/core/config/node`.

## Verify the application

```sh
npm ci
npm run build
npx zenith preview --port 4173
```

1. Request an important route directly and inspect the HTTP status, title, and initial HTML. On a protected route, check the anonymous and signed-in outcomes on a direct request. The server evaluates `guard(ctx)` before `load(ctx)`.
2. Follow a client link, then use Back. On a page with repeated components, edit one field, reset it from its parent, and check the other field. A library can export its `.zen` sources and relative helpers. Slot content retains its parent scope.
3. Build with your production target and check the app’s actual base path and assets. Retain the passing build and tests with the upgrade commit. [Deployment targets](/docs/guides/deployment-targets)

If a regression blocks the upgrade, restore the previous manifest, lockfile, and any version-specific patches together from the saved revision. Run the package manager’s frozen install and rebuild. For the launch upgrade, use the exact version in the published v1 release notes and repeat these checks. [Install and Compatibility](/docs/install-compatibility)
