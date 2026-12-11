import { Want } from '@kit.AbilityKit'
import { fileIo, fileUri } from '@kit.CoreFileKit'
import { util } from '@kit.ArkTS'
import { systemShare } from '@kit.ShareKit'

const sizeLimit = 25 * 1024 * 1024
const invalidWorkbook = '请一次分享一个 25 MB 以内的 .xlsx 文件。'
let revision = 0
let pending = ''
let listener: (() => void) | undefined

export function listenForSharedWorkbook(callback?: () => void): void {
  listener = callback
}

export function takeSharedWorkbook(): string {
  const payload = pending
  pending = ''
  return payload
}

export async function receiveSharedWorkbook(want: Want, bundleName: string): Promise<void> {
  const isShare = want.action === 'ohos.want.action.sendData'
  const isOpen = want.action === 'ohos.want.action.viewData'
  if (!isShare && !isOpen) return

  const current = ++revision
  pending = ''
  let payload: string
  try {
    let source = want.uri
    if (isShare) {
      try {
        const records = (await systemShare.getSharedData(want)).getRecords()
        source = records.length === 1 ? records[0].uri : undefined
      } catch {
        // Some senders supply the file URI directly in the Want.
      }
    }
    if (!source?.startsWith('file://')) throw new Error(invalidWorkbook)

    const uri = new fileUri.FileUri(source)
    // The URI must represent an external file granted by the sending app or system.
    if (!uri.authority || uri.authority === bundleName || !/\.xlsx$/i.test(uri.name)) {
      throw new Error(invalidWorkbook)
    }

    const file = await fileIo.open(source, fileIo.OpenMode.READ_ONLY)
    try {
      const stat = await fileIo.stat(file.fd)
      if (!stat.isFile() || stat.size === 0 || stat.size > sizeLimit) throw new Error(invalidWorkbook)
      const bytes = new ArrayBuffer(stat.size)
      const read = await fileIo.read(file.fd, bytes)
      if (read !== stat.size) throw new Error('文件读取不完整')
      const content = await new util.Base64Helper().encodeToString(new Uint8Array(bytes))
      payload = JSON.stringify({ name: uri.name, content })
    } finally {
      await fileIo.close(file.fd)
    }
  } catch (error) {
    const message = (error as Error).message === invalidWorkbook
      ? invalidWorkbook : '无法读取分享的 Excel，请重新分享文件。'
    payload = JSON.stringify({ error: message })
  }
  if (current !== revision) return
  pending = payload
  listener?.()
}
