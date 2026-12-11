import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export type SharedWorkbook = File | { name: string; content: string } | { error: string }

interface AndroidWorkbookBridge {
  save(options: { name: string; content: string }): Promise<{ cancelled: boolean }>
  share(options: { name: string; content: string }): Promise<void>
  openUpdate(): Promise<void>
  takeSharedWorkbook(): Promise<{ workbook?: SharedWorkbook }>
  addListener(eventName: 'sharedWorkbookAvailable', listener: () => void): Promise<PluginListenerHandle>
}

export const androidWorkbook = registerPlugin<AndroidWorkbookBridge>('DhsWorkbookSaver')
export const isAndroid = Capacitor.getPlatform() === 'android'

declare global {
  interface Window {
    DhsNative?: {
      read(): string
      write(value: string): boolean
      save(name: string, content: string): boolean
      share(name: string, content: string): boolean
      status(): 'pending' | 'saved' | 'shared' | 'cancelled' | 'error'
      openUpdate(): boolean
      takeSharedWorkbook?(): string
    }
  }
}
