import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const json = path => JSON.parse(read(path))
const tag = process.argv[2]
const version = json('package.json').version
if (!/^\d+\.\d+\.\d+$/.test(version) || tag !== `v${version}`) {
  throw new Error(`Tag ${tag} must match package version v${version}`)
}

const android = read('android/app/build.gradle')
const harmony = json('harmony/AppScope/app.json5').app
const sources = {
  Cargo: /^version\s*=\s*"([^"]+)"/m.exec(read('src-tauri/Cargo.toml'))?.[1],
  Tauri: json('src-tauri/tauri.conf.json').version,
  Android: /^\s*versionName\s+"([^"]+)"/m.exec(android)?.[1],
  Harmony: harmony.versionName,
}
for (const [platform, platformVersion] of Object.entries(sources)) {
  if (platformVersion !== version) throw new Error(`${platform} version must be ${version}`)
}
const [major, minor, patch] = version.split('.').map(Number)
const code = major * 10_000 + minor * 100 + patch
const androidCode = /^\s*versionCode\s+(\d+)/m.exec(android)?.[1]
if (minor > 99 || patch > 99 || code < 1 || code > 2_100_000_000 ||
    Number(androidCode) !== code || harmony.versionCode !== code) {
  throw new Error(`Invalid Android or Harmony versionCode for v${version}`)
}
console.log(`Release versions match ${tag}`)
