<script setup lang="ts">
import { CalendarDays, FileSpreadsheet, NotebookPen } from 'lucide-vue-next'
import { ref } from 'vue'
import AppUpdates from './AppUpdates.vue'
import ManualPlanner from './ManualPlanner.vue'
import WeeklyExcel from './WeeklyExcel.vue'

const page = ref<'excel' | 'manual'>('excel')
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
      <WeeklyExcel v-if="page === 'excel'" />
      <ManualPlanner v-else />
    </KeepAlive>
  </div>
</template>
