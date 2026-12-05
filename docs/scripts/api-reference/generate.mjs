import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLISH_SURFACE_MATRIX, REPO_ROOT } from '../../../scripts/publish-surface-lib.mjs';
import { packageNotes } from './package-notes.mjs';

const paths = [new URL('../../package.json', import.meta.url), new URL('../../../site/package.json', import.meta.url)];
function resolveBuildDependency(specifier) {
    for (const manifest of paths) {
        try { return createRequire(manifest).resolve(specifier); } catch (error) {
            if (error.code !== 'MODULE_NOT_FOUND') throw error;
        }
    }
    throw new Error('Install the docs or site dependencies to resolve ' + specifier);
}
const ts = createRequire(import.meta.url)(resolveBuildDependency('typescript'));
const nodeTypes = join(dirname(resolveBuildDependency('@types/node/package.json')), 'index.d.ts');
const out = join(REPO_ROOT, 'docs/documentation/api');
const native = new Set(['compiler', 'bundler']);
const sort = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function findSource(pkg, subpath, target) {
    if (target.endsWith('.json')) return null;
    const relative = native.has(pkg.short) && subpath === '.' ? 'meta/index.ts' : target.replace(/^\.\/dist\//, 'src/');
    const candidates = [relative.replace(/\.js$/, '.ts'), relative];
    for (const name of candidates) {
        const file = join(REPO_ROOT, pkg.dir, name);
        if (existsSync(file)) return file;
    }
    throw new Error('Missing source for ' + pkg.name + ' ' + subpath);
}

const packages = PUBLISH_SURFACE_MATRIX.filter(row => row.stage === 'release').map(row => {
    const pkg = { ...row, short: row.dir.split('/').at(-1) };
    const manifest = JSON.parse(readFileSync(join(REPO_ROOT, pkg.dir, 'package.json'), 'utf8'));
    if (!packageNotes[pkg.short]) throw new Error('Missing API introduction for ' + pkg.name);
    return { ...pkg, version: manifest.version, entries: Object.entries(manifest.exports).map(([key, value]) => ({
        key, specifier: key === '.' ? pkg.name : pkg.name + key.slice(1), file: findSource(pkg, key, value),
    })) };
}).sort((a, b) => sort(a.short, b.short));
const entries = packages.flatMap(pkg => pkg.entries).filter(entry => entry.file && !entry.file.endsWith('.zen'));
const program = ts.createProgram([nodeTypes, ...entries.map(entry => entry.file)], {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext,
    allowJs: true, skipLibCheck: true, strictNullChecks: true, types: [],
    paths: Object.fromEntries(entries.map(entry => [entry.specifier, [entry.file]])),
});
const checker = program.getTypeChecker();

function signatureLines(module) {
    const source = program.getSourceFile(module.file);
    const symbol = checker.getSymbolAtLocation(source);
    if (!symbol) throw new Error('No module exports for ' + module.specifier);
    const lines = [];
    for (const exported of checker.getExportsOfModule(symbol).sort((a, b) => sort(a.name, b.name))) {
        const name = exported.name;
        const target = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
        const decl = target.valueDeclaration || target.declarations?.[0];
        if (!decl) throw new Error('Unresolved export ' + module.specifier + ' ' + name);
        if (name.startsWith('_')) {
            lines.push(name + '  // internal hook');
            continue;
        }
        if (!(target.flags & ts.SymbolFlags.Value)) {
            const type = ts.isTypeAliasDeclaration(decl) ? decl.type.getText().replace(/\s+/g, ' ') : null;
            lines.push(type && type.length < 140 ? 'type ' + name + ' = ' + type : 'type ' + name);
            continue;
        }
        const type = checker.getTypeOfSymbolAtLocation(target, decl);
        const signatures = type.getCallSignatures();
        if (signatures.length) {
            for (const sig of signatures) {
                const text = checker.signatureToString(sig, decl, ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope | ts.TypeFormatFlags.NoTruncation);
                lines.push(name + text);
            }
        } else {
            const text = checker.typeToString(type, decl);
            lines.push('const ' + name + ': ' + (text.startsWith('{') && text.length > 150 ? 'object' : text));
        }
    }
    return lines;
}

function componentProps(file) {
    const script = /<script\b[^>]*>([\s\S]*?)<\/script>/.exec(readFileSync(file, 'utf8'))?.[1];
    const source = ts.createSourceFile('component.ts', script || '', ts.ScriptTarget.Latest, true);
    const props = source.statements.find(node => ts.isInterfaceDeclaration(node) && node.name.text === 'Props');
    if (!props) throw new Error('No component Props in ' + file);
    return props.getText().replace(/^export /, '');
}

function render(pkg, index) {
    const { description, usage, guide } = packageNotes[pkg.short];
    const title = pkg.name + ' API';
    const sections = ['---', 'title: ' + JSON.stringify(title), 'description: ' + JSON.stringify(description),
        'version: ' + JSON.stringify(pkg.version), 'status: "canonical"', 'last_updated: "2026-12-05"',
        'tags: ["api", "reference"]', 'section: "Build and Tooling"', 'sectionOrder: 6', 'order: ' + (100 + index), '---',
        '', '# ' + title, '', 'Generated from `' + pkg.name + '@' + pkg.version + '`. Edit the package source or the reference generator to change this page.',
        '', description, '', usage, '', 'These are release-candidate exports. The v1 compatibility freeze is pending. Signatures describe the implementation. An `any` denotes an unconstrained source type. Names beginning with an underscore are internal hooks.',
        '', 'See the [' + guide[0] + '](' + guide[1] + ') for worked examples.'];
    for (const entry of pkg.entries) {
        sections.push('', '## ' + entry.specifier, '');
        if (!entry.file) sections.push('Package metadata, including the installed version.');
        else if (entry.file.endsWith('.zen')) sections.push('Default component export. Its props are', '', '```ts', componentProps(entry.file), '```');
        else sections.push('```text', ...signatureLines(entry), '```');
        if (entry.file) {
            const sourcePath = relative(REPO_ROOT, entry.file).replaceAll('\\', '/');
            sections.push('', '[Source and associated type definitions](https://github.com/zenithbuild/framework/blob/v' + pkg.version + '/' + sourcePath + ')');
        }
    }
    if (native.has(pkg.short)) {
        const platforms = PUBLISH_SURFACE_MATRIX.filter(row => row.stage === 'platform' && row.name.startsWith(pkg.name + '-'));
        sections.push('', '## Platform binaries', '', 'The wrapper selects the native executable from these packages.', '',
            ...platforms.map(row => '- `' + row.name + '`'));
    }
    return sections.join('\n') + '\n';
}

export async function generateApiReference({ check = false } = {}) {
    if (!packages.length) throw new Error('No framework packages found in the release matrix.');
    if (!check) await mkdir(out, { recursive: true });
    const current = new Set(packages.map(pkg => pkg.short + '.md'));
    for (const name of await readdir(out)) {
        if (!name.endsWith('.md') || current.has(name)) continue;
        const file = join(out, name);
        if (!(await readFile(file, 'utf8')).includes('\nGenerated from `@zenithbuild/')) continue;
        if (check) throw new Error('Retired API reference: ' + file);
        await unlink(file);
    }
    for (const [index, pkg] of packages.entries()) {
        const file = join(out, pkg.short + '.md');
        const expected = render(pkg, index);
        const existing = await readFile(file, 'utf8').catch(error => {
            if (error.code === 'ENOENT') return null;
            throw error;
        });
        if (expected === existing) continue;
        if (check) throw new Error('API reference is stale: ' + file);
        await writeFile(file, expected);
    }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    await generateApiReference({ check: process.argv.includes('--check') });
}
