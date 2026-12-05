import { join } from 'node:path';
import { materializeSsrBindings } from '../server-runtime/ssr-bindings.js';
import { injectSsrPayload } from '../preview/payload.js';

export async function renderDevPage({ html, resolved, ssrPayload, outDir, getImageApi, buildSession, imageRuntimeTag }) {
    if (resolved.matched) {
        const entries = resolved.route?.image_materialization;
        html = await (await getImageApi()).materializeImageMarkup({
            html, payload: buildSession.getImageRuntimePayload(), imageMaterialization: Array.isArray(entries) ? entries : [],
        });
    }
    if (ssrPayload) {
        html = await materializeSsrBindings({
            html, payload: ssrPayload, params: resolved.params, routePath: resolved.route.path,
            planPath: join(outDir, '_zenith', 'ssr-bindings.json'),
        });
        html = injectSsrPayload(html, ssrPayload);
    }
    if (!imageRuntimeTag.test(html)) {
        html = (await getImageApi()).injectImageRuntimePayload(html, buildSession.getImageRuntimePayload());
    }
    return html;
}
