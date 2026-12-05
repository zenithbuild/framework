---
title: "@zenithbuild/image API"
description: "Build local image variants and provide image request and rendering services."
version: "0.9.0-rc.2"
status: "canonical"
last_updated: "2026-12-05"
tags: ["api", "reference"]
section: "Build and Tooling"
sectionOrder: 6
order: 104
---

# @zenithbuild/image API

Generated from `@zenithbuild/image@0.9.0-rc.2`. Edit the package source or the reference generator to change this page.

Build local image variants and provide image request and rendering services.

Install this optional package at the same exact version as core when the project uses Zenith image processing. Configure remote origins through `images.remotePatterns`. The root export supplies build and server integrations. The runtime subpath supplies markup helpers.

These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.

See the [Install and Compatibility](/docs/install-compatibility) for worked examples.

## @zenithbuild/image

```text
__imageServiceTestHooks  // internal hook
buildImageArtifacts(options: any): Promise<{ manifest: {}; }>
createImageRuntimePayload(config: any, localImages: any, mode?: string, basePath?: string): { mode: string; basePath: string; config: { formats: string[]; deviceSizes: number[]; imageSizes: number[]; remotePatterns: any[]; quality: number; allowSvg: boolean; maxRemoteBytes: number; maxPixels: number; minimumCacheTTL: number; dangerouslyAllowLocalNetwork: boolean; }; localImages: any; } | null
handleImageFetchRequest(request: Request | { url?: string; } | null | undefined, options: { requestUrl?: URL | string; projectRoot: string; config?: Record<string, unknown>; }): Promise<Response>
handleImageRequest(_req: any, res: any, options: any): Promise<boolean>
injectImageRuntimePayload(html: any, payload: any): any
injectImageRuntimePayloadIntoHtmlFiles(rootDir: any, payload: any): Promise<void>
materializeImageMarkup(options: { html: string; payload: ImagePayload; imageMaterialization?: ImageMaterializationEntry[] | null; }): Promise<string>
materializeImageMarkupInHtmlFiles(options: { distDir: string; payload: ImagePayload; }): Promise<void>
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/image/src/index.js)

## @zenithbuild/image/package.json

Package metadata, including the installed version.

## @zenithbuild/image/runtime

```text
renderImageHtml(rawProps: any): string
renderImageHtmlWithPayload(rawProps: any, payload: any): string
replaceImageMarkers(html: any, payload: any): any
serializeImageProps(rawProps: any): string
```

[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v0.9.0-rc.2/packages/image/src/runtime.js)
