/**
 * create-zenith
 * 
 * Create a new Zenith application with interactive prompts.
 * 
 * Runtime-agnostic: works identically on Bun and Node.
 * This is the main CLI entry point - bundles to dist/cli.js
 */

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as os from 'node:os'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as brand from './branding.js'
import * as prompts from './prompts.js'
import { getUiMode } from './ui/env.js'
import { npmProjectInstallEnv } from './npm-install-env.js'
import { applyPackageFeatures, selectedTemplateFeaturePaths } from './template-features.js'
import {
    DEFAULT_TEMPLATE,
    getTemplateDefinition,
    resolveTemplateName,
    templateSelectOptions,
    type TemplateName
} from './templates.js'

export interface ProjectOptions {
    name: string
    eslint: boolean
    prettier: boolean
    pathAlias: boolean
    template: TemplateName
}

// GitHub repository info
const GITHUB_REPO = 'zenithbuild/framework'
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const AGENT_TEMPLATE_PATH = 'templates/features/agents'

function getCliVersion(): string {
    try {
        const pkgPath = path.resolve(__dirname, '..', 'package.json')
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
        return typeof pkg.version === 'string' ? pkg.version : '0.0.0'
    } catch {
        return '0.0.0'
    }
}

const VERSION = getCliVersion()

function flagEnabled(value: string | undefined): boolean {
    if (value == null) return false
    const normalized = value.trim().toLowerCase()
    return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on'
}

function resolveLocalTemplatePath(templatePath: string): string | null {
    const candidate = path.resolve(__dirname, '..', templatePath)
    return fs.existsSync(candidate) ? candidate : null
}

function copyDirectoryContents(sourceDir: string, targetDir: string): void {
    fs.mkdirSync(targetDir, { recursive: true })
    for (const entry of fs.readdirSync(sourceDir)) {
        fs.cpSync(path.join(sourceDir, entry), path.join(targetDir, entry), {
            recursive: true,
            force: true
        })
    }
}

/**
 * Detect which package manager is available
 * Returns 'bun' | 'pnpm' | 'yarn' | 'npm'
 */
function detectPackageManager(): 'bun' | 'pnpm' | 'yarn' | 'npm' {
    // Check npm_config_user_agent for the invoking package manager
    const userAgent = process.env.npm_config_user_agent || ''

    if (userAgent.includes('bun')) return 'bun'
    if (userAgent.includes('pnpm')) return 'pnpm'
    if (userAgent.includes('yarn')) return 'yarn'
    if (userAgent.includes('npm')) return 'npm'

    // Fallback: check what's available
    try {
        execSync('bun --version', { stdio: 'pipe' })
        return 'bun'
    } catch {
        try {
            execSync('pnpm --version', { stdio: 'pipe' })
            return 'pnpm'
        } catch {
            return 'npm'
        }
    }
}

/**
 * Check if git is available
 */
function hasGit(): boolean {
    try {
        execSync('git --version', { stdio: 'pipe' })
        return true
    } catch {
        return false
    }
}

/**
 * Download template from GitHub
 */
async function downloadTemplate(targetDir: string, templatePaths: string[]): Promise<void> {
    const localTemplatePaths = templatePaths.map((templatePath) => ({
        templatePath,
        localPath: resolveLocalTemplatePath(templatePath)
    }))
    const forceLocal = process.env.CREATE_ZENITH_TEMPLATE_MODE === 'local' || flagEnabled(process.env.CREATE_ZENITH_OFFLINE)
    const preferLocal = process.env.CREATE_ZENITH_PREFER_LOCAL !== '0'

    if (localTemplatePaths.every((entry) => entry.localPath) && (forceLocal || preferLocal)) {
        for (const entry of localTemplatePaths) {
            copyDirectoryContents(entry.localPath as string, targetDir)
        }
        return
    }

    if (forceLocal) {
        const missingPath = localTemplatePaths.find((entry) => !entry.localPath)?.templatePath
        throw new Error(`Local template not found: ${missingPath}`)
    }

    const tempDir = path.join(os.tmpdir(), `zenith-template-${Date.now()}`)

    try {
        if (hasGit()) {
            // Use git clone with sparse checkout for efficiency
            execSync(`git clone --depth 1 --filter=blob:none --sparse https://github.com/${GITHUB_REPO}.git "${tempDir}"`, {
                stdio: 'pipe'
            })
            const repoTemplatePaths = templatePaths.map((templatePath) => `packages/create-zenith/${templatePath}`)
            execSync(`git sparse-checkout set ${repoTemplatePaths.join(' ')}`, {
                cwd: tempDir,
                stdio: 'pipe'
            })

            for (const repoTemplatePath of repoTemplatePaths) {
                const templateSource = path.join(tempDir, repoTemplatePath)
                copyDirectoryContents(templateSource, targetDir)
            }
        } else {
            // Fallback: download tarball via curl/fetch
            const tarballUrl = `https://github.com/${GITHUB_REPO}/archive/refs/heads/main.tar.gz`
            const tarballPath = path.join(os.tmpdir(), `zenith-${Date.now()}.tar.gz`)

            // Download tarball
            execSync(`curl -sL "${tarballUrl}" -o "${tarballPath}"`, { stdio: 'pipe' })

            // Extract
            fs.mkdirSync(tempDir, { recursive: true })
            execSync(`tar -xzf "${tarballPath}" -C "${tempDir}"`, { stdio: 'pipe' })

            // Find extracted directory (usually framework-main)
            const extractedDir = fs.readdirSync(tempDir).find(f => f.startsWith('framework'))
            if (!extractedDir) {
                throw new Error('Failed to extract template from GitHub')
            }

            for (const templatePath of templatePaths) {
                const templateSource = path.join(tempDir, extractedDir, 'packages/create-zenith', templatePath)
                copyDirectoryContents(templateSource, targetDir)
            }

            // Cleanup tarball
            fs.unlinkSync(tarballPath)
        }
    } finally {
        // Cleanup temp directory
        if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true })
        }
    }
}

