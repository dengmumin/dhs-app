<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import {
  CalendarPlus, Check, ChevronLeft, ChevronRight,
  Circle, PencilLine, Plus, Trash2, X,
} from 'lucide-vue-next'
import { addDays, dateKey, loadItems, saveItems, startOfWeek } from './planner'
import type { PlanItem } from './planner'

const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const today = new Date()
const todayKey = dateKey(today)
const weekStart = ref(startOfWeek(today))
const selectedIndex = ref((today.getDay() + 6) % 7)
const items = ref<PlanItem[]>([])
const loadError = ref(false)
const saveError = ref('')
const dialog = ref<HTMLDialogElement | null>(null)
const titleInput = ref<HTMLInputElement | null>(null)
const draft = ref<PlanItem | null>(null)
const editing = ref(false)
const confirmingDelete = ref(false)

try {
  items.value = loadItems()
} catch {
  loadError.value = true
}

const weekDays = computed(() => weekdays.map((label, index) => {
  const date = addDays(weekStart.value, index)
  const key = dateKey(date)
  const dayItems = items.value.filter(item => item.date === key)
  return { label, date, key, items: dayItems, done: dayItems.filter(item => item.done).length }
}))
const selectedDay = computed(() => weekDays.value[selectedIndex.value])
const weekTotal = computed(() => weekDays.value.reduce((total, day) => total + day.items.length, 0))
const weekDone = computed(() => weekDays.value.reduce((total, day) => total + day.done, 0))
const dateLabel = (date: Date) => `${date.getMonth() + 1}月${date.getDate()}日`
const weekEnd = computed(() => addDays(weekStart.value, 6))
const yearLabel = computed(() => {
  const start = weekStart.value.getFullYear()
  const end = weekEnd.value.getFullYear()
  return start === end ? `${start} 年` : `${start}–${end} 年`
})

function shiftWeek(direction: number) {
  weekStart.value = addDays(weekStart.value, direction * 7)
}

function jumpToToday() {
  const now = new Date()
  weekStart.value = startOfWeek(now)
  selectedIndex.value = (now.getDay() + 6) % 7
}

async function openEditor(item?: PlanItem) {
  editing.value = Boolean(item)
  confirmingDelete.value = false
  saveError.value = ''
  draft.value = item ? { ...item } : {
    id: crypto.getRandomValues(new Uint32Array(4)).join('-'),
    date: selectedDay.value.key,
    title: '',
    notes: '',
    done: false,
  }
  await nextTick()
  dialog.value?.showModal()
  titleInput.value?.focus()
}

function commit(nextItems: PlanItem[]): boolean {
  try {
    saveItems(nextItems)
    items.value = nextItems
    saveError.value = ''
    return true
  } catch {
    saveError.value = '保存失败，请确认设备还有可用空间后重试。'
    return false
  }
}

function saveDraft() {
  if (!draft.value?.title.trim()) {
    titleInput.value?.focus()
    return
  }
  const item = { ...draft.value, title: draft.value.title.trim(), notes: draft.value.notes.trim() }
  const nextItems = editing.value
    ? items.value.map(existing => existing.id === item.id ? item : existing)
    : [...items.value, item]
  if (commit(nextItems)) {
    const index = weekDays.value.findIndex(day => day.key === item.date)
    if (index !== -1) selectedIndex.value = index
    dialog.value?.close()
  }
}

function toggleItem(item: PlanItem) {
  commit(items.value.map(existing => existing.id === item.id ? { ...existing, done: !existing.done } : existing))
}

function removeDraft() {
  if (draft.value && commit(items.value.filter(item => item.id !== draft.value?.id))) dialog.value?.close()
}
</script>

