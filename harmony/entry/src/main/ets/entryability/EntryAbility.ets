import { UIAbility, Want } from '@kit.AbilityKit'
import { window } from '@kit.ArkUI'
import { receiveSharedWorkbook } from '../SharedWorkbook'

export default class EntryAbility extends UIAbility {
  onCreate(want: Want): void {
    receiveSharedWorkbook(want, this.context.abilityInfo.bundleName)
  }

  onNewWant(want: Want): void {
    receiveSharedWorkbook(want, this.context.abilityInfo.bundleName)
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index')
  }
}
