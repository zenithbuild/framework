use zenith_compiler::compiler::compile_structured_with_source;

#[test]
fn imported_bindings_are_local_to_the_source_and_lexical_scope() {
    let source = r#"<script lang="ts">
import initial, { title, subtitle as description, type Info } from './labels'
import * as labels from './more'
const result = () => ({ title, description, initial, all: labels })
function shadow(title: string) { return title }
</script><p>{title}</p>"#;
    let first = compile_structured_with_source(source, "src/a/Item.zen").unwrap();
    let second = compile_structured_with_source(source, "src/b/Item.zen").unwrap();
    assert!(first
        .hoisted
        .state
        .iter()
        .any(|item| item.key.ends_with("_title")));
    assert!(!first
        .hoisted
        .state
        .iter()
        .any(|item| item.key.ends_with("_labels")));
    let a = &first.hoisted.imports[0];
    let b = &second.hoisted.imports[0];
    assert_ne!(a, b);
    assert!(a.contains("title as __") && a.contains("subtitle as __") && a.contains("type Info"));
    let code = first.hoisted.code.join("\n");
    assert!(code.contains("title: __") && code.contains("description: __"));
    assert!(code.contains("(title: string) { return title }"));
    assert!(first.expressions[0].contains("__") && first.expressions[0].ends_with("title"));
}