<template>
    <main class="workspace">
      <header class="page-header">
        <h1>手动计划</h1>
        <button class="button primary" :disabled="loadError" @click="openEditor()"><Plus :size="19" aria-hidden="true" />新建计划</button>
      </header>

      <section class="calendar" aria-label="选择日期">
        <div class="week-header">
          <div>
            <p class="year">{{ yearLabel }}</p>
            <h2>{{ dateLabel(weekStart) }}<span class="range-dash">—</span>{{ dateLabel(weekEnd) }}</h2>
          </div>
          <div class="week-controls">
            <button class="icon-button" aria-label="上一周" @click="shiftWeek(-1)"><ChevronLeft :size="19" aria-hidden="true" /></button>
            <button class="button today-button" @click="jumpToToday">今天</button>
            <button class="icon-button" aria-label="下一周" @click="shiftWeek(1)"><ChevronRight :size="19" aria-hidden="true" /></button>
          </div>
        </div>
        <div class="week-days">
          <button
            v-for="(day, index) in weekDays" :key="day.key" class="day-button"
            :aria-pressed="index === selectedIndex" :aria-current="day.key === todayKey ? 'date' : undefined"
            :aria-label="`${dateLabel(day.date)} ${day.label}，${day.items.length} 项计划`"
            @click="selectedIndex = index"
          >
            <span>{{ day.label }}</span>
            <strong>{{ day.date.getDate() }}</strong>
            <span class="day-dot" :class="{ 'has-items': day.items.length, 'all-done': day.done && day.done === day.items.length }"></span>
          </button>
        </div>
      </section>

      <p v-if="loadError" class="error" role="alert">无法读取本机计划，编辑已暂停。请重启应用后重试。</p>
      <p v-else-if="saveError && !draft" class="error" role="alert">{{ saveError }}</p>

      <div v-if="!loadError" class="details">
        <section class="day-plans" aria-labelledby="day-heading">
          <div class="section-header">
            <div><h2 id="day-heading">{{ selectedDay.label }}计划</h2><p>{{ dateLabel(selectedDay.date) }}<template v-if="selectedDay.key === todayKey"> · 今天</template></p></div>
            <span v-if="selectedDay.items.length" class="day-count">{{ selectedDay.done }} / {{ selectedDay.items.length }} 已完成</span>
          </div>
          <ul v-if="selectedDay.items.length" class="plan-list">
            <li v-for="item in selectedDay.items" :key="item.id" class="plan-row" :class="{ completed: item.done }">
              <button class="completion" type="button" :aria-label="item.title + '，完成状态'" :aria-pressed="item.done" @click="toggleItem(item)">
                <Check v-if="item.done" :size="19" aria-hidden="true" /><Circle v-else :size="20" aria-hidden="true" />
              </button>
              <div class="plan-text"><strong>{{ item.title }}</strong><p v-if="item.notes">{{ item.notes }}</p></div>
              <button class="icon-button edit" :aria-label="'编辑 ' + item.title" @click="openEditor(item)"><PencilLine :size="17" aria-hidden="true" /></button>
            </li>
          </ul>
          <div v-else class="empty">
            <div class="empty-icon"><CalendarPlus :size="27" :stroke-width="1.5" aria-hidden="true" /></div>
            <p>这一天还没有计划</p>
            <button class="button empty-add" @click="openEditor()"><Plus :size="16" aria-hidden="true" />添加计划</button>
          </div>
        </section>
        <aside class="progress-panel" aria-labelledby="progress-heading">
          <h2 id="progress-heading">本周进度</h2>
          <p class="progress-count"><strong>{{ weekDone }}</strong><span> / {{ weekTotal }} 项已完成</span></p>
          <progress :value="weekDone" :max="weekTotal || 1" aria-label="本周计划完成进度"></progress>
        </aside>
      </div>
    </main>

  <dialog ref="dialog" class="editor" aria-labelledby="editor-heading" @close="draft = null; saveError = ''">
    <form v-if="draft" @submit.prevent="saveDraft">
      <div class="editor-heading">
        <h2 id="editor-heading">{{ editing ? '编辑计划' : '新建计划' }}</h2>
        <button class="icon-button" type="button" aria-label="关闭" @click="dialog?.close()"><X :size="20" aria-hidden="true" /></button>
      </div>
      <label>计划名称<input ref="titleInput" v-model="draft.title" required maxlength="120" placeholder="写下要做的事" /></label>
      <label>日期<select v-model="draft.date"><option v-for="day in weekDays" :key="day.key" :value="day.key">{{ day.label }} · {{ dateLabel(day.date) }}</option></select></label>
      <label>备注<textarea v-model="draft.notes" maxlength="2000" rows="3" placeholder="选填"></textarea></label>
      <p v-if="saveError" class="error" role="alert">{{ saveError }}</p>
      <p v-if="confirmingDelete" class="error" role="status">删除这项计划后将无法恢复。</p>
      <div class="editor-actions">
        <button v-if="editing && !confirmingDelete" class="button danger" type="button" @click="confirmingDelete = true"><Trash2 :size="17" aria-hidden="true" />删除</button>
        <button v-if="confirmingDelete" class="button danger" type="button" @click="removeDraft">确认删除</button>
        <button class="button secondary cancel" type="button" @click="confirmingDelete ? confirmingDelete = false : dialog?.close()">取消</button>
        <button v-if="!confirmingDelete" class="button primary" type="submit" :disabled="!draft.title.trim()">保存计划</button>
      </div>
    </form>
  </dialog>
</template>
