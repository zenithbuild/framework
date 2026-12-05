import type { CompilerOptsLike } from './types.js';
export { findScriptBlocks, partitionScriptBlocks } from '../script-blocks.js';

export function serverBlockRequiresLangTs(attrs: string, compilerOpts: CompilerOptsLike = {}): boolean {
    const hasLangTs = /\blang\s*=\s*["']ts["']/i.test(attrs);
    if (hasLangTs) {
        return false;
    }
    const hasLangJs = /\blang\s*=\s*["'](?:js|javascript)["']/i.test(attrs);
    const hasAnyLang = /\blang\s*=/i.test(attrs);
    return !compilerOpts.typescriptDefault || hasLangJs || hasAnyLang;
}
