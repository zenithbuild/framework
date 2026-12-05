use std::collections::BTreeSet;
use tree_sitter::Node;

use crate::expression_scope::{
    analyze_scoped_expression, apply_rewrites, node_text, ReplacementEdit,
};
use crate::script::{HoistedBinding, HoistedBindingKind, HoistedOutput, HoistedScript};

/// Give each module's local imports their own lexical names before scripts share a page.
pub(crate) fn scoped_imports(
    root: Node<'_>,
    source: &str,
    prefix: &str,
) -> (Vec<String>, Vec<HoistedBinding>, Vec<ReplacementEdit>) {
    let mut imports = Vec::new();
    let mut bindings = Vec::new();
    let mut edits = Vec::new();
    let mut cursor = root.walk();
    for statement in root
        .named_children(&mut cursor)
        .filter(|n| n.kind() == "import_statement")
    {
        let text = node_text(statement, source);
        let mut local_edits = Vec::new();
        let target = statement
            .child_by_field_name("source")
            .map(|n| node_text(n, source).trim_matches(['\'', '"']))
            .unwrap_or("");
        let mut children = statement.walk();
        if !has_type_keyword(statement) && !target.ends_with(".zen") && !target.ends_with(".css") {
            if let Some(clause) = statement
                .named_children(&mut children)
                .find(|n| n.kind() == "import_clause")
            {
                for (local, shorthand) in import_locals(clause) {
                    let original = node_text(local, source).to_string();
                    let renamed = format!("{prefix}{original}");
                    let replacement = if shorthand {
                        format!("{original} as {renamed}")
                    } else {
                        renamed.clone()
                    };
                    local_edits.push(ReplacementEdit {
                        start: local.start_byte() - statement.start_byte(),
                        end: local.end_byte() - statement.start_byte(),
                        text: replacement,
                    });
                    bindings.push(HoistedBinding {
                        original,
                        renamed,
                        kind: HoistedBindingKind::Import,
                    });
                }
            }
        }
        let declaration = apply_rewrites(text, &local_edits);
        if declaration != text {
            edits.push(ReplacementEdit {
                start: statement.start_byte(),
                end: statement.end_byte(),
                text: declaration.clone(),
            });
        }
        imports.push(declaration);
    }
    (imports, bindings, edits)
}

fn has_type_keyword(node: Node<'_>) -> bool {
    let mut cursor = node.walk();
    let found = node.children(&mut cursor).any(|n| n.kind() == "type");
    found
}

fn import_locals(clause: Node<'_>) -> Vec<(Node<'_>, bool)> {
    let mut locals = Vec::new();
    let mut cursor = clause.walk();
    for child in clause.named_children(&mut cursor) {
        match child.kind() {
            "identifier" => locals.push((child, false)),
            "namespace_import" => {
                let mut sub = child.walk();
                if let Some(name) = child
                    .named_children(&mut sub)
                    .find(|n| n.kind() == "identifier")
                {
                    locals.push((name, false));
                };
            }
            "named_imports" => {
                let mut sub = child.walk();
                for spec in child
                    .named_children(&mut sub)
                    .filter(|n| n.kind() == "import_specifier")
                {
                    if has_type_keyword(spec) {
                        continue;
                    }
                    if let Some(alias) = spec.child_by_field_name("alias") {
                        locals.push((alias, false));
                    } else if let Some(name) = spec.child_by_field_name("name") {
                        locals.push((name, true));
                    }
                }
            }
            _ => {}
        }
    }
    locals
}

/// Script-only imports stay lexical. Only markup dependencies belong in hydration state.
pub(crate) fn retain_markup_imports(
    hoisted: &mut HoistedOutput,
    scripts: &[HoistedScript],
    expressions: &[String],
) {
    let imports: BTreeSet<&str> = scripts
        .iter()
        .flat_map(|script| &script.bindings)
        .filter(|binding| binding.kind == HoistedBindingKind::Import)
        .map(|binding| binding.renamed.as_str())
        .collect();
    if imports.is_empty() {
        return;
    }
    let mut used = BTreeSet::new();
    for expression in expressions {
        if imports.iter().any(|key| expression.contains(*key)) {
            used.extend(
                analyze_scoped_expression(expression, &Default::default()).free_identifiers,
            );
        }
    }
    hoisted
        .state_bindings
        .retain(|binding| !imports.contains(binding.key.as_str()) || used.contains(&binding.key));
}
