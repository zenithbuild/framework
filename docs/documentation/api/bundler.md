---
title: "@zenithbuild/bundler API"
description: "Resolve the native bundler for the current package and platform."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 100
---

# @zenithbuild/bundler API

Generated from `@zenithbuild/bundler@0.9.0-rc.2`. Edit the package source or the reference generator to change this page.

Resolve the native bundler for the current package and platform.

Applications normally run the bundler through `zenith build`. These exports let tool authors resolve the platform package or binary. The lookup functions that return a nullable path require the caller to handle an unavailable binary.

These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.

See the [CLI contract](/docs/cli-contract) for worked examples.

## @zenithbuild/bundler

```text
type BundlerPlatformPackage
getBundlerPlatformPackage(platform?: NodeJS.Platform, arch?: string): BundlerPlatformPackage | null
resolveBundlerBin(projectRoot?: string | null): string | null
resolveBundlerPlatformPackageRoot(projectRoot?: string | null): string | null
resolveLegacyBundlerBin(projectRoot?: string | null): string | null
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/bundler/meta/index.ts)

## @zenithbuild/bundler/package.json

Package metadata, including the installed version.

## Platform binaries

The wrapper selects the native executable from these packages.

- `@zenithbuild/bundler-darwin-arm64`
- `@zenithbuild/bundler-darwin-x64`
- `@zenithbuild/bundler-linux-x64`
- `@zenithbuild/bundler-win32-x64`
