<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, CalendarRange, ClipboardCopy, Download, FileSpreadsheet, FileUp, Plus, Share2, X } from 'lucide-vue-next'
import { dayMs, groups, inferWeek, iso, monday, parseIso, suggest } from './weekly-excel/schedule.js'
import { fields, headers, readRows, writeRows } from './weekly-excel/workbook.js'
import { saveWorkbook, shareWorkbook, workbookShareMode } from './weekly-excel/download'
import type { GroupId, WorkbookRow, WorkbookValues } from './weekly-excel/types'
import { isAndroid, type SharedWorkbook } from './native'
import { isWeb } from './weekly-excel/web-share'

const props = defineProps<{ sharedWorkbook?: SharedWorkbook }>()
const emit = defineEmits<{ sharedHandled: [] }>()

type Entry = WorkbookRow & { id: number; group: GroupId | null }
type ReviewRow = { entry: Entry; issues: string[] }
type Bucket = { id: GroupId | 'pending'; label: string; rows: ReviewRow[] }
type EditMode = 'add' | 'edit' | 'copy'

const input = ref<HTMLInputElement>()
const review = ref<HTMLElement>()
const editor = ref<HTMLDialogElement>()
const taskInput = ref<HTMLTextAreaElement>()
const entries = ref<Entry[]>([])
const week = ref<number | null>(null)
const sourceName = ref('')
const importWarnings = ref<string[]>([])
const importError = ref('')
const exportError = ref('')
const exportStatus = ref('')
const busy = ref<'reading' | 'saving' | 'sharing' | null>(null)
const shareMode = workbookShareMode()
const canReceiveChatFiles = isWeb || isAndroid || !!window.DhsNative?.takeSharedWorkbook
const installedWebApp = isWeb && window.matchMedia('(display-mode: standalone)').matches
const showChatHelp = ref(false)
const dragging = ref(false)
const draft = ref<(WorkbookValues & { group: GroupId | null })>()
const draftEntry = ref<Entry>()
const mode = ref<EditMode>('add')
const removing = ref(false)
let nextId = 0

const buckets = computed(() => {
  if (week.value === null) return []
  const ordered: Bucket[] = [{ id: 'pending', label: '待确认分组', rows: [] }]
  ordered.push(...groups.map(group => ({ ...group, rows: [] })))
  const byId = new Map(ordered.map(group => [group.id, group]))
  for (const entry of entries.value) {
    const result = suggest(entry, week.value)
    const bucket = byId.get(entry.group ?? result.group ?? 'pending')
    bucket?.rows.push({ entry, issues: entry.group ? [] : result.problems })
  }
  return ordered
})
const pending = computed(() => buckets.value[0]?.rows.length ?? 0)
const flagged = computed(() => buckets.value.slice(1).flatMap(bucket => bucket.rows).filter(row => row.issues.length).length)
const visibleBuckets = computed(() => buckets.value.filter(bucket => bucket.rows.length > 0))
const editorTitle = computed(() => mode.value === 'edit' ? '编辑事项' : mode.value === 'copy' ? '复制到学期重点' : '新增事项')
const emptyValues: WorkbookValues = { category: '', task: '', owner: '', time: '', location: '', helpers: '' }

async function importFile(file: File | undefined) {
  if (!file || busy.value) return
  if (!/\.xlsx$/i.test(file.name) || file.size > 25 * 1024 * 1024) {
    importError.value = '请选择 25 MB 以内的 .xlsx 文件。'
    return
  }
  if (sourceName.value && !window.confirm('更换文件会替换当前预览和修改。继续导入吗？')) return

  busy.value = 'reading'
  importError.value = ''
  exportError.value = ''
  exportStatus.value = ''
  try {
    const { rows, warnings } = await readRows(await file.arrayBuffer())
    const inferred = inferWeek(rows)
    entries.value = rows.map(row => ({ ...row, id: ++nextId, group: null }))
    week.value = inferred
    sourceName.value = file.name
    importWarnings.value = warnings
    await nextTick()
    review.value?.focus()
  } catch (error) {
    const message = error instanceof Error && /[\u4e00-\u9fff]/.test(error.message)
      ? error.message : '此文件无法读取，请用 Excel 或 WPS 另存为 .xlsx 后重试。'
    importError.value = sourceName.value ? `${message} 当前预览仍可继续使用。` : message
  } finally {
    busy.value = null
  }
}

