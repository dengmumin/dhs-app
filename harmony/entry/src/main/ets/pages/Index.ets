import { webview } from '@kit.ArkWeb'
import { fileIo, picker } from '@kit.CoreFileKit'
import { BusinessError } from '@kit.BasicServicesKit'
import { buffer } from '@kit.ArkTS'
import { common } from '@kit.AbilityKit'

const FILE_NOT_FOUND = 13900002

class PlannerStorage {
  private readonly filePath: string

  constructor(directory: string) {
    this.filePath = directory + '/weekly-planner-v1.json'
  }

  read(): string {
    try {
      return fileIo.readTextSync(this.filePath)
    } catch (error) {
      return (error as BusinessError).code === FILE_NOT_FOUND ? '[]' : ''
    }
  }

  write(value: string): boolean {
    const temporaryPath = this.filePath + '.tmp'
    try {
      const file = fileIo.openSync(temporaryPath,
        fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC | fileIo.OpenMode.WRITE_ONLY)
      try {
        fileIo.writeSync(file.fd, value, { encoding: 'utf-8' })
        fileIo.fsyncSync(file.fd)
      } finally {
        fileIo.closeSync(file)
      }
      if (fileIo.readTextSync(temporaryPath) !== value) return false
      fileIo.renameSync(temporaryPath, this.filePath)
      return true
    } catch {
      return false
    }
  }
}

class DhsNativeBridge {
  private storage: PlannerStorage
  private documentPicker: picker.DocumentViewPicker
  private context: common.UIAbilityContext
  private saveStatus: string = 'cancelled'

  constructor(storage: PlannerStorage, documentPicker: picker.DocumentViewPicker, context: common.UIAbilityContext) {
    this.storage = storage
    this.documentPicker = documentPicker
    this.context = context
  }

  read(): string {
    return this.storage.read()
  }

  write(value: string): boolean {
    return this.storage.write(value)
  }

  status(): string {
    return this.saveStatus
  }

  openUpdate(): boolean {
    const url = 'https://github.com/dengmumin/dhs-app/releases/latest/download/DHS-Harmony.hap'
    try {
      this.context.openLink(url).catch(() => {})
      return true
    } catch {
      return false
    }
  }

  save(name: string, content: string): boolean {
    if (this.saveStatus === 'pending') return false
    this.saveStatus = 'pending'
    this.saveFile(name, content)
    return true
  }

  private async saveFile(name: string, content: string): Promise<void> {
    try {
      const options = new picker.DocumentSaveOptions()
      options.newFileNames = [name]
      const destinations = await this.documentPicker.save(options)
      if (destinations.length === 0) {
        this.saveStatus = 'cancelled'
        return
      }
      const bytes = buffer.from(content, 'base64')
      const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
      const file = await fileIo.open(destinations[0], fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC)
      try {
        const written = await fileIo.write(file.fd, data)
        if (written !== data.byteLength) {
          this.saveStatus = 'error'
          return
        }
        await fileIo.fsync(file.fd)
      } finally {
        await fileIo.close(file)
      }
      this.saveStatus = 'saved'
    } catch {
      this.saveStatus = 'error'
    }
  }
}

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController()
  @State private storageReady: boolean = false
  private bridge?: DhsNativeBridge
  private documentPicker?: picker.DocumentViewPicker

  aboutToAppear(): void {
    const context = this.getUIContext().getHostContext()
    if (context) {
      const documentPicker = new picker.DocumentViewPicker(context)
      this.documentPicker = documentPicker
      this.bridge = new DhsNativeBridge(new PlannerStorage(context.filesDir), documentPicker, context as common.UIAbilityContext)
      this.storageReady = true
    }
  }

  private async selectWorkbook(result: FileSelectorResult): Promise<void> {
    try {
      const options = new picker.DocumentSelectOptions()
      options.maxSelectNumber = 1
      options.fileSuffixFilters = ['Excel 文件|.xlsx']
      const selected = await this.documentPicker!.select(options)
      result.handleFileList(selected)
    } catch {
      result.handleFileList([])
    }
  }

  build() {
    if (this.storageReady) {
      Web({ src: $rawfile('index.html'), controller: this.controller })
        .javaScriptAccess(true)
        .javaScriptProxy({
          object: this.bridge!,
          name: 'DhsNative',
          methodList: ['read', 'write', 'save', 'status', 'openUpdate'],
          controller: this.controller
        })
        .onShowFileSelector((event) => {
          this.selectWorkbook(event.result)
          return true
        })
        .width('100%')
        .height('100%')
    } else {
      Column() {
        Text('无法打开本机计划，请重启应用。')
      }.width('100%').height('100%').justifyContent(FlexAlign.Center)
    }
  }
}
