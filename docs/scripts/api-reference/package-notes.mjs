export const packageNotes = {
    core: {
        description: 'Configure projects, resolve file routes and check framework contracts.',
        guide: ['CLI contract', '/docs/cli-contract'],
        usage: 'Install this package in an application. It supplies the `zenith` executable and pins the CLI, compiler, bundler, runtime and router to the same version. Use the Node config entry only in tooling that reads files.',
    },
    cli: {
        description: 'Run the development server, build a project and preview its deployment output.',
        guide: ['Build and Preview', '/docs/getting-started/build-and-preview'],
        usage: 'Run the `zenith` executable supplied by core. Use `zenith dev` for the rebuild loop, `zenith build` to emit the configured target and `zenith preview` to serve that build. Dev and preview accept a port or `--port <number>`. Use `--help` or `--version` for local help. `zenith plugin list`, `plugin search <term>`, `plugin info <name>` and `adapter list` inspect bundled metadata.',
    },
    runtime: {
        description: 'Manage reactive values, component lifetimes, browser access and DOM events.',
        guide: ['Primitives and Patterns', '/docs/reference/primitives-patterns'],
        usage: 'In a .zen script, use the compiler-provided primitives. Use `signal` for an identity with `get()` and `set(value)`, `ref<T>()` for a DOM node, and `zenMount` to own cleanup. The .zen declarations `state` and `ref` have compiler semantics. The module listings below describe JavaScript imports.',
    },
    router: {
        description: 'Navigate between pages, subscribe to route events and author enhanced links.',
        guide: ['ZenLink reference', '/docs/reference/zenlink'],
        usage: 'Import the default component from `@zenithbuild/router/ZenLink.zen` to render an enhanced anchor. For programmatic navigation, use the router module. Route events support transitions and other browser behavior. Keep authorization in the page’s server guard and load.',
    },
    compiler: {
        description: 'Compile a .zen file or source string using the native compiler.',
        guide: ['IR and runtime contracts', '/docs/zenith-contract'],
        usage: 'Tooling can call `compile` with a file path or supply source and its file path together. The path gives the compiler a component identity and location for diagnostics. The wrapper parses the native compiler output as JSON.',
    },
    bundler: {
        description: 'Resolve the native bundler for the current package and platform.',
        guide: ['CLI contract', '/docs/cli-contract'],
        usage: 'Applications normally run the bundler through `zenith build`. These exports let tool authors resolve the platform package or binary. The lookup functions that return a nullable path require the caller to handle an unavailable binary.',
    },
    image: {
        description: 'Build local image variants and provide image request and rendering services.',
        guide: ['Install and Compatibility', '/docs/install-compatibility'],
        usage: 'Install this optional package at the same exact version as core when the project uses Zenith image processing. Configure remote origins through `images.remotePatterns`. The root export supplies build and server integrations. The runtime subpath supplies markup helpers.',
    },
};
