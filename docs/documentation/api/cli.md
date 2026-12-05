---
title: "@zenithbuild/cli API"
description: "Run the development server, build a project and preview its deployment output."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 101
---

# @zenithbuild/cli API

Generated from `@zenithbuild/cli@0.9.0-rc.2`. Edit the package source or the reference generator to change this page.

Run the development server, build a project and preview its deployment output.

Run the `zenith` executable supplied by core. Use `zenith dev` for the rebuild loop, `zenith build` to emit the configured target and `zenith preview` to serve that build. Dev and preview accept a port or `--port <number>`. Use `--help` or `--version` for local help. `zenith plugin list`, `plugin search <term>`, `plugin info <name>` and `adapter list` inspect bundled metadata.

These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.

See the [Build and Preview](/docs/getting-started/build-and-preview) for worked examples.

## @zenithbuild/cli

```text
cli(args: string[], cwd?: string): Promise<void>
runCli(args?: string[], cwd?: string): Promise<void>
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/cli/src/index.js)
