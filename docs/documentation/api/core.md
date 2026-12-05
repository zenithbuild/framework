---
title: "@zenithbuild/core API"
description: "Configure projects, resolve file routes and check framework contracts."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 103
---

# @zenithbuild/core API

Generated from `@zenithbuild/core@0.9.0-rc.2`. Edit the package source or the reference generator to change this page.

Configure projects, resolve file routes and check framework contracts.

Install this package in an application. It supplies the `zenith` executable and pins the CLI, compiler, bundler, runtime and router to the same version. Use the Node config entry only in tooling that reads files.

These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.

See the [CLI contract](/docs/cli-contract) for worked examples.

## @zenithbuild/core

```text
const BROWSER_GLOBALS: string[]
const ErrorCodes: object
const FORBIDDEN_PATTERNS: string[]
const IR_SCHEMA: Readonly<{ version: 1; requiredTopLevelKeys: readonly string[]; }>
const IR_VERSION: 1
canonicalize(routePath: string): string
containsForbiddenPattern(source: string, patterns: string[]): string[]
coreModuleSource(runtimeImport: string): string
createError(module: string, message: string): ZenithError
extractParams(routePath: string): string[]
fileToRoute(filePath: string, extension?: string): string
formatError(module: string, message: string): string
formatVersion(ver: SemverVersion): string
getDefaults(): ZenithConfig
hash(content: string): string
hashShort(content: string, length?: number): string
isCorrectOrder<T extends RouteEntry>(entries: T[]): boolean
isDynamic(routePath: string): boolean
isZenithError(err: Error | unknown): err is ZenithError
loadConfig(projectRoot: any): Promise<any>
normalizeSeparators(filePath: string): string
parseSemver(version: string): SemverVersion
sortAlpha(items: string[]): string[]
sortRoutes<T extends RouteEntry>(entries: T[]): T[]
validateCompatibility(coreVersion: string, otherVersion: string): string | null
validateConfig(config: ConfigInput): ZenithConfig
validateRouteParams(routePath: string): void
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/index.ts)

## @zenithbuild/core/config

```text
type BuildManifest
type BuildManifestRoute
type RouteManifestEntry
const ZENITH_TARGETS: readonly ["static", "static-export", "vercel-static", "netlify-static", "vercel", "netlify", "node"]
type ZenithAdapter
type ZenithConfig
type ZenithConfigInput
type ZenithImageConfig
type ZenithImageRemotePattern
type ZenithPathKind = 'static' | 'dynamic'
type ZenithPlugin
type ZenithPluginConfigContext
type ZenithPluginConfigPatch
type ZenithRenderMode = 'prerender' | 'server'
type ZenithTarget = typeof ZENITH_TARGETS[number]
defineConfig<T extends ZenithConfigInput>(config: T): T
getDefaults(): ZenithConfig
loadConfig(projectRoot: any): Promise<any>
validateConfig(config: ConfigInput): ZenithConfig
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/config.ts)

## @zenithbuild/core/config/node

```text
loadConfig(projectRoot: any): Promise<any>
loadConfigWithKeys(projectRoot: any): Promise<{ config: ZenithConfig; explicitKeys: Set<any>; } | { config: any; explicitKeys: Set<string>; }>
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/config/node.js)

## @zenithbuild/core/config/plugins

```text
const PLUGIN_CONFIG_PATCH_KEYS: Set<"router" | "embeddedMarkupExpressions" | "typescriptDefault" | "outDir" | "basePath" | "strictDomLints" | "images">
type ZenithPlugin
type ZenithPluginConfigContext
type ZenithPluginConfigPatch
assertPluginConfigPatch(value: unknown): asserts value is Record<string, unknown>
cloneConfigValue<T>(value: T, seen?: Map<object, unknown>): T
deepFreeze<T>(value: T, seen?: Set<object>): Readonly<T>
normalizePlugins(value: unknown): ZenithPlugin[]
pluginHookError(pluginName: string, hookName: string, error: unknown): Error
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/config/config-plugins.ts)

