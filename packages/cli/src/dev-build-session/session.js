import { collectBundleFiles, pruneRetiredBundleFiles } from './emitted-files.js';
import { prepareProjectImages } from '../project-images.js';
import { rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { buildComponentRegistry } from '../resolve-components.js';
import { normalizeBasePath } from '../base-path.js';
import { collectAssets, runBundler } from '../build/compiler-runtime.js';
import { buildPageEnvelopes } from '../build/page-loop.js';
import { createPageLoopCaches } from '../build/page-loop-state.js';
import { deriveProjectRootFromPagesDir, ensureZenithTypeDeclarations } from '../build/type-declarations.js';
import { rewriteSoftNavigationHrefBasePathInHtmlFiles } from '../base-path-html.js';
import { writeSsrBindingPlans } from '../build/ssr-binding-plans.js';
import { injectImageMaterializationIntoRouterManifest } from '../router-server-metadata.js';
import {
    copyPublicAssets,
    deriveReservedPublicAssetPaths,
    discoverPublicAssets,
    removePublicAssetOutputs
} from '../public-assets.js';
import { writeResourceRouteManifest } from '../resource-manifest.js';
import { createStartupProfiler } from '../startup-profile.js';
import { resolveBuildAdapter } from '../adapters/resolve-adapter.js';
import { supportsTargetRouteCheck } from '../route-check-support.js';
import {
    createBundlerToolchain,
    createCompilerToolchain,
    ensureToolchainCompatibility
} from '../toolchain-runner.js';
import {
    buildCompilerWarningEmitter,
    buildGlobalGraphHash,
    buildPageOnlyFastPathSignature,
    createCompilerTotals,
    createExpressionRewriteMetrics,
    isCssOnlyChange,
    maybeRunVersionCheck,
    orderEnvelopes,
    selectPageOnlyEntries,
    toManifestEntryMap
} from './helpers.js';
import { createDevBuildState } from './state.js';
import { generateManifest } from '../manifest.js';

export function createDevBuildSession(options) {
    const { pagesDir, outDir, config = {}, logger = null } = options;
    const resolvedPagesDir = resolve(pagesDir);
    const projectRoot = deriveProjectRootFromPagesDir(resolvedPagesDir);
    const srcDir = resolve(resolvedPagesDir, '..');
    const compilerBin = createCompilerToolchain({ projectRoot, logger });
    const bundlerBin = createBundlerToolchain({ projectRoot, logger });
    const routerEnabled = config.router === true;
    const { target } = resolveBuildAdapter(config);
    const basePath = normalizeBasePath(config.basePath || '/');
    const routeCheckEnabled = supportsTargetRouteCheck(target);
    const compilerOpts = {
        projectRoot,
        typescriptDefault: config.typescriptDefault === true,
        experimentalEmbeddedMarkup: config.embeddedMarkupExpressions === true,
        strictDomLints: config.strictDomLints === true
    };
    let imagePackage;
    let previousPublicAssetPaths = new Set();
    let previousBundleFiles = new Set();

    ensureToolchainCompatibility(compilerBin);
    ensureToolchainCompatibility(bundlerBin);

    const state = createDevBuildState(config, basePath);

    function pageManifestEntries() {
        return state.manifest.filter((entry) => entry?.route_kind !== 'resource');
    }

    async function syncImageState(startupProfile) {
        const { buildImageArtifacts, createImageRuntimePayload, materializeImageMarkupInHtmlFiles, injectImageRuntimePayloadIntoHtmlFiles } = imagePackage.api;
        const { manifest } = await startupProfile.measureAsync(
            'build_image_artifacts',
            () => buildImageArtifacts({
                projectRoot,
                outDir,
                config: config.images
            })
        );
        state.imageManifest = manifest;
        state.imageRuntimePayload = createImageRuntimePayload(config.images, manifest, 'passthrough', basePath);
        await startupProfile.measureAsync(
            'materialize_image_markup',
            () => materializeImageMarkupInHtmlFiles({
                distDir: outDir,
                payload: state.imageRuntimePayload
            })
        );
        await startupProfile.measureAsync(
            'inject_image_runtime_payload',
            () => injectImageRuntimePayloadIntoHtmlFiles(outDir, state.imageRuntimePayload)
        );
    }

    async function syncPublicAssets(startupProfile) {
        const result = await startupProfile.measureAsync(
            'copy_public_assets',
            () => copyPublicAssets({
                projectRoot,
                outDir,
                reservedPaths: deriveReservedPublicAssetPaths(state.manifest)
            })
        );
        previousPublicAssetPaths = new Set(result.assets);
    }

    async function clearPublicAssetOutputs(startupProfile) {
        const assets = await startupProfile.measureAsync(
            'discover_public_assets',
            () => discoverPublicAssets(projectRoot)
        );
        const publicPaths = new Set([
            ...previousPublicAssetPaths,
            ...assets.map((asset) => asset.publicPath)
        ]);
        await startupProfile.measureAsync(
            'remove_stale_public_assets',
            () => removePublicAssetOutputs({ outDir, publicPaths })
        );
    }

    async function runBundlerWithCachedEnvelopes(
        startupProfile,
        activeLogger,
        showBundlerInfo,
        bundlerOptions = {}
    ) {
        const orderedEnvelopes = bundlerOptions.envelopesOverride
            || orderEnvelopes(pageManifestEntries(), resolvedPagesDir, state.envelopeByFile);
        if (!orderedEnvelopes) {
            throw new Error('Dev rebuild cache is incomplete; full rebuild required.');
        }

        await clearPublicAssetOutputs(startupProfile);
        if (orderedEnvelopes.length === 0) {
            // Resource-only projects have no page bundle. Discard metadata from a previous page build.
            await pruneRetiredBundleFiles(outDir, previousBundleFiles, new Set());
            previousBundleFiles = new Set();
            await rm(join(outDir, 'assets', 'router-manifest.json'), { force: true });
            await writeSsrBindingPlans(outDir, []);
            return { assets: await collectAssets(outDir), envelopeCount: 0 };
        }

        await startupProfile.measureAsync(
            'run_bundler',
            () => runBundler(
                orderedEnvelopes,
                outDir,
                projectRoot,
                activeLogger,
                showBundlerInfo,
                bundlerBin,
                {
                    routeCheck: routeCheckEnabled,
                    basePath,
                    devStableAssets: true,
                    rebuildStrategy: bundlerOptions.rebuildStrategy || 'full',
                    changedRoutes: bundlerOptions.changedRoutes || [],
                    fastPath: bundlerOptions.fastPath === true,
                    globalGraphHash: bundlerOptions.globalGraphHash || ''
                }
            ),
            { envelopes: orderedEnvelopes.length }
        );
        await startupProfile.measureAsync(
            'inject_image_materialization_manifest',
            async () => {
                await injectImageMaterializationIntoRouterManifest(outDir, orderedEnvelopes);
                const bundleFiles = await collectBundleFiles(outDir);
                await pruneRetiredBundleFiles(outDir, previousBundleFiles, bundleFiles);
                previousBundleFiles = bundleFiles;
                const allPages = bundlerOptions.fastPath
                    ? orderEnvelopes(pageManifestEntries(), resolvedPagesDir, state.envelopeByFile)
                    : orderedEnvelopes;
                await writeSsrBindingPlans(outDir, allPages || orderedEnvelopes);
            },
            { envelopes: orderedEnvelopes.length }
        );
        await startupProfile.measureAsync(
            'rewrite_soft_navigation_base_path',
            () => rewriteSoftNavigationHrefBasePathInHtmlFiles(outDir, basePath)
        );
        const assets = await startupProfile.measureAsync('collect_assets', () => collectAssets(outDir));
        return { assets, envelopeCount: orderedEnvelopes.length };
    }

    async function runFullBuild(activeLogger, showBundlerInfo) {
        const startupProfile = createStartupProfiler('cli-build');
        const compilerTotals = createCompilerTotals();

        await maybeRunVersionCheck({
            state,
            startupProfile,
            projectRoot,
            logger: activeLogger,
            bundlerBin
        });

        state.registry = startupProfile.measureSync('build_component_registry', () => buildComponentRegistry(srcDir, { imageComponentPath: imagePackage.componentPath }));
        state.manifest = await startupProfile.measureAsync('generate_manifest', () => generateManifest(resolvedPagesDir));
        const pageManifest = pageManifestEntries();
        await startupProfile.measureAsync('ensure_zenith_type_declarations', () => ensureZenithTypeDeclarations({
            manifest: pageManifest,
            pagesDir: resolvedPagesDir
        }));

        state.pageLoopCaches = createPageLoopCaches();
        const emitCompilerWarning = buildCompilerWarningEmitter(activeLogger);
        const { envelopes, expressionRewriteMetrics } = await buildPageEnvelopes({
            manifest: pageManifest,
            pagesDir: resolvedPagesDir,
            srcDir,
            registry: state.registry,
            compilerOpts,
            compilerBin,
            routerEnabled,
            startupProfile,
            compilerTotals,
            emitCompilerWarning,
            pageLoopCaches: state.pageLoopCaches
        });

        state.envelopeByFile = new Map(envelopes.map((entry) => [entry.file, entry]));
        state.manifestEntryByPath = toManifestEntryMap(pageManifest, resolvedPagesDir);
        state.pageOnlyFastPathSignatureByFile = new Map(
            envelopes.map((entry) => [entry.file, buildPageOnlyFastPathSignature(entry)])
        );
        state.globalGraphHash = buildGlobalGraphHash(envelopes);
        const { assets } = await runBundlerWithCachedEnvelopes(startupProfile, activeLogger, showBundlerInfo);
        await startupProfile.measureAsync(
            'write_resource_manifest',
            () => writeResourceRouteManifest(outDir, state.manifest, basePath)
        );
        await syncImageState(startupProfile);
        await syncPublicAssets(startupProfile);

        startupProfile.emit('build_complete', {
            pages: pageManifest.length,
            assets: assets.length,
            compilerTotals,
            expressionRewriteMetrics,
            strategy: 'full'
        });

        state.hasSuccessfulBuild = true;
        return { pages: pageManifest.length, assets, strategy: 'full' };
    }

    async function runBundleOnlyBuild(activeLogger, showBundlerInfo) {
        const startupProfile = createStartupProfiler('cli-build');
        const compilerTotals = createCompilerTotals();
        const expressionRewriteMetrics = createExpressionRewriteMetrics();
        const { assets } = await runBundlerWithCachedEnvelopes(
            startupProfile,
            activeLogger,
            showBundlerInfo,
            { rebuildStrategy: 'bundle-only' }
        );
        await syncImageState(startupProfile);
        await syncPublicAssets(startupProfile);

        startupProfile.emit('build_complete', {
            pages: pageManifestEntries().length,
            assets: assets.length,
            compilerTotals,
            expressionRewriteMetrics,
            strategy: 'bundle-only'
        });

        return { pages: state.manifest.length, assets, strategy: 'bundle-only' };
    }

    async function runPageOnlyBuild(entries, activeLogger, showBundlerInfo) {
        const startupProfile = createStartupProfiler('cli-build');
        const compilerTotals = createCompilerTotals();
        const emitCompilerWarning = buildCompilerWarningEmitter(activeLogger);
        const { envelopes, expressionRewriteMetrics } = await buildPageEnvelopes({
            manifest: entries,
            pagesDir: resolvedPagesDir,
            srcDir,
            registry: state.registry,
            compilerOpts,
            compilerBin,
            routerEnabled,
            startupProfile,
            compilerTotals,
            emitCompilerWarning,
            pageLoopCaches: state.pageLoopCaches
        });

        const previousFastPathSignatures = new Map(state.pageOnlyFastPathSignatureByFile);
        const canUseFastPath = entries.every((entry, index) => {
            const previous = previousFastPathSignatures.get(resolve(resolvedPagesDir, entry.file));
            const next = buildPageOnlyFastPathSignature(envelopes[index]);
            return typeof previous === 'string' && previous === next;
        });

        for (const envelope of envelopes) {
            state.envelopeByFile.set(envelope.file, envelope);
            state.pageOnlyFastPathSignatureByFile.set(
                envelope.file,
                buildPageOnlyFastPathSignature(envelope)
            );
        }
        const orderedEnvelopes = orderEnvelopes(pageManifestEntries(), resolvedPagesDir, state.envelopeByFile);
        if (!orderedEnvelopes || orderedEnvelopes.length === 0) {
            throw new Error('Dev rebuild cache is incomplete; full rebuild required.');
        }
        state.globalGraphHash = buildGlobalGraphHash(orderedEnvelopes);

        const { assets } = await runBundlerWithCachedEnvelopes(
            startupProfile,
            activeLogger,
            showBundlerInfo,
            {
                rebuildStrategy: 'page-only',
                changedRoutes: entries.map((entry) => entry.path),
                fastPath: canUseFastPath,
                envelopesOverride: canUseFastPath ? envelopes : orderedEnvelopes,
                globalGraphHash: canUseFastPath ? state.globalGraphHash : ''
            }
        );
        await syncImageState(startupProfile);
        await syncPublicAssets(startupProfile);
        startupProfile.emit('build_complete', {
            pages: pageManifestEntries().length,
            assets: assets.length,
            compilerTotals,
            expressionRewriteMetrics,
            strategy: 'page-only',
            rebuiltPages: entries.length
        });

        return { pages: pageManifestEntries().length, assets, strategy: 'page-only', rebuiltPages: entries.length };
    }

    return {
        async build(buildOptions = {}) {
            const nextImagePackage = await prepareProjectImages(projectRoot, srcDir);
            if (imagePackage?.componentPath !== nextImagePackage.componentPath) state.hasSuccessfulBuild = false;
            const imageNotice = nextImagePackage.notice !== imagePackage?.notice ? nextImagePackage.notice : null;
            imagePackage = nextImagePackage;
            const activeLogger = buildOptions.logger || logger;
            if (imageNotice) activeLogger?.info?.(imageNotice);
            const showBundlerInfo = buildOptions.showBundlerInfo !== false;
            const changedFiles = Array.isArray(buildOptions.changedFiles)
                ? [...new Set(buildOptions.changedFiles.map((entry) => resolve(String(entry))))]
                : [];

            if (!state.hasSuccessfulBuild || changedFiles.length === 0) {
                return runFullBuild(activeLogger, showBundlerInfo);
            }

            if (isCssOnlyChange(changedFiles)) {
                return runBundleOnlyBuild(activeLogger, showBundlerInfo);
            }

            const pageOnlyEntries = selectPageOnlyEntries(
                changedFiles,
                resolvedPagesDir,
                state.manifestEntryByPath
            );
            if (pageOnlyEntries.length > 0) {
                return runPageOnlyBuild(pageOnlyEntries, activeLogger, showBundlerInfo);
            }

            return runFullBuild(activeLogger, showBundlerInfo);
        },
        getImageRuntimePayload() {
            return state.imageRuntimePayload;
        },
        /** Image API resolved by the latest build(); no per-request rescan. */
        async getImageApi() {
            return (imagePackage || await prepareProjectImages(projectRoot, srcDir)).api;
        },
        getPublicAssetPaths() {
            return previousPublicAssetPaths;
        }
    };
}
