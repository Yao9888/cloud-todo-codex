<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useTaskStore } from '../stores/task'
import ConfirmDialog from './ConfirmDialog.vue'
import { archiveHardDelete, archiveRestore, listArchiveMonths, listArchivedTasks } from '../utils/archiveDb'

const emit = defineEmits(['close'])

const taskStore = useTaskStore()

const tab = ref('all') // all | completed | deleted
// undefined: not initialized yet
// '': all months
// 'YYYY-MM': a specific month
const selectedYearMonth = ref(undefined)

const months = ref([])
const yearTree = computed(() => {
  const map = new Map()
  for (const m of months.value) {
    const year = String(m.yearMonth).split('-')[0]
    const arr = map.get(year) || []
    arr.push(m)
    map.set(year, arr)
  }

  const years = Array.from(map.entries())
    .sort((a, b) => String(b[0]).localeCompare(String(a[0])))
    .map(([year, items]) => {
      items.sort((a, b) => String(b.yearMonth).localeCompare(String(a.yearMonth)))
      return { year, months: items }
    })

  return years
})

const loadingMonths = ref(false)
const loadingList = ref(false)
const hasMore = ref(false)
const cursor = ref(null)
const records = ref([])
const ready = ref(false)

const showDetail = ref(false)
const selectedRecord = ref(null)

const showHardDeleteConfirm = ref(false)
const hardDeleteTarget = ref(null)

function getTodayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function tabToStatus(t) {
  if (t === 'completed') return 'completed'
  if (t === 'deleted') return 'deleted'
  return null
}

const tabLabel = computed(() => {
  if (tab.value === 'completed') return '已处理清单'
  if (tab.value === 'deleted') return '回收站'
  return '全部归档'
})

const selectedLabel = computed(() => {
  if (!selectedYearMonth.value) return '全部月份'
  const [y, m] = String(selectedYearMonth.value).split('-')
  return `${y} 年 ${Number(m)} 月`
})

async function loadMonths() {
  loadingMonths.value = true
  try {
    months.value = await listArchiveMonths()

    // Default selection: current month if exists, otherwise the most recent month.
    if (selectedYearMonth.value === undefined) {
      const todayYm = getTodayDate().slice(0, 7)
      const hasToday = months.value.some(m => m.yearMonth === todayYm)
      if (hasToday) selectedYearMonth.value = todayYm
      else if (months.value[0]) selectedYearMonth.value = months.value[0].yearMonth
      else selectedYearMonth.value = ''
    }
  } finally {
    loadingMonths.value = false
  }
}

async function reloadList() {
  records.value = []
  cursor.value = null
  hasMore.value = false
  await loadMore()
}

async function loadMore() {
  if (loadingList.value) return
  loadingList.value = true

  try {
    const status = tabToStatus(tab.value)
    const yearMonth = selectedYearMonth.value ? selectedYearMonth.value : null
    const { items, nextCursor } = await listArchivedTasks({
      yearMonth,
      status,
      limit: 50,
      cursor: cursor.value
    })

    records.value.push(...items)
    cursor.value = nextCursor
    hasMore.value = Boolean(nextCursor)
  } finally {
    loadingList.value = false
  }
}

function openRecordDetail(record) {
  selectedRecord.value = record
  showDetail.value = true
}

function closeRecordDetail() {
  showDetail.value = false
  selectedRecord.value = null
}

