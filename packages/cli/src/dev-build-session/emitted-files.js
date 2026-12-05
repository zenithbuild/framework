import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { removePublicAssetOutputs } from '../public-assets.js';

export async function collectBundleFiles(outDir) {
    const [bundle, router] = await Promise.all([
        readFile(join(outDir, 'manifest.json'), 'utf8').then(JSON.parse),
        readFile(join(outDir, 'assets/router-manifest.json'), 'utf8').then(JSON.parse)
    ]);
    const paths = new Set(['manifest.json', 'assets/router-manifest.json']);
    const base = String(bundle.base_path || '/').replace(/\/$/, '');
    function add(path) {
        if (typeof path !== 'string') return;
        const local = (base && path.startsWith(base + '/') ? path.slice(base.length) : path).replace(/^\/+/, '');
        if (!local || local.includes('\\') || local.split('/').includes('..')) return;
        paths.add(local);
    }
    for (const asset of [bundle.entry, bundle.router, bundle.core, bundle.css, bundle.vendor, ...Object.values(bundle.chunks || {})]) add(asset);
    for (const route of router.routes || []) {
        add(route.output);
        add(route.page_asset);
    }
    return paths;
}

export async function pruneRetiredBundleFiles(outDir, previous, current) {
    const retired = [...previous].filter((path) => !current.has(path));
    if (retired.length) await removePublicAssetOutputs({ outDir, publicPaths: retired });
}
