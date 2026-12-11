<script setup lang="ts">
import { CalendarDays, FileSpreadsheet, NotebookPen } from 'lucide-vue-next'
import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import AppUpdates from './AppUpdates.vue'
import ManualPlanner from './ManualPlanner.vue'
import WeeklyExcel from './WeeklyExcel.vue'
import { androidWorkbook, isAndroid, type SharedWorkbook } from './native'
import { initializeWebShare, isWeb } from './weekly-excel/web-share'

const page = ref<'excel' | 'manual'>('excel')
const sharedWorkbook = shallowRef<SharedWorkbook>()
let androidListener: ReturnType<typeof androidWorkbook.addListener> | undefined
let mounted = false

function showSharedWorkbook(workbook: SharedWorkbook) {
  sharedWorkbook.value = workbook
  page.value = 'excel'
}

function receiveHarmonyWorkbook() {
  const payload = window.DhsNative?.takeSharedWorkbook?.()
  if (payload) showSharedWorkbook(JSON.parse(payload) as SharedWorkbook)
}

async function receiveAndroidWorkbook() {
  try {
    const { workbook } = await androidWorkbook.takeSharedWorkbook()
    if (mounted && workbook) showSharedWorkbook(workbook)
  } catch {
    if (mounted) showSharedWorkbook({ error: '无法读取分享的 Excel，请重新分享文件。' })
  }
}

onMounted(() => {
  mounted = true
  if (isWeb) {
    void initializeWebShare().then(workbook => {
      if (mounted && workbook) showSharedWorkbook(workbook)
    })
    return
  }
  if (isAndroid) {
    androidListener = androidWorkbook.addListener('sharedWorkbookAvailable', receiveAndroidWorkbook)
    void androidListener.then(() => {
      if (mounted) void receiveAndroidWorkbook()
    }).catch(() => {})
    return
  }
  window.addEventListener('dhs-shared-workbook', receiveHarmonyWorkbook)
  receiveHarmonyWorkbook()
})
onUnmounted(() => {
  mounted = false
  window.removeEventListener('dhs-shared-workbook', receiveHarmonyWorkbook)
  void androidListener?.then(listener => listener.remove()).catch(() => {})
})
</script>

<template>
  <div class="shell">
    <aside class="rail">
      <div class="brand">
        <span class="brand-mark"><NotebookPen :size="23" aria-hidden="true" /></span>
        <span><strong>DHS</strong><small>工具箱</small></span>
      </div>
      <nav class="tool-nav" aria-label="应用工具">
        <button class="rail-link" :aria-current="page === 'excel' ? 'page' : undefined" @click="page = 'excel'">
          <FileSpreadsheet :size="19" aria-hidden="true" />周计划整理
        </button>
        <button class="rail-link" :aria-current="page === 'manual' ? 'page' : undefined" @click="page = 'manual'">
          <CalendarDays :size="19" aria-hidden="true" />手动计划
        </button>
      </nav>
      <div class="rail-footer"><p class="local-status"><span></span>文件在本机处理</p><AppUpdates /></div>
    </aside>
    <KeepAlive>
      <WeeklyExcel v-if="page === 'excel'" :shared-workbook="sharedWorkbook" @shared-handled="sharedWorkbook = undefined" />
      <ManualPlanner v-else />
    </KeepAlive>
  </div>
</template>
