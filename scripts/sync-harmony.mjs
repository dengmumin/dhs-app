import { copyFile, mkdir } from 'node:fs/promises'

const source = new URL('../dist-harmony/index.html', import.meta.url)
const destination = new URL('../harmony/entry/src/main/resources/rawfile/', import.meta.url)

await mkdir(destination, { recursive: true })
await copyFile(source, new URL('index.html', destination))
console.log('鸿蒙 Web 资源已更新。')
