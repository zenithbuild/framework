import { _applyMarkerValue } from '../dist/render.js';

function render(node, attr, value) {
    _applyMarkerValue([node], { kind: 'attr', index: 0, attr }, value);
}

describe('controlled form bindings after native edits', () => {
    test.each(['input', 'textarea', 'select'])('%s follows a parent reset', (tag) => {
        const element = document.createElement(tag);
        if (tag === 'select') element.innerHTML = '<option>original</option><option>edited</option>';
        render(element, 'value', 'original');
        element.value = 'edited';
        render(element, 'value', 'original');
        expect(element.value).toBe('original');
        render(element, 'value', null);
        expect(element.value).toBe('');
    });

    test.each([['input', 'checked'], ['option', 'selected']])('%s reconciles %s after interaction', (tag, key) => {
        const element = document.createElement(tag);
        if (tag === 'input') element.type = 'checkbox';
        render(element, key, true);
        element[key] = false;
        render(element, key, true);
        expect(element[key]).toBe(true);
        render(element, key, false);
        expect(element[key]).toBe(false);
        expect(element.hasAttribute(key)).toBe(false);
    });

    test('an unchanged controlled value keeps the text selection', () => {
        const input = document.createElement('input');
        render(input, 'value', 'abcdef');
        input.setSelectionRange(1, 3);
        render(input, 'value', 'abcdef');
        expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3]);
    });
});
