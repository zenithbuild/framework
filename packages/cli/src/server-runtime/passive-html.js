import { parse, parseFragment, serialize } from 'parse5';

const htmlNamespace = 'http://www.w3.org/1999/xhtml';
const prose = new Set('a blockquote br button code del em figcaption figure h1 h2 h3 h4 h5 h6 hr img li ol p pre span strong table tbody td th thead tr ul'.split(' '));

function allowedAttribute(tag, { name, value, namespace }) {
    if (namespace) return false;
    if (name === 'href' && tag === 'a' || name === 'src' && tag === 'img') {
        if (!value || /[\\\u0000-\u001f\u007f]/.test(value) || value.trim().startsWith('//')) return false;
        try {
            const { protocol } = new URL(value, 'https://example.invalid/');
            return protocol === 'https:' || protocol === 'http:' || tag === 'a' && protocol === 'mailto:';
        } catch {
            return false;
        }
    }
    if (name === 'class' || name === 'title' || name === 'aria-label') return true;
    if (name === 'id') return /^h[1-6]$/.test(tag) && /^[a-z0-9][a-z0-9_-]*$/.test(value);
    if (name === 'type' && tag === 'button') return value === 'button';
    if (tag === 'img' && name === 'alt') return true;
    if (tag === 'img' && name === 'loading') return value === 'lazy' || value === 'eager';
    if (name === 'start' && tag === 'ol' || tag === 'img' && (name === 'width' || name === 'height')) return /^\d+$/.test(value);
    return /^data-(?!zen|zx)[a-z][a-z0-9-]*$/.test(name);
}

// Validate the parsed tree before serializing. Browser-only markup keeps its
// existing hydration behavior. Serialized text and attributes stay in HTML context.
function passiveContent(host, value) {
    const fragment = parseFragment(host, value);
    const pending = fragment.childNodes.map(node => ({ node, depth: 1 }));
    while (pending.length) {
        const { node, depth } = pending.pop();
        if (depth > 128) return ''; // Bound the depth passed to the recursive HTML serializer.
        if (node.nodeName === '#text') continue;
        if (node.namespaceURI !== htmlNamespace || !prose.has(node.tagName)) return '';
        if (!node.attrs.every(attr => allowedAttribute(node.tagName, attr))) return '';
        if (node.tagName === 'button' && !node.attrs.some(attr => attr.name === 'type')) return '';
        for (const child of node.childNodes) pending.push({ node: child, depth: depth + 1 });
    }
    return serialize(fragment);
}

export function materializePassiveBindings(html, bindings) {
    const values = new Map();
    for (const { marker, value } of bindings) {
        // The compiler gives each unsafeHTML host its own attribute marker.
        const match = /^\[data-zx-unsafehtml=["'](\d+)["']\]$/i.exec(marker.selector);
        if (match) values.set(match[1], value);
    }
    if (!values.size || !/<article[\s>]/i.test(html)) return html;
    const document = parse(html, { sourceCodeLocationInfo: true });
    const pending = [document];
    const inserts = [];
    while (pending.length) {
        const node = pending.pop();
        for (const child of node.childNodes || []) pending.push(child);
        if (node.namespaceURI !== htmlNamespace || node.tagName !== 'article' || node.childNodes.length) continue;
        const marker = node.attrs.find(attr => attr.name === 'data-zx-unsafehtml');
        const value = marker && values.get(marker.value);
        const { startTag, endTag } = node.sourceCodeLocation || {};
        if (!value || !startTag || !endTag || startTag.endOffset !== endTag.startOffset) continue;
        const body = passiveContent(node, value);
        if (body) inserts.push({ offset: startTag.endOffset, body });
    }
    // Work from the end so offsets refer to the original shell. The shell itself
    // is never reserialized, and article content cannot introduce binding targets.
    for (const { offset, body } of inserts.sort((a, b) => b.offset - a.offset)) {
        html = html.slice(0, offset) + body + html.slice(offset);
    }
    return html;
}
