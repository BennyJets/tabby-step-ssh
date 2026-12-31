import { StepSSHOptions } from './config'

/** Splits on whitespace, keeping "quoted" and 'quoted' parts together. Backslashes are literal, for Windows paths */
export function splitArgs (text: string): string[] {
    return (text.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) ?? [])
        .map(x => x.replace(/"([^"]*)"|'([^']*)'/g, (_, a, b) => a ?? b))
}

export function loginArgs (options: Pick<StepSSHOptions, 'identity'|'provisioner'|'extraArgs'>): string[] {
    const provisioner = options.provisioner.trim()
    return [
        'ssh', 'login', options.identity.trim(),
        ...provisioner ? ['--provisioner', provisioner] : [],
        ...splitArgs(options.extraArgs),
    ]
}
