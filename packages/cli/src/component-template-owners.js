// Internal delimiters exist only while expanding strings. They associate markup
// on either side of a slot with the file that authored it and never reach the compiler.
const boundary = /\x00zx:(\d+|end)\x00/g;

export function createTemplateOwners() {
    let next = 0;
    return {
        allocate: () => ++next,
        wrap: (owner, text) => '\x00zx:' + owner + '\x00' + text + '\x00zx:end\x00'
    };
}

export function readTemplateOwners(marked) {
    // Native markup spans are UTF-8 byte columns in the input after script and comment removal.
    const markup = marked.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<!--[\s\S]*?(?:-->|$)/g, '');
    const offsets = [];
    const owners = [];
    const stack = [0];
    const order = new Map([[0, 0]]);
    let from = 0;
    let bytes = 0;
    const lines = [0];
    function advance(chunk) {
        let previous = 0;
        for (let newline = chunk.indexOf('\n'); newline >= 0; newline = chunk.indexOf('\n', previous)) {
            bytes += Buffer.byteLength(chunk.slice(previous, newline + 1));
            lines.push(bytes);
            previous = newline + 1;
        }
        bytes += Buffer.byteLength(chunk.slice(previous));
    }
    for (const match of markup.matchAll(boundary)) {
        advance(markup.slice(from, match.index));
        from = match.index + match[0].length;
        if (match[1] === 'end') stack.pop();
        else {
            const id = Number(match[1]);
            if (!order.has(id)) order.set(id, order.size);
            stack.push(order.get(id));
        }
        offsets.push(bytes);
        owners.push(stack.at(-1));
    }
    advance(markup.slice(from));
    return {
        source: marked.replace(boundary, ''),
        ownerAt(source) {
            const start = source?.start;
            if (!start || lines[start.line - 1] === undefined) return null;
            const position = lines[start.line - 1] + start.column - 1;
            let low = 0;
            let high = offsets.length;
            while (low < high) {
                const middle = Math.floor((low + high) / 2);
                if (offsets[middle] <= position) low = middle + 1;
                else high = middle;
            }
            return owners[low - 1] ?? 0;
        }
    };
}
