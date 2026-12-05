import { existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { partitionScriptBlocks } from './script-blocks.js';

const load = createRequire(import.meta.url);
const ownerScopes = new WeakMap();

// Keep the installed path for linked workspaces and pnpm so emitted module IDs
// describe the dependency inside the consumer, independent of its physical checkout.
function resolveComponent(specifier, ownerPath, sourceRoot) {
    if (sourceRoot && specifier.startsWith('@/')) {
        const file = resolve(sourceRoot, specifier.slice(2));
        if (existsSync(file)) return file;
    }
    if (specifier.startsWith('.')) {
        const file = resolve(dirname(ownerPath), specifier);
        if (existsSync(file)) return file;
    } else {
        const require = createRequire(resolve(ownerPath));
        try {
            const file = require.resolve(specifier);
            const parts = specifier.split('/');
            const name = parts.slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
            for (const parent of require.resolve.paths(specifier) || []) {
                const installPath = join(parent, name);
                if (!existsSync(installPath)) continue;
                const subpath = relative(realpathSync(installPath), file);
                if (subpath !== '..' && !subpath.startsWith('..' + sep)) return join(installPath, subpath);
            }
            return file;
        } catch (error) {
            throw new Error(`Cannot resolve component "${specifier}" imported by ${ownerPath}`, { cause: error });
        }
    }
    throw new Error(`Cannot resolve component "${specifier}" imported by ${ownerPath}`);
}

export function componentScope(source, ownerPath, registry) {
    if (!source.includes('.zen')) return registry;
    let owners = ownerScopes.get(registry);
    if (!owners) {
        owners = new Map();
        ownerScopes.set(registry, owners);
    }
    const previous = owners.get(ownerPath);
    if (previous?.source === source) return previous.scope;
    let scope = registry;
    for (const { body } of partitionScriptBlocks(source).clientBlocks) {
        if (!body.includes('.zen')) continue;
        const ts = load('typescript');
        const script = ts.createSourceFile(ownerPath, body, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
        for (const statement of script.statements) {
            if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
            const specifier = statement.moduleSpecifier.text;
            const binding = statement.importClause;
            if (!specifier.endsWith('.zen') || !binding?.name || binding.isTypeOnly) continue;
            const file = resolveComponent(specifier, ownerPath, registry.sourceRoot);
            if (scope === registry) scope = new Map(registry);
            scope.set(binding.name.text, file);
        }
    }
    owners.set(ownerPath, { source, scope });
    return scope;
}
