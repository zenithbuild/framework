import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import test from 'node:test'

const cli = resolve('dist/cli.js')

test('npm project installs use the configured allowlist and preserve one-off settings', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'zenith-npm-policy-'))
    t.after(() => rmSync(root, { recursive: true, force: true }))
    const bin = join(root, 'bin')
    mkdirSync(bin)
    const windows = process.platform === 'win32'
    writeFileSync(join(bin, windows ? 'npm.cmd' : 'npm'), windows
        ? '@node "%~dp0npm-probe.cjs" %*\r\n'
        : '#!/bin/sh\nexec node "$(dirname "$0")/npm-probe.cjs" "$@"\n', { mode: 0o755 })
    writeFileSync(join(bin, 'npm-probe.cjs'), `
        const fs = require('node:fs')
        const args = process.argv.slice(2).join(' ')
        const allowlist = process.env.npm_config_allow_scripts
        if (args === 'config get allow-scripts') {
            console.log(allowlist ?? 'first,second')
        } else if (args === 'install') {
            fs.writeFileSync('observed.json', JSON.stringify({
                allowlist: allowlist ?? null,
                ignoreScripts: process.env.npm_config_ignore_scripts
            }))
        } else process.exitCode = 1
    `)
    const env = { ...process.env }
    for (const key of Object.keys(env)) {
        if (['npm_config_allow_scripts', 'path'].includes(key.toLowerCase())) delete env[key]
    }
    for (const [project, forwarded, expected] of [
        ['from-config', 'first\n\nsecond', null],
        ['one-off', 'different', 'different']
    ]) {
        const result = spawnSync(process.execPath, [cli, project, '--template', 'basic'], {
            cwd: root, encoding: 'utf8',
            env: {
                ...env, PATH: bin + delimiter + process.env.PATH,
                npm_config_user_agent: 'npm/11', npm_config_allow_scripts: forwarded,
                npm_config_ignore_scripts: 'true', CREATE_ZENITH_SKIP_INSTALL: '0',
                CREATE_ZENITH_TEMPLATE_MODE: 'local', CI: '1', NO_COLOR: '1'
            }
        })
        assert.equal(result.status, 0, result.stderr || result.stdout)
        assert.match(result.stdout, /Dependencies installed/)
        assert.deepEqual(JSON.parse(readFileSync(join(root, project, 'observed.json'), 'utf8')), {
            allowlist: expected, ignoreScripts: 'true'
        })
        assert.equal(existsSync(join(root, project, '.npmrc')), false)
    }
})
