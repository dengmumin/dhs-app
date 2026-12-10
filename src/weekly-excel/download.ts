import { Capacitor, registerPlugin } from '@capacitor/core'

type SaveResult = 'saved' | 'cancelled' | 'downloaded'

interface AndroidWorkbookSaver {
  save(options: { name: string; content: string }): Promise<{ cancelled: boolean }>
  openUpdate(): Promise<void>
}

declare global {
  interface Window {
    __TAURI__?: {
      core: {
        invoke(command: string, args?: { name: string; content: string }): Promise<boolean>
      }
    }
  }
}

const android = registerPlugin<AndroidWorkbookSaver>('DhsWorkbookSaver')

export function openAndroidUpdate(): Promise<void> {
  return android.openUpdate()
}

function base64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1])
    reader.readAsDataURL(file)
  })
}

export async function saveWorkbook(file: Blob, name: string): Promise<SaveResult> {
  const harmony = window.DhsNative
  const tauri = window.__TAURI__

  if (harmony) {
    if (!harmony.save(name, await base64(file))) throw new Error('Could not open the save dialog')
    for (;;) {
      const status = harmony.status()
      if (status === 'saved' || status === 'cancelled') return status
      if (status === 'error') throw new Error('Could not write the workbook')
      await new Promise(resolve => setTimeout(resolve, 300))
    }
  }
  if (tauri) {
    return await tauri.core.invoke('save_weekly_workbook', { name, content: await base64(file) })
      ? 'saved' : 'cancelled'
  }
  if (Capacitor.getPlatform() === 'android') {
    const result = await android.save({ name, content: await base64(file) })
    return result.cancelled ? 'cancelled' : 'saved'
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return 'downloaded'
}
