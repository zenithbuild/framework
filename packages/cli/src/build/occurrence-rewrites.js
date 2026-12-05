function addApplyMetric(applyMetrics, key, value) {
    if (!applyMetrics || typeof applyMetrics !== 'object' || !Number.isFinite(value)) {
        return;
    }
    applyMetrics[key] = (applyMetrics[key] || 0) + value;
}

function findNextExpressionIndex(expressions, bindings, raw, claimed, owners, owner) {
    for (let index = 0; index < expressions.length; index++) {
        if (claimed.has(index)) {
            continue;
        }
        const binding = bindings[index];
        if (owners && owners[index] !== owner) continue;
        if (expressions[index] === raw || binding?.literal === raw) {
            return index;
        }
    }
    return -1;
}

function findNextRefIndex(refBindings, raw, claimed, owners, owner) {
    for (let index = 0; index < refBindings.length; index++) {
        if (claimed.has(index)) {
            continue;
        }
        if (owners && owners[index] !== owner) continue;
        if (refBindings[index]?.identifier === raw) {
            return index;
        }
    }
    return -1;
}

export function applyOccurrenceRewritePlans(pageIr, occurrencePlans, resolveBindingMetadata, applyMetrics = null, ownerAt = null) {
    const expressions = Array.isArray(pageIr?.expressions) ? pageIr.expressions : [];
    const bindings = Array.isArray(pageIr?.expression_bindings) ? pageIr.expression_bindings : [];
    const refBindings = Array.isArray(pageIr?.ref_bindings) ? pageIr.ref_bindings : [];

    const expressionOwners = ownerAt && bindings.map((binding) => ownerAt(binding?.source));
    const refOwners = ownerAt && refBindings.map((binding) => ownerAt(binding?.source));
    const claimedExpressions = new Set();
    const claimedRefs = new Set();

    for (const [planIndex, plan] of occurrencePlans.entries()) {
        const owner = planIndex + 1;
        const sequence = Array.isArray(plan?.expressionSequence) ? plan.expressionSequence : [];
        for (const item of sequence) {
            if (typeof item?.raw !== 'string') {
                continue;
            }
            const expressionLookupStartedAt = performance.now();
            const found = findNextExpressionIndex(expressions, bindings, item.raw, claimedExpressions, expressionOwners, owner);
            addApplyMetric(applyMetrics, 'expressionLookupMs', performance.now() - expressionLookupStartedAt);
            if (found === -1) {
                continue;
            }
            claimedExpressions.add(found);
            const rewritten = typeof item.rewritten === 'string' && item.rewritten.length > 0
                ? item.rewritten
                : item.raw;
            expressions[found] = rewritten;
            const binding = bindings[found];
            if (binding && typeof binding === 'object') {
                if (binding.literal === item.raw) {
                    binding.literal = rewritten;
                }
                if (binding.compiled_expr === item.raw) {
                    binding.compiled_expr = rewritten;
                }
                const bindingResolutionStartedAt = performance.now();
                const resolved = resolveBindingMetadata(plan.rewrite, item.binding);
                addApplyMetric(applyMetrics, 'bindingResolutionMs', performance.now() - bindingResolutionStartedAt);
                if (resolved) {
                    if (resolved.compiled_expr === null) {
                        binding.compiled_expr = null;
                    } else if (typeof resolved.compiled_expr === 'string' && resolved.compiled_expr.includes('signalMap.get(')) {
                        binding.compiled_expr = resolved.compiled_expr;
                    }
                    binding.signal_index = resolved.signal_index;
                    binding.signal_indices = resolved.signal_indices;
                    binding.state_index = resolved.state_index;
                    binding.component_instance = resolved.component_instance;
                    binding.component_binding = resolved.component_binding;
                    binding.scoped_data_key = resolved.scoped_data_key;
                }
            }
        }

        const refSequence = Array.isArray(plan?.refSequence) ? plan.refSequence : [];
        for (const refItem of refSequence) {
            if (typeof refItem?.raw !== 'string' || typeof refItem?.rewritten !== 'string') {
                continue;
            }
            const refLookupStartedAt = performance.now();
            const found = findNextRefIndex(refBindings, refItem.raw, claimedRefs, refOwners, owner);
            addApplyMetric(applyMetrics, 'refLookupMs', performance.now() - refLookupStartedAt);
            if (found === -1) {
                continue;
            }
            claimedRefs.add(found);
            refBindings[found].identifier = refItem.rewritten;
        }
    }
}
