import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { collectInteractiveDataBindings } from './ssr-data-paths.js';

// Preserve compiler-owned marker identity in a private sidecar. Client code is
// excluded: this plan applies only to pages whose expressions need request data.
export async function writeSsrBindingPlans(distDir, envelopes) {
    const plans = {};
    for (const envelope of envelopes) {
        const ir = envelope.ir;
        if (ir.prerender || !(ir.server_script || ir.has_scoped_server_data)) continue;
        if (envelope.router !== false || ir.hoisted?.imports?.length || ir.signals?.length || ir.hoisted?.state?.length || ir.hoisted?.code?.some((code) => String(code).trim())) {
            const projected = collectInteractiveDataBindings(ir);
            if (projected.length) plans[envelope.route] = projected;
            continue;
        }
        const bindings = new Map((ir.expression_bindings || []).map((binding) => [binding.marker_index, binding]));
        const rows = collectInteractiveDataBindings(ir).filter(({ marker }) =>
            marker.kind === 'attr' && String(marker.attr).toLowerCase() === 'unsafehtml');
        for (const marker of ir.marker_bindings || []) {
            if (!['text', 'attr'].includes(marker.kind)) continue;
            if (marker.kind === 'attr' && ['unsafehtml', 'data-zenith-image', 'style'].includes(String(marker.attr).toLowerCase())) continue;
            const binding = bindings.get(marker.index);
            if (binding?.state_index != null || binding?.signal_index != null || binding?.component_instance != null) continue;
            const expression = binding?.compiled_expr || binding?.literal || ir.expressions?.[marker.index];
            if (typeof expression !== 'string' || /\b(?:window|document|globalThis|zenWindow|zenDocument)\b|__ctx\.fragment/.test(expression)) continue;
            rows.push({ marker, expression, scopedDataKey: binding?.scoped_data_key || null });
        }
        if (rows.length) plans[envelope.route] = rows;
    }
    const dir = join(distDir, '_zenith');
    await mkdir(dir, { recursive: true });
    const temporary = join(dir, 'ssr-bindings-' + randomUUID() + '.tmp');
    try {
        await writeFile(temporary, `${JSON.stringify(plans)}\n`);
        await rename(temporary, join(dir, 'ssr-bindings.json'));
    } finally {
        await rm(temporary, { force: true });
    }
}
