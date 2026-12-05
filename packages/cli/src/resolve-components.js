// ---------------------------------------------------------------------------
// resolve-components.js — Compile-time component expansion
// ---------------------------------------------------------------------------
// Zenith components are structural macros. This module expands PascalCase
// component tags into their template HTML at build time, so the compiler
// only ever sees standard HTML.
//
// Pipeline:
//   buildComponentRegistry() → expandComponents() → expanded source string
// ---------------------------------------------------------------------------

import { createTemplateOwners, readTemplateOwners } from './component-template-owners.js';
import { componentScope } from './component-imports.js';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findMatchingComponentClose, findNextKnownComponentTag } from './component-tag-parser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// ---------------------------------------------------------------------------
// Registry: Map<PascalCaseName, absolutePath>
// ---------------------------------------------------------------------------

// Absolute paths of framework-provided components (the @zenithbuild/image
// <Image>). Only these get framework Image materialization; a project-defined
// Image.zen is an ordinary component.
const FRAMEWORK_COMPONENT_PATHS = new Set();

export function isFrameworkComponentPath(componentPath) {
    return FRAMEWORK_COMPONENT_PATHS.has(componentPath);
}

/**
 * Walk `srcDir/components/` recursively. Return Map<PascalName, absPath>.
 * Errors on duplicate component names within the registry.
 *
 * Also scans `srcDir/layouts/` for layout components (Document Mode).
 *
 * @param {string} srcDir — absolute path to the project's `src/` directory
 * @returns {Map<string, string>}
 */
export function buildComponentRegistry(srcDir, { imageComponentPath = null } = {}) {
    /** @type {Map<string, string>} */
    const registry = Object.assign(new Map(), { sourceRoot: srcDir });

    const scanDirs = ['components', 'layouts', 'globals'];
    for (const sub of scanDirs) {
        const dir = join(srcDir, sub);
        try {
            statSync(dir);
        } catch {
            continue; // Directory doesn't exist, skip
        }
        walkDir(dir, registry);
    }

    for (const [componentName, componentPath] of (imageComponentPath ? [['Image', imageComponentPath]] : [])) {
        if (!existsSync(componentPath)) {
            continue;
        }
        // A project-defined component of the same name wins over the package one.
        if (registry.has(componentName)) {
            continue;
        }
        registry.set(componentName, componentPath);
        FRAMEWORK_COMPONENT_PATHS.add(componentPath);
    }

    return registry;
}

/**
 * @param {string} dir
 * @param {Map<string, string>} registry
 */
function walkDir(dir, registry) {
    let entries;
    try {
        entries = readdirSync(dir);
    } catch {
        return;
    }
    entries.sort();

    for (const name of entries) {
        const fullPath = join(dir, name);
        const info = statSync(fullPath);
        if (info.isDirectory()) {
            walkDir(fullPath, registry);
            continue;
        }
        if (extname(name) !== '.zen') continue;

        const componentName = basename(name, '.zen');
        // Only register PascalCase names (first char uppercase)
        if (!/^[A-Z]/.test(componentName)) continue;

        if (registry.has(componentName)) {
            throw new Error(
                `Duplicate component name "${componentName}":\n` +
                `  1) ${registry.get(componentName)}\n` +
                `  2) ${fullPath}\n` +
                `Rename one to resolve the conflict.`
            );
        }
        registry.set(componentName, fullPath);
    }
}

// ---------------------------------------------------------------------------
// Template extraction
// ---------------------------------------------------------------------------

/**
 * Strip all <script ...>...</script> and <style ...>...</style> blocks
 * from a .zen source. Return template-only markup.
 *
 * @param {string} zenSource
 * @returns {string}
 */
export function extractTemplate(zenSource) {
    // Remove <script ...>...</script> blocks (greedy matching for nested content)
    let template = zenSource;

    // Strip script blocks (handles <script>, <script lang="ts">, etc.)
    template = stripBlock(template, 'script');
    // Strip style blocks
    template = stripBlock(template, 'style');

    return template.trim();
}

/**
 * Strip a matched pair of <tag ...>...</tag> from source.
 * Handles multiple occurrences and attributes on the opening tag.
 *
 * @param {string} source
 * @param {string} tag
 * @returns {string}
 */
function stripBlock(source, tag) {
    // Use a regex that matches <tag ...>...</tag> including multiline content
    // We need a non-greedy approach for nested scenarios, but script/style
    // blocks cannot be nested in HTML, so we can match the first closing tag.
    const re = new RegExp(
        `<${tag}(?:\\s[^>]*)?>` +    // opening tag with optional attributes
        `[\\s\\S]*?` +                // content (non-greedy)
        `</${tag}>`,                   // closing tag
        'gi'
    );
    return source.replace(re, '');
}

// ---------------------------------------------------------------------------
// Document Mode detection
// ---------------------------------------------------------------------------

/**
 * Returns true if the template contains <!doctype or <html,
 * indicating it's a Document Mode component (layout wrapper).
 *
 * @param {string} template
 * @returns {boolean}
 */
export function isDocumentMode(template) {
    const lower = template.toLowerCase();
    return lower.includes('<!doctype') || lower.includes('<html');
}

// ---------------------------------------------------------------------------
// Component expansion
// ---------------------------------------------------------------------------