function readOptionOverride(name: string): boolean | undefined {
    const value = process.env[name]
    if (value == null || value.trim() === '') {
        return undefined
    }
    return flagEnabled(value)
}

function readTemplateOverride(name: string): TemplateName | undefined {
    const value = process.env[name]
    if (value == null || value.trim() === '') {
        return undefined
    }

    const templateName = resolveTemplateName(value)
    if (!templateName) {
        throw new Error(`Unsupported template "${value}". Use basic, css, or tailwind.`)
    }

    return templateName
}

/**
 * Gather all project options through interactive prompts
 */
async function gatherOptions(providedName?: string, requestedTemplate?: TemplateName): Promise<ProjectOptions> {
    const eslintOverride = readOptionOverride('CREATE_ZENITH_ESLINT')
    const prettierOverride = readOptionOverride('CREATE_ZENITH_PRETTIER')
    const pathAliasOverride = readOptionOverride('CREATE_ZENITH_PATH_ALIAS')
    const templateOverride = readTemplateOverride('CREATE_ZENITH_TEMPLATE')
    const selectedTemplate = requestedTemplate || templateOverride || DEFAULT_TEMPLATE

    // Project name - REQUIRED
    let name = providedName

    if (!name) {
        const nameResult = await prompts.text({
            message: 'What is your project named?',
            placeholder: 'my-zenith-app',
            validate: (value) => {
                if (!value) return 'Project name is required'
                if (fs.existsSync(path.resolve(process.cwd(), value))) {
                    return `Directory "${value}" already exists`
                }
            }
        })

        if (prompts.isCancel(nameResult)) {
            prompts.handleCancel()
        }

        name = nameResult as string
    }

    if (!name) {
        brand.error('Project name is required')
        console.log('')
        console.log('Usage: npx create-zenith <project-name>')
        console.log('')
        console.log('Examples:')
        console.log('  npx create-zenith my-app')
        console.log('  bunx create-zenith my-app')
        process.exit(1)
    }

    // CRITICAL: Use process.cwd() to resolve the target directory
    const targetDir = path.resolve(process.cwd(), name)
    if (fs.existsSync(targetDir)) {
        brand.error(`Directory "${name}" already exists`)
        process.exit(1)
    }

    // If not TTY, use defaults
    if (!brand.isTTY()) {
        prompts.log.info('Non-interactive mode detected, using defaults...')
        return {
            name,
            eslint: eslintOverride ?? true,
            prettier: prettierOverride ?? true,
            pathAlias: pathAliasOverride ?? true,
            template: selectedTemplate
        }
    }

    // Interactive prompts with visual indicators
    const templateResult = requestedTemplate ?? templateOverride ?? await prompts.select({
        message: 'Choose a starter template',
        options: templateSelectOptions(),
        initialValue: DEFAULT_TEMPLATE
    })
    if (requestedTemplate === undefined && templateOverride === undefined && prompts.isCancel(templateResult)) {
        prompts.handleCancel()
    }
    const eslintResult = eslintOverride ?? await prompts.confirm({
        message: 'Add ESLint for code linting?',
        initialValue: true
    })
    if (eslintOverride === undefined && prompts.isCancel(eslintResult)) prompts.handleCancel()

    const prettierResult = prettierOverride ?? await prompts.confirm({
        message: 'Add Prettier for code formatting?',
        initialValue: true
    })
    if (prettierOverride === undefined && prompts.isCancel(prettierResult)) prompts.handleCancel()

    const pathAliasResult = pathAliasOverride ?? await prompts.confirm({
        message: 'Add TypeScript path alias (@/*)?',
        initialValue: true
    })
    if (pathAliasOverride === undefined && prompts.isCancel(pathAliasResult)) prompts.handleCancel()

    return {
        name,
        eslint: eslintResult as boolean,
        prettier: prettierResult as boolean,
        pathAlias: pathAliasResult as boolean,
        template: templateResult as TemplateName
    }
}

