import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fixtures = fileURLToPath(new URL('../apps/integration-tests/fixtures/packaged-components/', import.meta.url));

function run(command, args, cwd, env) {
    const result = spawnSync(command, args, { cwd, env, encoding: 'utf8' });
    assert.equal(result.status, 0, [result.stdout, result.stderr, result.error].filter(Boolean).join('\n'));
    return result.stdout;
}

export function packComponentFixture(npmCli, scratch) {
    const output = run(process.execPath, [npmCli, 'pack', '--json', '--ignore-scripts', '--pack-destination', scratch], join(fixtures, 'library'));
    return 'file:../' + JSON.parse(output)[0].filename;
}

export function installComponentFixture(consumer) {
    cpSync(join(fixtures, 'app/src'), join(consumer, 'src'), { recursive: true });
}

function publicHashes(dist, env) {
    const hashes = {};
    for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
        if (!file.isFile()) continue;
        const full = join(file.parentPath, file.name);
        if (extname(full) === '.js') run(process.execPath, ['--check', full], dist, env);
        hashes[full.slice(dist.length + 1).split(sep).join('/')] = createHash('sha256').update(readFileSync(full)).digest('hex');
    }
    return hashes;
}

export async function verifyPackedComponents(consumer, scratch, env, browserRequested) {
    const relocated = join(scratch, 'relocated');
    mkdirSync(relocated);
    for (const file of ['package.json', 'bun.lock', 'src']) {
        cpSync(join(consumer, file), join(relocated, file), { recursive: true });
    }
    run(process.platform === 'win32' ? 'bun.exe' : 'bun', ['install', '--frozen-lockfile'], relocated, env);
    run(process.execPath, ['node_modules/@zenithbuild/cli/dist/index.js', 'build'], relocated, env);
    const hashes = publicHashes(join(consumer, 'dist'), env);
    assert.deepEqual(publicHashes(join(relocated, 'dist'), env), hashes, 'Public artifact hashes must survive relocation');
    const html = readFileSync(join(relocated, 'dist/index.html'), 'utf8');
    assert.match(html, /Package dependency/);
    assert.doesNotMatch(html, /<(Outer|Inner|Nested|Field)\b/);
    if (browserRequested) await verifyComponentInteractions(join(relocated, 'dist'));
    console.log(`Verified packaged component imports and ${Object.keys(hashes).length} identical public artifacts across roots`);
}

export async function verifyComponentInteractions(dist) {
    const require = createRequire(new URL('../site/package.json', import.meta.url));
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const server = createServer((request, response) => {
        const pathname = new URL(request.url, 'http://localhost').pathname;
        const file = resolve(dist, '.' + (pathname === '/' ? '/index.html' : pathname));
        if (!file.startsWith(resolve(dist) + sep)) return response.writeHead(404).end();
        try {
            const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
            response.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
            response.end(readFileSync(file));
        } catch { response.writeHead(404).end(); }
    });
    try {
        await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto('http://127.0.0.1:' + server.address().port);
        for (const [name, expected] of [['First', 'Package'], ['Local', 'App'], ['Second', 'Package labels']]) {
            const button = page.getByRole('button', { name, exact: true }).first();
            if (name === 'Local') await button.press('Enter');
            else await button.click();
            const output = button.locator('..').locator(':scope > output');
            assert.equal(await output.textContent(), expected, errors.join('\n') || name);
        }
        const repeated = page.getByRole('button', { name: 'First', exact: true }).nth(1);
        const repeatedOutput = repeated.locator('..').locator(':scope > output');
        assert.equal(await repeatedOutput.textContent(), 'waiting');
        await repeated.click();
        assert.equal(await repeatedOutput.textContent(), 'Package');
        const fields = page.getByRole('textbox');
        assert.equal(await fields.count(), 2);
        const field = fields.first();
        await fields.nth(1).fill('independent');
        await field.fill('edited');
        assert.equal(await page.locator('#current-value').textContent(), 'edited');
        assert.equal(await page.locator('#parent-value').textContent(), 'edited');
        assert.equal(await page.locator('#slot-value').textContent(), 'edited');
        await page.getByRole('button', { name: 'Reset' }).click();
        assert.equal(await field.inputValue(), 'original');
        assert.equal(await fields.nth(1).inputValue(), 'independent');
        assert.equal(await page.locator('#current-value').textContent(), 'original');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        server.close();
    }
}