## @zenithbuild/core/config/base-path

```text
appLocalRedirectLocation(location: any, basePath: any): string
imageEndpointPath(basePath: any): string
isWithinBasePath(pathname: any, basePath: any): boolean
normalizeBasePath(value: any): string
normalizePublicPath(pathname: any): string
prependBasePath(basePath: any, pathname?: string): string
routeCheckPath(basePath: any): string
stripBasePath(pathname: any, basePath: any): string | null
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/config/base-path.js)

## @zenithbuild/core/config/images

```text
const DEFAULT_IMAGE_CONFIG: object
createImageRuntimePayload(config: any, localImages: any, mode?: string, basePath?: string): { mode: string; basePath: string; config: { formats: string[]; deviceSizes: number[]; imageSizes: number[]; remotePatterns: any[]; quality: number; allowSvg: boolean; maxRemoteBytes: number; maxPixels: number; minimumCacheTTL: number; dangerouslyAllowLocalNetwork: boolean; }; localImages: any; } | null
htmlNeedsImageRuntimePayload(html: any): boolean
imageRuntimeGlobalName(): string
injectImageRuntimePayload(html: any, payload: any): any
normalizeImageConfig(input: any): { formats: string[]; deviceSizes: number[]; imageSizes: number[]; remotePatterns: any[]; quality: number; allowSvg: boolean; maxRemoteBytes: number; maxPixels: number; minimumCacheTTL: number; dangerouslyAllowLocalNetwork: boolean; }
normalizeImageRuntimePayload(payload: any): { mode: string; basePath: string; config: { formats: string[]; deviceSizes: number[]; imageSizes: number[]; remotePatterns: any[]; quality: number; allowSvg: boolean; maxRemoteBytes: number; maxPixels: number; minimumCacheTTL: number; dangerouslyAllowLocalNetwork: boolean; }; localImages: any; } | null
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/config/image-config.js)

## @zenithbuild/core/path

```text
canonicalize(routePath: string): string
extractParams(routePath: string): string[]
fileToRoute(filePath: string, extension?: string): string
isDynamic(routePath: string): boolean
normalizeSeparators(filePath: string): string
validateRouteParams(routePath: string): void
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/path.ts)

## @zenithbuild/core/order

```text
type RouteEntry
isCorrectOrder<T extends RouteEntry>(entries: T[]): boolean
sortAlpha(items: string[]): string[]
sortRoutes<T extends RouteEntry>(entries: T[]): T[]
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/order.ts)

## @zenithbuild/core/hash

```text
hash(content: string): string
hashShort(content: string, length?: number): string
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/hash.ts)

## @zenithbuild/core/errors

```text
const ErrorCodes: object
type ZenithError
createError(module: string, message: string): ZenithError
formatError(module: string, message: string): string
isZenithError(err: Error | unknown): err is ZenithError
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/errors.ts)

## @zenithbuild/core/version

```text
type SemverVersion
formatVersion(ver: SemverVersion): string
parseSemver(version: string): SemverVersion
validateCompatibility(coreVersion: string, otherVersion: string): string | null
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/version.ts)

## @zenithbuild/core/guards

```text
const BROWSER_GLOBALS: string[]
const FORBIDDEN_PATTERNS: string[]
containsForbiddenPattern(source: string, patterns: string[]): string[]
validateConfigSchema(config: ConfigInput): ZenithConfig
validateRouteParams(routePath: string): void
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/guards.ts)

## @zenithbuild/core/schema

```text
const IR_SCHEMA: Readonly<{ version: 1; requiredTopLevelKeys: readonly string[]; }>
const IR_VERSION: 1
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/schema.ts)

## @zenithbuild/core/core-template

```text
coreModuleSource(runtimeImport: string): string
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/core-template.ts)

## @zenithbuild/core/ir

```text
const IR_SCHEMA: Readonly<{ version: 1; requiredTopLevelKeys: readonly string[]; }>
const IR_VERSION: 1
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/core/src/ir/index.ts)
