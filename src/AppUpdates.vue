<script setup lang="ts">
import { Download, RefreshCw } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { appVersion, checkUpdate, openUpdate } from './updates'

const checking = ref(false)
const nextVersion = ref('')
const notice = ref('')

async function check(manual: boolean) {
  if (checking.value) return
  checking.value = true
  notice.value = ''
  try {
    const update = await checkUpdate()
    nextVersion.value = update.state === 'available' ? update.version ?? '' : ''
    if (manual && update.state === 'latest') notice.value = '当前已是最新版本。'
    if (manual && update.state === 'unpublished') notice.value = 'GitHub 暂无正式发行版。'
    if (update.state === 'missing') notice.value = `v${update.version} 暂无此平台的安装包。`
  } catch {
    if (manual) notice.value = '无法连接 GitHub，请稍后重试。'
  } finally {
    checking.value = false
  }
}

async function download() {
  try {
    await openUpdate()
  } catch {
    notice.value = '无法打开下载。请从 GitHub Releases 下载新版。'
  }
}

onMounted(() => void check(false))
</script>

<template>
  <div class="app-updates">
    <span class="installed-version">v{{ appVersion }}</span>
    <button v-if="nextVersion" type="button" class="update-button" @click="download">
      <Download :size="15" aria-hidden="true" />下载 v{{ nextVersion }}
    </button>
    <button v-else type="button" class="update-button" :disabled="checking" @click="check(true)">
      <RefreshCw :size="14" aria-hidden="true" />{{ checking ? '检查中…' : '检查更新' }}
    </button>
    <p v-if="notice" class="update-notice" role="status">{{ notice }}</p>
  </div>
</template>