watch([() => props.sharedWorkbook, busy], ([shared, operation]) => {
  if (!shared || operation) return

  emit('sharedHandled')
  if ('error' in shared) {
    importError.value = shared.error
    return
  }

  showChatHelp.value = false
  if (shared instanceof File) {
    void importFile(shared)
    return
  }

  try {
    const content = Uint8Array.from(atob(shared.content), char => char.charCodeAt(0))
    void importFile(new File([content], shared.name))
  } catch {
    importError.value = '无法读取分享的 Excel，请重新分享文件。'
  }
}, { immediate: true })

function selectFile(event: Event) {
  const control = event.target as HTMLInputElement
  const file = control.files?.[0]
  control.value = ''
  void importFile(file)
}

function dropFile(event: DragEvent) {
  dragging.value = false
  const files = event.dataTransfer?.files
  if (files && files.length > 1) {
    importError.value = '请一次选择一个 Excel 文件。'
    return
  }
  void importFile(files?.[0])
}

function chooseWeek(event: Event) {
  const control = event.target as HTMLInputElement
  const selected = parseIso(control.value)
  if (selected !== null) week.value = monday(selected)
  if (week.value !== null) control.value = iso(week.value)
}

async function openEditor(action: EditMode, entry?: Entry) {
  mode.value = action
  draftEntry.value = entry
  draft.value = { ...(entry ?? emptyValues), group: action === 'copy' ? 'focus' : entry?.group ?? null }
  removing.value = false
  await nextTick()
  editor.value?.showModal()
  taskInput.value?.focus()
}

function saveEntry() {
  if (!draft.value?.task.trim()) return
  const edited = { ...draft.value }
  for (const field of fields) edited[field] = edited[field].trim()
  const previous = draftEntry.value
  if (mode.value === 'edit' && previous) {
    const sourceLabels = ['板块', '事项', '负责人', '完成节点', '地点', '主要协助者']
    const invalid = (previous.invalid ?? []).filter(label => !edited[fields[sourceLabels.indexOf(label)]])
    Object.assign(previous, edited, { invalid })
  } else {
    const values = { ...emptyValues }
    for (const field of fields) values[field] = edited[field]
    entries.value.push({ ...values, group: edited.group, id: ++nextId })
  }
  editor.value?.close()
}

function deleteEntry() {
  if (!removing.value) {
    removing.value = true
    return
  }
  entries.value = entries.value.filter(entry => entry.id !== draftEntry.value?.id)
  editor.value?.close()
}

function moveEntry(bucket: Bucket, position: number, offset: number) {
  const neighbor = bucket.rows[position + offset]
  if (!neighbor) return
  const left = entries.value.indexOf(bucket.rows[position].entry)
  const right = entries.value.indexOf(neighbor.entry)
  const reordered = [...entries.value]
  reordered[left] = neighbor.entry
  reordered[right] = bucket.rows[position].entry
  entries.value = reordered
}