function formatDateTime(dt) {
  if (!dt) return ''
  const d = new Date(dt)
  if (Number.isNaN(d.getTime())) return String(dt)
  return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function formatDate(dt) {
  if (!dt) return ''
  const d = new Date(dt)
  if (Number.isNaN(d.getTime())) return String(dt).slice(0, 10)
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

async function handleRestore(record) {
  if (!record) return

  const restored = await archiveRestore(record.id)
  if (!restored) return

  if (restored.status === 'completed') {
    taskStore.restoreTaskFromArchive(restored.snapshot, { dueDate: getTodayDate() })
  } else {
    taskStore.restoreTaskFromArchive(restored.snapshot)
  }

  closeRecordDetail()
  await loadMonths()
  await reloadList()
}

function askHardDelete(record) {
  hardDeleteTarget.value = record
  showHardDeleteConfirm.value = true
}

async function confirmHardDelete() {
  const target = hardDeleteTarget.value
  hardDeleteTarget.value = null
  showHardDeleteConfirm.value = false
  if (!target) return

  await archiveHardDelete(target.id)
  closeRecordDetail()
  await loadMonths()
  await reloadList()
}

function cancelHardDelete() {
  hardDeleteTarget.value = null
  showHardDeleteConfirm.value = false
}

const sentinel = ref(null)
let observer = null

onMounted(async () => {
  await loadMonths()
  await reloadList()
  ready.value = true

  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(async (entries) => {
      const entry = entries[0]
      if (!entry?.isIntersecting) return
      if (hasMore.value && !loadingList.value) await loadMore()
    }, { root: null, rootMargin: '300px', threshold: 0 })

    if (sentinel.value) observer.observe(sentinel.value)
  }
})

onUnmounted(() => {
  if (observer) observer.disconnect()
})

watch([tab, selectedYearMonth], async () => {
  if (!ready.value) return
  await reloadList()
})
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="archive-modal hand-drawn-card">
      <div class="modal-header">
        <h2 class="handwritten-title">🗄️ 归档</h2>
        <button class="hand-drawn-btn icon-btn" @click="emit('close')">✕</button>
      </div>

      <div class="archive-toolbar">
        <div class="tabs">
          <button class="hand-drawn-btn tab-btn" :class="{ active: tab === 'all' }" @click="tab = 'all'">
            全部归档
          </button>
          <button class="hand-drawn-btn tab-btn" :class="{ active: tab === 'completed' }" @click="tab = 'completed'">
            已处理清单
          </button>
          <button class="hand-drawn-btn tab-btn" :class="{ active: tab === 'deleted' }" @click="tab = 'deleted'">
            回收站
          </button>
        </div>
        <div class="toolbar-meta">
          <span class="pill">{{ tabLabel }}</span>
          <span class="pill subtle">{{ selectedLabel }}</span>
          <span class="pill subtle">当前 {{ records.length }} 条</span>
        </div>
      </div>

      <div class="archive-body">
        <aside class="archive-sidebar">
          <div class="sidebar-title">按年月</div>

          <button
            class="month-btn hand-drawn-btn"
            :class="{ selected: selectedYearMonth === '' }"
            @click="selectedYearMonth = ''"
          >
            全部
          </button>

          <div v-if="loadingMonths" class="sidebar-loading">加载中...</div>

          <div v-else class="year-tree">
            <details
              v-for="y in yearTree"
              :key="y.year"
              class="year-group"
              :open="true"
            >
              <summary class="year-summary">{{ y.year }} 年</summary>
              <div class="months-list">
                <button
                  v-for="m in y.months"
                  :key="m.yearMonth"
                  class="month-btn hand-drawn-btn"
                  :class="{ selected: selectedYearMonth === m.yearMonth }"
                  @click="selectedYearMonth = m.yearMonth"
                  :title="m.yearMonth"
                >
                  {{ Number(String(m.yearMonth).split('-')[1]) }} 月
                  <span class="month-count">{{ m.total }}</span>
                </button>
              </div>
            </details>
          </div>
        </aside>

        <main class="archive-list">
          <div class="list-header hand-drawn-card">
            <div class="list-title">
              <div class="list-main-title">{{ tabLabel }}</div>
              <div class="list-subtitle">{{ selectedLabel }}，按时间倒序</div>
            </div>
            <div class="list-actions">
              <button class="hand-drawn-btn" :disabled="loadingList" @click="reloadList">
                {{ loadingList ? '刷新中...' : '刷新' }}
              </button>
            </div>
          </div>

          <div v-if="records.length === 0 && !loadingList" class="empty-state">
            <div class="empty-icon">📦</div>
            <p>暂无归档记录</p>
            <p class="hint">完成或删除任务后，会自动进入归档。</p>
          </div>

          <div v-for="r in records" :key="r.id" class="archive-item hand-drawn-card" @click="openRecordDetail(r)">
            <div class="item-left">
              <div class="status-icon" :class="r.status">
                {{ r.status === 'deleted' ? '🗑️' : '✓' }}
              </div>
            </div>

            <div class="item-main">
              <div class="item-title-row">
                <div class="item-title">{{ r.snapshot?.title || '(无标题)' }}</div>
                <div class="item-badges">
                  <span v-if="r.status === 'deleted'" class="badge deleted">已删除</span>
                  <span v-else class="badge completed">已完成</span>
                </div>
              </div>

              <div v-if="r.snapshot?.description" class="item-desc">{{ r.snapshot.description }}</div>

              <div class="item-meta">
                <span v-if="r.status === 'deleted'">删除时间：{{ formatDateTime(r.snapshot?.deletedAt || r.archivedAt) }}</span>
                <span v-else>完成时间：{{ formatDateTime(r.snapshot?.completedAt || r.archivedAt) }}</span>
                <span v-if="r.snapshot?.dueDate">原截止：{{ formatDate(r.snapshot.dueDate) }}</span>
                <span v-if="r.snapshot?.tags?.length">标签：{{ r.snapshot.tags.join('，') }}</span>
              </div>
            </div>

            <div class="item-right">
              <button class="hand-drawn-btn small-btn" @click.stop="openRecordDetail(r)">详情</button>
            </div>
          </div>

          <div ref="sentinel" class="sentinel"></div>

          <div v-if="hasMore" class="load-more">
            <button class="hand-drawn-btn" :disabled="loadingList" @click="loadMore">
              {{ loadingList ? '加载中...' : '加载更多' }}
            </button>
          </div>
        </main>
      </div>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="showDetail" class="detail-overlay" @click.self="closeRecordDetail">
      <div class="detail-modal hand-drawn-card">
        <div class="modal-header">
          <h3 class="handwritten-title">🧾 快照详情</h3>
          <button class="hand-drawn-btn icon-btn" @click="closeRecordDetail">✕</button>
        </div>

        <div v-if="selectedRecord" class="detail-body">
          <div class="detail-row">
            <div class="detail-label">标题</div>
            <div class="detail-value">{{ selectedRecord.snapshot?.title || '(无标题)' }}</div>
          </div>

          <div v-if="selectedRecord.snapshot?.description" class="detail-row">
            <div class="detail-label">备注</div>
            <div class="detail-value">{{ selectedRecord.snapshot.description }}</div>
          </div>

          <div class="detail-grid">
            <div class="detail-row">
              <div class="detail-label">状态</div>
              <div class="detail-value">
                <span :class="['badge', selectedRecord.status === 'deleted' ? 'deleted' : 'completed']">
                  {{ selectedRecord.status === 'deleted' ? '已删除' : '已完成' }}
                </span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-label">创建时间</div>
              <div class="detail-value">{{ formatDateTime(selectedRecord.snapshot?.createdAt) }}</div>
            </div>

            <div v-if="selectedRecord.status === 'completed'" class="detail-row">
              <div class="detail-label">完成时间</div>
              <div class="detail-value">{{ formatDateTime(selectedRecord.snapshot?.completedAt || selectedRecord.archivedAt) }}</div>
            </div>

            <div v-else class="detail-row">
              <div class="detail-label">删除时间</div>
              <div class="detail-value">{{ formatDateTime(selectedRecord.snapshot?.deletedAt || selectedRecord.archivedAt) }}</div>
            </div>

            <div class="detail-row">
              <div class="detail-label">原截止日期</div>
              <div class="detail-value">{{ selectedRecord.snapshot?.dueDate ? formatDate(selectedRecord.snapshot.dueDate) : '无' }}</div>
            </div>

            <div class="detail-row">
              <div class="detail-label">原优先级</div>
              <div class="detail-value">{{ selectedRecord.snapshot?.priority || 'normal' }}</div>
            </div>
          </div>

          <div v-if="selectedRecord.snapshot?.tags?.length" class="detail-row">
            <div class="detail-label">原始标签</div>
            <div class="detail-value tags">
              <span v-for="t in selectedRecord.snapshot.tags" :key="t" class="tag">{{ t }}</span>
            </div>
          </div>

          <div v-if="selectedRecord.snapshot?.subtasks?.length" class="detail-row">
            <div class="detail-label">子任务</div>
            <div class="detail-value">
              <div v-for="st in selectedRecord.snapshot.subtasks" :key="st.id" class="subtask">
                <span class="subtask-check">{{ st.completed ? '✓' : '○' }}</span>
                <span :class="{ done: st.completed }">{{ st.title }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="detail-footer">
          <button class="hand-drawn-btn" @click="closeRecordDetail">关闭</button>
          <button
            v-if="selectedRecord"
            class="hand-drawn-btn primary"
            @click="handleRestore(selectedRecord)"
          >
            {{ selectedRecord?.status === 'deleted' ? '恢复' : '重新开启' }}
          </button>
          <button
            v-if="selectedRecord && selectedRecord.status === 'deleted' && tab === 'deleted'"
            class="hand-drawn-btn danger"
            @click="askHardDelete(selectedRecord)"
            title="彻底删除（不可恢复）"
          >
            彻底删除
          </button>
        </div>
      </div>
    </div>
  </Teleport>

  <ConfirmDialog
    v-if="showHardDeleteConfirm"
    title="永久删除"
    message="该操作会彻底删除此归档记录，且不可恢复。确定继续吗？"
    confirm-text="永久删除"
    cancel-text="取消"
    type="warning"
    @confirm="confirmHardDelete"
    @cancel="cancelHardDelete"
    @close="cancelHardDelete"
  />
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
  backdrop-filter: blur(4px);
}

.archive-modal {
  width: 100%;
  max-width: 980px;
  max-height: 90vh;
  overflow: hidden;
  animation: modalSlideIn 0.3s ease-out;
  display: flex;
  flex-direction: column;
}

@keyframes modalSlideIn {
  from {
    opacity: 0;
    transform: translateY(-16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 1rem;
  border-bottom: 2px solid var(--theme-border);
  margin-bottom: 0.75rem;
  position: sticky;
  top: 0;
  background: var(--theme-surface);
  z-index: 10;
}

.archive-toolbar {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--theme-border);
  flex-wrap: wrap;
}

.tabs {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.toolbar-meta {
  margin-left: auto;
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  align-items: center;
}

.pill {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text);
  font-weight: 600;
}

.pill.subtle {
  color: var(--theme-text-light);
  font-weight: 500;
}

.tab-btn.active {
  background: var(--theme-primary-dark);
  color: white;
  border-color: var(--theme-text);
}

.archive-body {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 0.75rem;
  min-height: 0;
  flex: 1;
}

.archive-sidebar {
  border-right: 1px solid var(--theme-border);
  padding-right: 0.75rem;
  overflow: auto;
  min-height: 0;
}

.sidebar-title {
  font-weight: 700;
  color: var(--theme-text-light);
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
}

.sidebar-loading {
  padding: 0.75rem;
  color: var(--theme-text-light);
}

.year-group {
  margin-top: 0.5rem;
}

.year-summary {
  cursor: pointer;
  font-weight: 700;
  color: var(--theme-text);
  padding: 0.25rem 0;
}

.months-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.5rem 0 0.25rem;
}

.month-btn {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.month-btn.selected {
  background: var(--theme-primary-light);
  border-color: var(--theme-primary);
}

.month-count {
  font-weight: 700;
  color: var(--theme-text-light);
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  margin-bottom: 0.75rem;
}

.list-main-title {
  font-weight: 800;
  font-size: 1.05rem;
}

.list-subtitle {
  color: var(--theme-text-light);
  font-size: 0.85rem;
  margin-top: 0.15rem;
}

.list-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.archive-list {
  overflow: auto;
  min-height: 0;
  padding-right: 0.25rem;
}

.archive-item {
  display: grid;
  grid-template-columns: 48px 1fr auto;
  gap: 0.75rem;
  padding: 0.75rem;
  cursor: pointer;
  margin-bottom: 0.75rem;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.archive-item:hover {
  transform: translateY(-1px);
  box-shadow: 4px 4px 0 var(--theme-shadow);
}

.status-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  border: 2px solid var(--theme-border);
  background: var(--theme-bg);
}

.status-icon.completed {
  color: #10b981;
  border-color: #10b981;
}

.status-icon.deleted {
  color: #ef4444;
  border-color: #ef4444;
}

.item-title-row {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  align-items: baseline;
}

.item-title {
  font-weight: 800;
  word-break: break-word;
}

.item-desc {
  color: var(--theme-text-light);
  font-size: 0.875rem;
  margin-top: 0.25rem;
  word-break: break-word;
}

.item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: var(--theme-text-light);
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text-light);
}

