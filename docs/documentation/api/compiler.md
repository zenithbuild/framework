---
title: "@zenithbuild/compiler API"
description: "Compile a .zen file or source string using the native compiler."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 102
---

# @zenithbuild/compiler API

Generated from `@zenithbuild/compiler@0.9.0-rc.2`. Edit the package source or the reference generator to change this page.

Compile a .zen file or source string using the native compiler.

Tooling can call `compile` with a file path or supply source and its file path together. The path gives the compiler a component identity and location for diagnostics. The wrapper parses the native compiler output as JSON.

These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.

See the [IR and runtime contracts](/docs/zenith-contract) for worked examples.

## @zenithbuild/compiler

```text
compile(entryPathOrSource: string | { source: string; filePath: string; }, filePathOrOptions?: string | object): Record<string, unknown>
resolveCompilerBin(): string
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/compiler/meta/index.ts)

## @zenithbuild/compiler/package.json

Package metadata, including the installed version.

## Platform binaries

The wrapper selects the native executable from these packages.

- `@zenithbuild/compiler-darwin-arm64`
- `@zenithbuild/compiler-darwin-x64`
- `@zenithbuild/compiler-linux-x64`
- `@zenithbuild/compiler-win32-x64`
