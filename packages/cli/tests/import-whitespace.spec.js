import { SourceTextModule } from 'node:vm';
import { expect, test } from '@jest/globals';
import { normalizeHoistedSourcePayload } from '../dist/build/page-ir-normalization.js';

const simpleImport = 'import { marker } from "./labels"';
const literal = '"A  B"';

test.each([
    ['semicolonless import', simpleImport, literal, 'A  B'],
    ['terminated import', `${simpleImport};`, literal, 'A  B'],
    ['multiline import and line comment', [
        'import {',
        '    marker',
        '} from "./labels"',
        '// Keep this comment separate from the following export.'
    ].join('\n'), literal, 'A  B'],
    ['template literal after an import', simpleImport, '`A  ${marker}`', 'A  kept']
])('preserves module values for a %s', async (_name, importSource, expression, expected) => {
    const source = [
        importSource,
        `export const label = ${expression};`,
        'export const linked = marker;'
    ].join('\n');
    const pageIr = { modules: [{ id: 'labels-consumer.ts', source }] };

    normalizeHoistedSourcePayload(pageIr);

    const helper = new SourceTextModule('export const marker = "kept";');
    const output = new SourceTextModule(pageIr.modules[0].source);
    await output.link((specifier) => {
        expect(specifier).toBe('./labels');
        return helper;
    });
    await output.evaluate();

    expect(output.namespace.linked).toBe('kept');
    expect(output.namespace.label).toBe(expected);
});