/**
 * Create the project directory structure and files
 */
async function createProject(options: ProjectOptions): Promise<void> {
    const targetDir = path.resolve(process.cwd(), options.name)
    const templatePath = getTemplateDefinition(options.template).templatePath
    const templateFeaturePaths = selectedTemplateFeaturePaths(options)

    // Download template from GitHub
    await downloadTemplate(targetDir, [templatePath, AGENT_TEMPLATE_PATH, ...templateFeaturePaths])

    // Update package.json
    const pkgPath = path.join(targetDir, 'package.json')
    if (fs.existsSync(pkgPath)) {
        const pkg = applyPackageFeatures(JSON.parse(fs.readFileSync(pkgPath, 'utf8')), options)
        pkg.name = options.name
        pkg.version = '0.1.0'

        fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 4))
    }

    // Update tsconfig.json for path alias
    const tsconfigPath = path.join(targetDir, 'tsconfig.json')
    if (fs.existsSync(tsconfigPath)) {
        const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'))

        if (options.pathAlias) {
            tsconfig.compilerOptions = tsconfig.compilerOptions || {}
            tsconfig.compilerOptions.baseUrl = '.'
            tsconfig.compilerOptions.paths = {
                '@/*': [`./src/*`]
            }
        } else if (tsconfig.compilerOptions?.paths) {
            delete tsconfig.compilerOptions.paths
        }

        fs.writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 4))
    }
}

/**
 * Main create command
 */
async function create(appName?: string, requestedTemplate?: TemplateName): Promise<void> {
    // Show branded animated intro
    await prompts.intro()

    // Gather project options
    const options = await gatherOptions(appName, requestedTemplate)
    const templateLabel = getTemplateDefinition(options.template).name

    brand.showScaffoldSummary(options.name, templateLabel)

    console.log('')
    prompts.log.step(`Creating ${brand.bold(options.name)}...`)

    // Create project with spinner
    const s = prompts.spinner()
    s.start('Downloading starter template...')

    try {
        await createProject(options)
        s.stop('Project created')

        // Install dependencies
        s.start('Installing dependencies...')

        const targetDir = path.resolve(process.cwd(), options.name)
        const pm = detectPackageManager()

        if (flagEnabled(process.env.CREATE_ZENITH_SKIP_INSTALL)) {
            s.stop('Dependency installation skipped')
            brand.warn(`Run "${pm} install" manually in the project directory`)
        } else {
            try {
                // Run install in the target directory
                execSync(`${pm} install`, {
                    cwd: targetDir,
                    env: pm === 'npm' ? npmProjectInstallEnv(targetDir) : process.env,
                    stdio: 'pipe'
                })
                s.stop('Dependencies installed')
            } catch {
                s.stop('Could not install dependencies automatically')
                brand.warn(`Run "${pm} install" manually in the project directory`)
            }
        }

        // Show completion with animation and next steps
        await prompts.outro(options.name, pm)

    } catch (err: unknown) {
        s.stop('Failed to create project')
        const message = err instanceof Error ? err.message : String(err)
        brand.error(message)
        process.exit(1)
    }
}

// ============================================================================
// CLI Entry Point
// ============================================================================

const args = process.argv.slice(2)

// Handle help flag
if (args.includes('--help') || args.includes('-h')) {
    brand.showCompactLogo()
    console.log('Usage: npx create-zenith [project-name]\n')
    console.log('Create a new Zenith application.\n')
    console.log('Options:')
    console.log('  -h, --help           Show this help message')
    console.log('  -v, --version        Show version number')
    console.log('  --template <name>    Choose template: basic, css, or tailwind')
    console.log('  --with-tailwind      Alias for --template tailwind')
    console.log('')
    console.log('Examples:')
    console.log('  npx create-zenith my-app')
    console.log('  bunx create-zenith my-app')
    console.log('  npm create zenith my-app')
    console.log('  bun create zenith my-app')
    process.exit(0)
}

// Handle version flag
if (args.includes('--version') || args.includes('-v')) {
    console.log(`create-zenith ${VERSION}`)
    process.exit(0)
}

let projectName: string | undefined
let requestedTemplate: TemplateName | undefined

for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--with-tailwind') {
        requestedTemplate = 'tailwind'
        continue
    }

    if (arg === '--template') {
        const templateValue = args[index + 1]
        const templateName = resolveTemplateName(templateValue)
        if (!templateName) {
            brand.error(`Unsupported template "${templateValue || ''}". Use basic, css, or tailwind.`)
            process.exit(1)
        }
        requestedTemplate = templateName
        index += 1
        continue
    }

    if (!arg.startsWith('-') && !projectName) {
        projectName = arg
    }
}

// Run the create command
create(projectName, requestedTemplate).catch((err: unknown) => {
    const mode = getUiMode(process)
    if (mode.plain) {
        console.log('ERROR: SCAFFOLD_ERROR')
    }
    brand.error(err instanceof Error ? err.message : String(err))
    process.exit(1)
})
