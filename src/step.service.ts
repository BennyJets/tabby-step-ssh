import { ChildProcess, execFile, spawn } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { Inject, Injectable } from '@angular/core'
import { ConfigService } from 'tabby-core'
import { loginArgs } from './args'
import { findValidCerts, parseCerts, SSHCert } from './cert'
import { StepSSHOptions } from './config'

export type CertStatus = { state: 'valid', certs: SSHCert[] } | { state: 'missing' } | { state: 'error', message: string }

export interface LoginProcess {
    /** Resolves with an error message, or null if step exited cleanly */
    result: Promise<string|null>
    cancel: () => void
}

// Apps launched from the Dock don't get the shell's PATH
const EXTRA_PATHS = process.platform === 'win32' ? [] : [
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    path.join(os.homedir(), '.local/bin'),
]

@Injectable({ providedIn: 'root' })
export class StepService {
    constructor (@Inject(ConfigService) private config: ConfigService) { }

    get options (): StepSSHOptions {
        return this.config.store.stepSSH
    }

    getStatus (): Promise<CertStatus> {
        return new Promise(resolve => {
            execFile('ssh-add', ['-L'], { env: this.env(), timeout: 10000 }, (error, stdout, stderr) => {
                // Exit code 1 means that the agent is reachable but empty
                if (error && (error as any).code !== 1) {
                    resolve({ state: 'error', message: stderr.trim() || error.message })
                    return
                }
                const certs = findValidCerts(parseCerts(stdout), this.options.identity.trim())
                resolve(certs.length ? { state: 'valid', certs } : { state: 'missing' })
            })
        })
    }

    /** @param force Get a new cert even if there's a valid one already */
    login (force: boolean, onOutput: (text: string) => void): LoginProcess {
        let child: ChildProcess|undefined
        const result = new Promise<string|null>(resolve => {
            child = spawn(this.findStep(), [...loginArgs(this.options), ...force ? ['--force'] : []], {
                env: this.env(),
                stdio: ['ignore', 'pipe', 'pipe'],
                windowsHide: true,
            })
            // eslint-disable-next-line no-control-regex
            const forward = (data: Buffer) => onOutput(data.toString().replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''))
            child.stdout!.on('data', forward)
            child.stderr!.on('data', forward)
            child.on('error', error => resolve(`Could not run step: ${error.message}`))
            child.on('close', code => resolve(code ? `step exited with code ${code}` : null))
        })
        return { result, cancel: () => child?.kill() }
    }

    private findStep (): string {
        const configured = this.options.stepPath.trim()
        if (configured) {
            return configured
        }
        const name = process.platform === 'win32' ? 'step.exe' : 'step'
        return [...(process.env.PATH ?? '').split(path.delimiter), ...EXTRA_PATHS]
            .filter(x => x)
            .map(x => path.join(x, name))
            .find(x => fs.existsSync(x)) ?? name
    }

    /** Uses the same agent that Tabby's SSH connections do */
    private env (): NodeJS.ProcessEnv {
        const agentPath = process.platform === 'win32' ? null : this.config.store.ssh?.agentPath?.trim()
        return agentPath ? { ...process.env, SSH_AUTH_SOCK: agentPath } : process.env
    }
}
