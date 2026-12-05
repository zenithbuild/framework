export function findScriptBlocks(source) {
    const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
    const blocks = [];
    for (const match of String(source || '').matchAll(scriptRe)) {
        blocks.push({
            attrs: String(match[1] || ''),
            body: String(match[2] || ''),
            full: String(match[0] || ''),
            index: typeof match.index === 'number' ? match.index : -1
        });
    }
    return blocks;
}

export function partitionScriptBlocks(source) {
    const serverBlocks = [];
    const clientBlocks = [];
    for (const block of findScriptBlocks(source)) {
        if (/\bserver\b/i.test(block.attrs)) {
            serverBlocks.push({ attrs: block.attrs, body: block.body });
        } else {
            clientBlocks.push({ attrs: block.attrs, body: block.body });
        }
    }
    return { serverBlocks, clientBlocks };
}
