import { materializePassiveBindings } from '../dist/server-runtime/passive-html.js';

const marker = { selector: '[data-zx-unsafeHTML="7"]' };
const host = '<article data-zx-unsafeHTML="7"></article>';
const render = (html, value) => materializePassiveBindings(html, [{ marker, value }]);

test('fills an empty article with parsed document content and preserves the rest of the shell', () => {
    const fragment = '<h2 id="setup">Setup</h2><p><a href="/docs/getting-started">Read &amp; build</a></p><pre><code>&lt;main&gt;</code></pre>';
    const shell = '<!doctype html><main>' + host + '</main>';
    expect(render(shell, fragment)).toBe(shell.replace('</article>', fragment + '</article>'));
});

test('does not interpret lookalike compiler markers in comments, templates or script text', () => {
    const shell = '<!--' + host + '--><template>' + host + '</template><script type="application/json">' + JSON.stringify(host) + '</script>' + host;
    expect(render(shell, '<p>Guide</p>')).toBe(shell.slice(0, -host.length) + host.replace('</article>', '<p>Guide</p></article>'));
});

test('leaves unsupported markup, authored children and framework attributes for hydration', () => {
    for (const value of ['<form><p>Form</p></form>', '<p data-zx-ref="8">Scoped</p>',
        '<a href="custom:help">Open the app</a>', '<button>Submit</button>', '<svg><title>Logo</title></svg>']) {
        expect(render(host, value)).toBe(host);
    }
    const fallback = host.replace('</article>', '<p>Authored content</p></article>');
    expect(render(fallback, '<p>Other</p>')).toBe(fallback);
});

test('keeps fragment serialization inside its host and handles multiple distinct markers', () => {
    const second = '<article data-zx-unsafeHTML="8"></article>';
    const result = materializePassiveBindings(host + second, [
        { marker, value: 'First &amp; &lt;second&gt;' },
        { marker: { selector: '[data-zx-unsafeHTML="8"]' }, value: '<p>Second</p>' },
    ]);
    expect(result).toContain('>First &amp; &lt;second&gt;</article>');
    expect(result).toContain('><p>Second</p></article>');
});