async function exportWorkbook(action: 'save' | 'share') {
  if (busy.value || pending.value || !entries.value.length) return
  busy.value = action === 'save' ? 'saving' : 'sharing'
  exportError.value = ''
  exportStatus.value = ''
  try {
    const rows = buckets.value.flatMap(bucket => bucket.id === 'pending'
      ? [] : [{ id: bucket.id, label: bucket.label, rows: bucket.rows.map(({ entry }) => entry) }])
    const filename = sourceName.value.replace(/\.xlsx$/i, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 110)
    const file = writeRows(rows)
    const name = `${filename || '周计划'}-整理版.xlsx`
    if (action === 'share') {
      const result = await shareWorkbook(file, name)
      if (result === 'copied') exportStatus.value = '已复制 Excel 附件。在微信或企业微信聊天窗口按 Ctrl+V。'
      if (result === 'shared') exportStatus.value = '请在系统分享面板中选择微信或企业微信。'
    } else {
      const result = await saveWorkbook(file, name)
      exportStatus.value = result === 'saved' ? '整理版 Excel 已保存。' :
        result === 'downloaded' ? '已发起下载，请查看浏览器下载记录。' : '已取消保存。'
    }
  } catch {
    exportError.value = action === 'share'
      ? '无法分享 Excel。可以先导出文件，再从微信或企业微信添加附件。'
      : '无法保存整理版 Excel，请检查目标位置或更换位置后重试。'
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <main class="workspace excel-workspace">
    <header class="page-header excel-header">
      <div>
        <h1>周计划整理</h1>
        <p>导入学校周计划，核对分组后导出整理版 Excel。</p>
      </div>
    </header>

    <section class="import-panel" aria-labelledby="import-heading">
      <div class="import-heading">
        <div class="import-icon"><FileSpreadsheet :size="25" aria-hidden="true" /></div>
        <div><h2 id="import-heading">导入工作计划</h2><p>读取 Sheet1 · 支持 25 MB 以内的 .xlsx 文件</p></div>
      </div>
      <div class="upload-zone" :class="{ dragging }" @dragover.prevent="dragging = true" @dragleave.self="dragging = false" @drop.prevent="dropFile">
        <FileUp :size="28" :stroke-width="1.45" aria-hidden="true" />
        <p>{{ sourceName || '将 Excel 拖到这里' }}</p>
        <input ref="input" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden @change="selectFile" />
        <button type="button" class="button primary" :disabled="!!busy" @click="input?.click()">
          {{ busy === 'reading' ? '正在读取…' : sourceName ? '更换 Excel 文件' : '选择 Excel 文件' }}
        </button>
        <button
          v-if="canReceiveChatFiles" type="button" class="button secondary"
          aria-controls="chat-import-help" :aria-expanded="showChatHelp" @click="showChatHelp = !showChatHelp"
        >从微信或企微导入</button>
        <p v-if="showChatHelp" id="chat-import-help">
          <template v-if="isWeb">
            <template v-if="!installedWebApp">请先用 Android Chrome 打开本网站，在浏览器菜单中安装「DHS 工具箱网页版」。</template>
            在微信或企业微信中打开 .xlsx 附件，点「分享」并选择「DHS 工具箱网页版」。
          </template>
          <template v-else>在微信或企业微信中打开 .xlsx 附件，点「分享」或「用其他应用打开」，选择「DHS 工具箱」。</template>
          如果列表没有显示本应用，请先保存附件，再选择 Excel 文件。
        </p>
      </div>
      <p v-if="importError" class="error" role="alert">{{ importError }}</p>
      <ul v-if="importWarnings.length" class="import-warnings">
        <li v-for="warning in importWarnings" :key="warning">{{ warning }}</li>
      </ul>
    </section>

    <section v-if="week !== null" class="excel-review" aria-labelledby="review-heading">
      <div class="review-header">
        <div>
          <h2 id="review-heading" ref="review" tabindex="-1">整理预览</h2>
          <p aria-live="polite">{{ entries.length }} 项工作 <template v-if="pending">· {{ pending }} 项待分组</template></p>
        </div>
        <div class="review-actions">
          <button class="button secondary" type="button" :disabled="!!busy" @click="openEditor('add')"><Plus :size="17" aria-hidden="true" />新增事项</button>
          <button v-if="shareMode" class="button secondary" type="button" :disabled="!!busy || !!pending || !entries.length" @click="exportWorkbook('share')">
            <ClipboardCopy v-if="shareMode === 'copy'" :size="17" aria-hidden="true" />
            <Share2 v-else :size="17" aria-hidden="true" />
            {{ busy === 'sharing' ? '正在准备…' : shareMode === 'copy' ? '复制 Excel 附件' : '分享 Excel' }}
          </button>
          <button class="button primary" type="button" :disabled="!!busy || !!pending || !entries.length" @click="exportWorkbook('save')">
            <Download :size="17" aria-hidden="true" />{{ busy === 'saving' ? '等待保存…' : '导出整理版 Excel' }}
          </button>
        </div>
      </div>
      <div class="review-settings">
        <CalendarRange :size="19" aria-hidden="true" />
        <label>整理周 <input type="date" :value="iso(week)" :disabled="!!busy" @change="chooseWeek" /></label>
        <span>{{ iso(week) }} 至 {{ iso(week + 6 * dayMs) }}</span>
      </div>
      <p v-if="pending" class="review-notice" role="status">请为待确认事项选择分组后再导出。</p>
      <p v-else-if="flagged" class="review-notice" role="status">有 {{ flagged }} 项需要核对。导出时会采用当前分组。</p>
      <p v-if="exportError" class="error" role="alert">{{ exportError }}</p>
      <p v-if="exportStatus" class="export-status" role="status">{{ exportStatus }}</p>
      <div v-for="bucket in visibleBuckets" :key="bucket.id" class="excel-group">
        <div class="excel-group-heading"><h3>{{ bucket.label }}</h3><span>{{ bucket.rows.length }} 项</span></div>
        <div class="excel-table-wrap" tabindex="0" role="region" :aria-label="bucket.label + '事项'">
          <table>
            <thead><tr><th v-for="header in headers.slice(1)" :key="header" scope="col">{{ header }}</th><th scope="col">操作</th></tr></thead>
            <tbody>
              <tr v-for="({ entry, issues }, index) in bucket.rows" :key="entry.id">
                <td v-for="field in fields" :key="field">
                  <template v-if="field === 'task'"><strong>{{ entry.task }}</strong><small v-if="issues.length">{{ issues.join('；') }}</small></template>
                  <template v-else>{{ entry[field] }}</template>
                </td>
                <td>
                  <div class="row-actions">
                    <button class="button text-button" type="button" :disabled="!!busy" @click="openEditor('edit', entry)">编辑</button>
                    <button v-if="bucket.id !== 'focus'" class="button text-button" type="button" :disabled="!!busy" @click="openEditor('copy', entry)">复制到重点</button>
                    <button class="icon-button" type="button" :disabled="!!busy || index === 0" aria-label="上移事项" @click="moveEntry(bucket, index, -1)"><ArrowUp :size="15" aria-hidden="true" /></button>
                    <button class="icon-button" type="button" :disabled="!!busy || index === bucket.rows.length - 1" aria-label="下移事项" @click="moveEntry(bucket, index, 1)"><ArrowDown :size="15" aria-hidden="true" /></button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p v-if="!entries.length" class="export-status">当前没有事项，可以新增事项。</p>
    </section>

    <dialog ref="editor" class="editor excel-editor" aria-labelledby="excel-editor-heading" @close="draft = undefined; draftEntry = undefined">
      <form v-if="draft" @submit.prevent="saveEntry">
        <div class="editor-heading">
          <div><h2 id="excel-editor-heading">{{ editorTitle }}</h2><p v-if="draftEntry?.source">来自 Sheet1 第 {{ draftEntry.source }} 行</p></div>
          <button class="icon-button" type="button" aria-label="关闭" @click="editor?.close()"><X :size="19" aria-hidden="true" /></button>
        </div>
        <label>分组<select v-model="draft.group"><option :value="null">自动判断</option><option v-for="group in groups" :key="group.id" :value="group.id">{{ group.label }}</option></select></label>
        <label>事项<textarea ref="taskInput" v-model="draft.task" required rows="3"></textarea></label>
        <div class="excel-editor-fields">
          <label>版块<input v-model="draft.category" /></label>
          <label>负责人<input v-model="draft.owner" /></label>
          <label>时间节点<input v-model="draft.time" placeholder="如 周二上午 9:00" /></label>
          <label>地点<input v-model="draft.location" /></label>
        </div>
        <label>主要协作者<input v-model="draft.helpers" /></label>
        <p v-if="removing" class="error" role="status">这项工作将从本次整理结果中移除。</p>
        <div class="editor-actions">
          <button v-if="mode === 'edit'" class="button danger" type="button" @click="deleteEntry">{{ removing ? '确认删除' : '删除事项' }}</button>
          <button class="button secondary cancel" type="button" @click="removing ? removing = false : editor?.close()">取消</button>
          <button v-if="!removing" class="button primary" :disabled="!draft.task.trim()" type="submit">保存事项</button>
        </div>
      </form>
    </dialog>
  </main>
</template>
