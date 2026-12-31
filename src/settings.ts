import { Component, Inject, Injectable } from '@angular/core'
import { ConfigService } from 'tabby-core'
import { SettingsTabProvider } from 'tabby-settings'
import { CertMonitorService } from './monitor.service'

// Saves on blur, so that a half-typed identity doesn't trigger the prompt
@Component({
    template: `
        <h3>Step SSH</h3>
        <p class="text-muted">
            Asks you to sign in to your step-ca when there is no valid SSH certificate in your SSH agent.
            Needs the <code>step</code> CLI, already set up with <code>step ca bootstrap</code>.
        </p>
        <div class="alert alert-info" *ngIf="!config.store.stepSSH.identity">
            Set an identity to turn on the certificate check.
        </div>
        <div class="form-line" *ngFor="let field of fields">
            <div class="header">
                <div class="title">{{field.title}}</div>
                <div class="description">{{field.description}}</div>
            </div>
            <input
                class="form-control"
                [type]="field.type ?? 'text'"
                [name]="field.key"
                [placeholder]="field.placeholder ?? ''"
                [(ngModel)]="config.store.stepSSH[field.key]"
                [ngModelOptions]="{updateOn: 'blur'}"
                (ngModelChange)="config.save()"
            >
        </div>
        <button class="btn btn-secondary mt-3" *ngIf="config.store.stepSSH.identity" (click)="monitor.test()">
            Test sign-in
        </button>
    `,
})
export class StepSSHSettingsTabComponent {
    fields: { key: string, title: string, description: string, placeholder?: string, type?: string }[] = [
        {
            key: 'identity',
            title: 'Identity',
            description: 'The name you pass to "step ssh login", usually your username or email.',
        },
        {
            key: 'provisioner',
            title: 'Provisioner',
            description: 'Needed if your CA has more than one that can issue SSH certificates.',
        },
        {
            key: 'extraArgs',
            title: 'Additional arguments',
            description: 'Added to the end of the "step ssh login" command.',
            placeholder: '--context homelab',
        },
        {
            key: 'stepPath',
            title: 'Path to step',
            description: 'Only needed if it is not found automatically.',
            placeholder: 'Auto-detect',
        },
        {
            key: 'skipMinutes',
            title: 'Skip duration',
            description: 'How many minutes "Skip for now" hides the prompt for.',
            type: 'number',
        },
    ]

    constructor (
        @Inject(ConfigService) public config: ConfigService,
        @Inject(CertMonitorService) public monitor: CertMonitorService,
    ) { }
}

@Injectable()
export class StepSSHSettingsTabProvider extends SettingsTabProvider {
    id = 'step-ssh'
    icon = 'certificate'
    title = 'Step SSH'

    getComponentType (): any {
        return StepSSHSettingsTabComponent
    }
}