/**
 * Recursively expand PascalCase component tags in `source`.
 *
 * @param {string} source — page or component template source
 * @param {Map<string, string>} registry — component name → .zen file path
 * @param {string} sourceFile — source file path (for error messages)
 * @param {Set<string>} [visited] — cycle detection set
 * @returns {{ expandedSource: string, usedComponents: string[] }}
 */
export function expandComponents(source, registry, sourceFile, visited, trackOwners = false) {
    if (visited && visited.size > 0) {
        throw new Error('expandComponents() does not accept a pre-populated visited set');
    }

    const usedComponents = [];
    const owners = trackOwners ? createTemplateOwners() : null;
    const marked = expandSource(source, registry, componentScope(source, sourceFile, registry), sourceFile, [], usedComponents, owners, 0);
    const mapped = owners ? readTemplateOwners(marked) : null;
    const expandedSource = mapped ? mapped.source : marked;
    return {
        expandedSource,
        ...(mapped ? { ownerAt: mapped.ownerAt } : {}),
        usedComponents: [...new Set(usedComponents)],
    };
}

/**
 * Expand component tags recursively.
 *
 * @param {string} source
 * @param {Map<string, string>} registry
 * @param {string} sourceFile
 * @param {string[]} chain
 * @param {string[]} usedComponents
 * @returns {string}
 */
function expandSource(source, registry, scope, sourceFile, chain, usedComponents, owners, owner) {
    let output = source;
    let iterations = 0;
    let cursor = 0;
    const MAX_ITERATIONS = 10_000;

    while (iterations < MAX_ITERATIONS) {
        iterations += 1;
        const tag = findNextKnownComponentTag(output, scope, cursor);
        if (!tag) {
            return output;
        }

        let children = '';
        let replaceEnd = tag.end;

        if (!tag.selfClosing) {
            const close = findMatchingComponentClose(output, tag.name, tag.end);
            if (!close) {
                throw new Error(
                    `Unclosed component tag <${tag.name}> in ${sourceFile} at offset ${tag.start}`
                );
            }
            children = expandSource(
                output.slice(tag.end, close.contentEnd),
                registry,
                scope,
                sourceFile,
                chain,
                usedComponents, owners, owner
            );
            replaceEnd = close.tagEnd;
        }

        const replacement = expandTag(
            tag.name,
            children,
            registry,
            scope,
            sourceFile,
            chain,
            usedComponents, owners, owner
        );

        output = output.slice(0, tag.start) + replacement + output.slice(replaceEnd);
        cursor = tag.start + replacement.length;
    }

    throw new Error(
        `Component expansion exceeded ${MAX_ITERATIONS} replacements in ${sourceFile}.`
    );
}

/**
 * Expand a single component tag into its template HTML.
 *
 * @param {string} name — component name
 * @param {string} children — children content (inner HTML of the tag)
 * @param {Map<string, string>} registry
 * @param {string} sourceFile
 * @param {string[]} chain
 * @param {string[]} usedComponents
 * @returns {string}
 */
function expandTag(name, children, registry, scope, sourceFile, chain, usedComponents, owners, parentOwner) {

    const compPath = scope.get(name);
    if (!compPath) {
        throw new Error(`Unknown component "${name}" referenced in ${sourceFile}`);
    }

    // Cycle detection
    if (chain.includes(compPath)) {
        const cycle = [...chain, compPath].join(' -> ');
        throw new Error(
            `Circular component dependency detected: ${cycle}\n` +
            `File: ${sourceFile}`
        );
    }

    const compSource = readFileSync(compPath, 'utf8');
    let template = extractTemplate(compSource);
    const slotCount = countSlots(template);
    if (isDocumentMode(template) && slotCount !== 1) {
        throw new Error(
            `Document Mode component "${name}" must contain exactly one <slot />, found ${slotCount}.\nFile: ${compPath}`
        );
    }
    if (children.trim().length > 0 && slotCount === 0) {
        throw new Error(
            `Component "${name}" has children but its template has no <slot />.\nEither add <slot /> to ${compPath} or make the tag self-closing.`
        );
    }
    usedComponents.push(name);
    const inner = componentScope(compSource, compPath, registry);
    const owner = owners?.allocate();
    template = expandSource(template, registry, inner, compPath, [...chain, compPath], usedComponents, owners, owner);
    if (slotCount) template = replaceSlot(template, owners ? owners.wrap(parentOwner, children) : children);
    return owners ? owners.wrap(owner, template) : template;
}

/**
 * Count occurrences of <slot /> or <slot></slot> in template.
 * @param {string} template
 * @returns {number}
 */
function countSlots(template) {
    const matches = template.match(/<slot\s*>\s*<\/slot>|<slot\s*\/>|<slot\s*>/gi);
    return matches ? matches.length : 0;
}

/**
 * Replace <slot />, <slot/>, or <slot></slot> with replacement content.
 * @param {string} template
 * @param {string} content
 * @returns {string}
 */
function replaceSlot(template, content) {
    // Replace first occurrence of <slot /> or <slot></slot> or <slot>
    return template.replace(/<slot\s*>\s*<\/slot>|<slot\s*\/>|<slot\s*>/i, () => content);
}
