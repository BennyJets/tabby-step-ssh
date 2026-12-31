import { CommonModule } from '@angular/common'
import { Inject, NgModule } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { AppService, ConfigProvider } from 'tabby-core'
import { SettingsTabProvider } from 'tabby-settings'
import { StepSSHConfigProvider } from './config'
import { LoginModalComponent } from './loginModal.component'
import { CertMonitorService } from './monitor.service'
import { StepSSHSettingsTabComponent, StepSSHSettingsTabProvider } from './settings'

// Tabby compiles plugins at runtime, and plain tsc doesn't emit the constructor
// metadata Angular needs for that, hence the explicit @Inject()s everywhere.
@NgModule({
    imports: [CommonModule, FormsModule],
    declarations: [LoginModalComponent, StepSSHSettingsTabComponent],
    providers: [
        { provide: ConfigProvider, useClass: StepSSHConfigProvider, multi: true },
        { provide: SettingsTabProvider, useClass: StepSSHSettingsTabProvider, multi: true },
    ],
})
export default class StepSSHModule {
    constructor (
        @Inject(AppService) app: AppService,
        @Inject(CertMonitorService) monitor: CertMonitorService,
    ) {
        // Fires after the config is loaded (and the vault, if any, is unlocked)
        app.ready$.subscribe(() => monitor.start())
    }
}
