import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

// Generated Node and hosted output can run independently of the build project's
// node_modules. Include the parser and the licenses of its bundled dependencies.
const require = createRequire(import.meta.url);
const parserEntry = require.resolve('parse5');
const entitiesEntry = createRequire(parserEntry).resolve('entities/decode');
const licenses = await Promise.all([parserEntry, entitiesEntry].map(entry =>
    readFile(join(dirname(entry), '../../LICENSE'), 'utf8')
));
const result = await Bun.build({
    entrypoints: ['src/server-runtime/passive-html.js'],
    outdir: 'dist/server-runtime',
    target: 'node',
    format: 'esm',
    footer: '\n/*!\n' + licenses.join('\n\n') + '\n*/',
});
if (!result.success) {
    for (const message of result.logs) console.error(message);
    process.exitCode = 1;
}
