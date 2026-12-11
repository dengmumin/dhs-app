<script setup lang="ts">
import { CalendarDays, FileSpreadsheet, NotebookPen } from 'lucide-vue-next'
import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import AppUpdates from './AppUpdates.vue'
import ManualPlanner from './ManualPlanner.vue'
import WeeklyExcel from './WeeklyExcel.vue'
import type { SharedWorkbook } from './native'

const page = ref<'excel' | 'manual'>('excel')
const sharedWorkbook = shallowRef<SharedWorkbook>()

function receiveSharedWorkbook() {
  const payload = window.DhsNative?.takeSharedWorkbook?.()
  if (!payload) return

  sharedWorkbook.value = JSON.parse(payload) as SharedWorkbook
  page.value = 'excel'
}

onMounted(() => {
  window.addEventListener('dhs-shared-workbook', receiveSharedWorkbook)
  receiveSharedWorkbook()
})
onUnmounted(() => window.removeEventListener('dhs-shared-workbook', receiveSharedWorkbook))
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
