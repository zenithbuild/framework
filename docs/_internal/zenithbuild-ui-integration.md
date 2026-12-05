# ZenithBuild-Ui framework integration

The UI library is in design. Its components can target the framework behavior exercised by the 0.9.0-rc.2 candidate. The fixture in `apps/integration-tests/fixtures/packaged-components` is a compiler test.

## Package and consumer

A library can include its `.zen` source files and relative client helpers in its npm tarball. Expose each public component through a package export such as `"./Field.zen": "./src/Field.zen"`. An app imports the default export in its client script and uses that local name in markup. The component may import private siblings using relative paths. A helper imported from a package component resolves within that package. Slot content retains the imports and reactivity of its author.

For a controlled field, bind the parent value and pass a function prop for edits. Destructure the props inside the component script before binding them in markup. Changes to a bound form value, selection, or checked state reconcile the live control after native interaction. For an uncontrolled field, initialize its own state from the default value. Preserve native element semantics, accessible names, and keyboard events. Package consumers using Tailwind must include the library source in their Tailwind content scan if they depend on utility classes from its templates.

## Qualification

Run `node scripts/smoke-cross-os.mjs --packed --browser` after the framework build. Install the site's locked Playwright and Chromium for the browser step. This command packs a separate component library and the framework, installs them into independent consumer roots, parses the generated scripts, compares public artifact hashes, and exercises keyboard activation, nested slots, and independent controlled field resets.

Before shipping a composite such as Dialog, Combobox, or Tabs, qualify its implemented keyboard behavior, focus transfer and restoration, accessible relationships, and mobile layout against its approved Figma states. The framework fixture covers integration mechanics. Each design still needs component-level acceptance after implementation is approved.
