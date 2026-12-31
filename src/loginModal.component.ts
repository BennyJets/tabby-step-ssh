import { Component, ElementRef, Inject, NgZone, OnDestroy, OnInit } from '@angular/core'
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap'
import { LoginProcess, StepService } from './step.service'

/** Closes with `true` once a valid cert is in the agent, `false` if skipped */
@Component({
    template: `
        <div class="modal-header">
            <h3 class="m-0">SSH certificate required</h3>
        </div>
        <div class="modal-body pt-0">
            <p>
                There is no valid SSH certificate for <strong>{{step.options.identity}}</strong> in your SSH agent.
                Sign in<ng-container *ngIf="step.options.provisioner"> with <strong>{{step.options.provisioner}}</strong></ng-container>
                to get a new one.
            </p>
            <p *ngIf="process">Waiting for you to finish signing in using your browser&hellip;</p>
            <div class="alert alert-danger" *ngIf="error">{{error}}</div>
            <pre
                class="mb-0"
                style="white-space: pre-wrap; word-break: break-all; user-select: text; max-height: 200px"
                *ngIf="output"
            >{{output}}</pre>
        </div>
        <div class="modal-footer">
            <button class="btn btn-secondary me-auto" (click)="skip()">Skip for now</button>
            <button class="btn btn-secondary" *ngIf="process" (click)="cancel()">Cancel</button>
            <button class="btn btn-primary" *ngIf="!process" (click)="login()" ngbAutofocus>
                {{error ? 'Try again' : 'Sign in'}}
            </button>
        </div>
    `,
})
export class LoginModalComponent implements OnInit, OnDestroy {
    process: LoginProcess|null = null
    output = ''
    error: string|null = null

    constructor (
        @Inject(StepService) public step: StepService,
        @Inject(NgbActiveModal) private modal: NgbActiveModal,
        @Inject(NgZone) private zone: NgZone,
        @Inject(ElementRef) private element: ElementRef<HTMLElement>,
    ) { }

    ngOnInit (): void {
        this.zone.runOutsideAngular(() => document.addEventListener('focusin', this.keepFocus))
    }

    async login (): Promise<void> {
        this.output = ''
        this.error = null
        const process = this.step.login(text => this.zone.run(() => {
            if (this.process === process) {
                this.output += text
            }
        }))
        this.process = process

        let error = await process.result
        if (!error) {
            // step exits with 0 even if it failed to add the cert to the agent
            const status = await this.step.getStatus()
            if (status.state === 'error') {
                error = status.message
            } else if (status.state === 'missing') {
                error = 'step finished, but there is still no valid certificate in the SSH agent'
            }
        }

        this.zone.run(() => {
            if (this.process !== process) {
                return // cancelled
            }
            this.process = null
            this.error = error
            if (!error) {
                this.modal.close(true)
            }
        })
    }

    cancel (): void {
        const process = this.process
        this.process = null
        process?.cancel()
    }

    skip (): void {
        this.modal.close(false)
    }

    ngOnDestroy (): void {
        document.removeEventListener('focusin', this.keepFocus)
        this.cancel()
    }

    /** Terminal tabs grab focus when they open, which would let keystrokes through to the shell behind the prompt */
    private keepFocus = (event: FocusEvent): void => {
        if (!(event.target as HTMLElement).closest('ngb-modal-window')) {
            // While waiting there's no primary button. Don't focus the others, a stray Enter would abort the login
            const element = this.element.nativeElement
            const target = element.querySelector<HTMLElement>('.btn-primary') ?? element.closest<HTMLElement>('ngb-modal-window')
            target?.focus()
        }
    }
}
