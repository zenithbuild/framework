import { expect, jest, test } from '@jest/globals';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createDevBuildSession } from '../../packages/cli/dist/dev-build-session.js';
import { diffHashPairs, hashTree } from './helpers/fs.js';

jest.setTimeout(120000);

test('incremental builds match clean builds across component, helper, style, page, and asset edits', async () => {
    const root = await mkdtemp(join(tmpdir(), 'zenith-edits-'));
    const source = join(root, 'src');
    const pagesDir = join(source, 'pages');
    const page = '<script lang="ts">\nimport Example from "../components/Example.zen"\nimport "./styles.css"\n</script><main><Example /></main>';
    const component = '<script lang="ts">\nimport { label } from "./label"\nconst text = label\n</script><p>{text}</p>';
    async function write(name, contents) {
        const file = join(source, name);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, contents);
        return file;
    }
    try {
        await write('pages/index.zen', page);
        await write('pages/styles.css', 'main { display: block }');
        await write('components/Example.zen', component);
        await write('components/label.ts', 'export const label = "first"');
        const outDir = join(root, 'dev');
        const clean = join(root, 'fresh');
        const session = createDevBuildSession({ pagesDir, outDir });
        await session.build({ showBundlerInfo: false });
        for (const [name, contents] of [
            ['pages/index.zen', page.replace('<main>', '<main><h1>Edited</h1>')],
            ['components/label.ts', 'export const label = "second"'],
            ['components/Example.zen', component.replace('<p>', '<p class="edited">')],
            ['pages/styles.css', 'main { display: grid }'],
            ['public/sample.txt', 'asset'],
            ['pages/extra.zen', '<script lang="ts">function extra() {}</script><button on:click={extra}>Extra</button>'],
            ['pages/extra.zen', null],
            ['public/sample.txt', null]
        ]) {
            const file = join(source, name);
            if (contents === null) await rm(file);
            else await write(name, contents);
            await session.build({ changedFiles: [file], showBundlerInfo: false });
            await rm(clean, { recursive: true, force: true });
            await createDevBuildSession({ pagesDir, outDir: clean }).build({ showBundlerInfo: false });
            const diffs = diffHashPairs(await hashTree(outDir), await hashTree(clean));
            expect({ name, diffs }).toEqual({ name, diffs: [] });
        }
    } finally {
        await rm(root, { recursive: true, force: true });
    }
});
