import { ConfigProvider } from 'tabby-core'

export interface StepSSHOptions {
    /** Nothing is checked until this is set */
    identity: string
    /** Blank to let step choose */
    provisioner: string
    /** Additional `step ssh login` arguments */
    extraArgs: string
    /** Path to the step binary, blank to search for it */
    stepPath: string
    /** How long "Skip for now" silences the prompt */
    skipMinutes: number
}

export class StepSSHConfigProvider extends ConfigProvider {
    defaults: { stepSSH: StepSSHOptions } = {
        stepSSH: {
            identity: '',
            provisioner: '',
            extraArgs: '',
            stepPath: '',
            skipMinutes: 60,
        },
    }
}
