import { Inject, Injectable, NgZone } from '@angular/core'
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap'
import { ConfigService } from 'tabby-core'
import { LoginModalComponent } from './loginModal.component'
import { CertStatus, StepService } from './step.service'

const CHECK_INTERVAL = 30000
/** Quicker while prompting, to notice a login made in another window or on the CLI */
const PROMPT_CHECK_INTERVAL = 3000

@Injectable({ providedIn: 'root' })
export class CertMonitorService {
    private modal: NgbModalRef|null = null
    private skippedUntil = 0
    private testing = false
    private checking = false
    private timer?: ReturnType<typeof setTimeout>

    constructor (
        @Inject(StepService) private step: StepService,
        @Inject(ConfigService) private config: ConfigService,
        @Inject(NgbModal) private ngbModal: NgbModal,
        @Inject(NgZone) private zone: NgZone,
    ) { }

    start (): void {
        this.zone.runOutsideAngular(() => {
            // Catches certs that have expired while the machine was asleep
            window.addEventListener('focus', () => this.check())
            let options = JSON.stringify(this.step.options)
            this.config.changed$.subscribe(() => {
                const newOptions = JSON.stringify(this.step.options)
                if (newOptions !== options) {
                    options = newOptions
                    this.skippedUntil = 0
                    this.check()
                }
            })
            this.check()
        })
    }

    /** Runs a real login, even if there's a valid cert */
    async test (): Promise<void> {
        if (this.modal || this.testing) {
            return // already prompting, which does the same
        }
        this.testing = true
        const modal = this.ngbModal.open(LoginModalComponent, { backdrop: 'static', keyboard: false })
        modal.componentInstance.test()
        await modal.result.catch(() => null)
        this.testing = false
    }

    private async check (): Promise<void> {
        if (this.checking) {
            return
        }
        this.checking = true
        clearTimeout(this.timer)
        try {
            if (this.step.options.identity.trim()) {
                this.handle(await this.step.getStatus())
            }
        } catch (error) {
            console.error('[step-ssh] Certificate check failed:', error)
        } finally {
            this.checking = false
            this.timer = setTimeout(() => this.check(), this.modal ? PROMPT_CHECK_INTERVAL : CHECK_INTERVAL)
        }
    }

    private handle (status: CertStatus): void {
        if (this.testing) {
            return
        }
        if (status.state === 'valid') {
            this.skippedUntil = 0
            this.zone.run(() => this.modal?.close(true))
        } else if (!this.modal && Date.now() >= this.skippedUntil) {
            this.zone.run(() => this.prompt(status.state === 'error' ? status.message : null))
        }
    }

    private prompt (error: string|null): void {
        const modal = this.ngbModal.open(LoginModalComponent, { backdrop: 'static', keyboard: false })
        modal.componentInstance.error = error
        this.modal = modal
        modal.result.catch(() => false).then(loggedIn => {
            this.modal = null
            if (!loggedIn) {
                this.skippedUntil = Date.now() + this.step.options.skipMinutes * 60000
            }
        })
    }
}
