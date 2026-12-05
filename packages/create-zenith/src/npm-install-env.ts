import { spawnSync } from 'node:child_process'

function packageList(value: string): string[] {
    return value.split(/[,\r\n]+/).map((entry) => entry.trim()).filter(Boolean)
}

export function npmProjectInstallEnv(cwd: string): NodeJS.ProcessEnv {
    const env = { ...process.env }
    const keys = Object.keys(env).filter((key) => key.toLowerCase() === 'npm_config_allow_scripts')
    const forwarded = env[keys[0]]
    if (keys.length !== 1 || !forwarded) return process.env

    // npm create exports .npmrc settings to children. npm install interprets
    // the exported allowlist as a one-off flag and rejects it in a project.
    const inherited = packageList(forwarded)
    delete env[keys[0]]
    const config = spawnSync('npm config get allow-scripts', {
        cwd, env, shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
    })
    if (config.status !== 0) return process.env

    const configured = packageList(config.stdout)
    const matches = inherited.length > 0 && inherited.length === configured.length
        && inherited.every((entry, index) => entry === configured[index])
    return matches ? env : process.env
}