.badge.completed {
  border-color: rgba(16, 185, 129, 0.6);
  color: #10b981;
}

.badge.deleted {
  border-color: rgba(239, 68, 68, 0.6);
  color: #ef4444;
}

.small-btn {
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 1rem 0;
}

.sentinel {
  height: 1px;
}

.empty-state {
  text-align: center;
  padding: 4rem 2rem;
  color: var(--theme-text-light);
}

.empty-icon {
  font-size: 3rem;
  margin-bottom: 0.75rem;
}

.empty-state .hint {
  font-size: 0.875rem;
}

/* Detail modal */
.detail-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 1rem;
  backdrop-filter: blur(4px);
}

.detail-modal {
  width: 100%;
  max-width: 720px;
  max-height: 90vh;
  overflow: auto;
  animation: modalSlideIn 0.2s ease-out;
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.detail-row {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: var(--theme-bg);
  border: 1px solid var(--theme-border);
  border-radius: 12px;
}

.detail-label {
  width: 90px;
  color: var(--theme-text-light);
  font-weight: 700;
  flex-shrink: 0;
}

.detail-value {
  flex: 1;
  word-break: break-word;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tag {
  display: inline-flex;
  align-items: center;
  background: var(--theme-surface);
  padding: 0.25rem 0.5rem;
  border-radius: 8px;
  border: 1px solid var(--theme-border);
  font-size: 0.8rem;
}

.subtask {
  display: flex;
  gap: 0.5rem;
  padding: 0.25rem 0;
}

.subtask-check {
  width: 18px;
  text-align: center;
  font-weight: 800;
}

.subtask .done {
  text-decoration: line-through;
  color: var(--theme-text-light);
}

.detail-footer {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
  padding-top: 1rem;
  border-top: 2px solid var(--theme-border);
  margin-top: 1rem;
}

.hand-drawn-btn.danger {
  background: rgba(239, 68, 68, 0.12);
  border-color: rgba(239, 68, 68, 0.5);
  color: #ef4444;
}

@media (max-width: 820px) {
  .archive-body {
    grid-template-columns: 1fr;
  }

  .archive-sidebar {
    border-right: none;
    padding-right: 0;
    border-bottom: 1px solid var(--theme-border);
    padding-bottom: 0.75rem;
  }

  .toolbar-meta {
    margin-left: 0;
  }
}

@media (max-width: 640px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
