<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useTaskStore } from '../stores/task'
import ConfirmDialog from './ConfirmDialog.vue'
import { archiveHardDelete, archiveRestore, listArchivedTasks } from '../utils/archiveDb'

const props = defineProps({
  mode: {
    type: String,
    default: 'archived', // archived | trash
    validator: (v) => ['archived', 'trash'].includes(v)
  },
  query: {
    type: String,
    default: ''
  }
})

const taskStore = useTaskStore()

const status = computed(() => (props.mode === 'trash' ? 'deleted' : 'completed'))
const title = computed(() => (props.mode === 'trash' ? '回收站搜索结果' : '已归档搜索结果'))

const loading = ref(false)
const cursor = ref(null)
const hasMore = ref(false)
const results = ref([])
const scanned = ref(0)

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

function normalizeText(s) {
  return String(s || '').toLowerCase()
}

function recordMatches(record, q) {
  const query = normalizeText(q).trim()
  if (!query) return false

  const snap = record?.snapshot || {}
  const hay = [
    snap.title,
    snap.description,
    Array.isArray(snap.tags) ? snap.tags.join(' ') : ''
  ]
    .map(normalizeText)
    .join(' ')

  return hay.includes(query)
}

function formatDateTime(dt) {
  if (!dt) return ''
  const d = new Date(dt)
  if (Number.isNaN(d.getTime())) return String(dt)
  return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function openDetail(r) {
  selectedRecord.value = r
  showDetail.value = true
}

function closeDetail() {
  selectedRecord.value = null
  showDetail.value = false
}

async function resetAndSearch() {
  results.value = []
  cursor.value = null
  hasMore.value = false
  scanned.value = 0

  if (!props.query?.trim()) return
  await loadMore()
}

async function loadMore() {
  if (loading.value) return
  if (!props.query?.trim()) return
  loading.value = true

  try {
    // Scan in chunks; keep going until we find enough matches or run out.
    const targetNewMatches = 30
    const pageSize = 200
    let safety = 0

    while (safety < 10) {
      safety++
      const { items, nextCursor } = await listArchivedTasks({
        status: status.value,
        yearMonth: null,
        limit: pageSize,
        cursor: cursor.value
      })

      scanned.value += items.length
      const matches = items.filter(r => recordMatches(r, props.query))
      results.value.push(...matches)

      cursor.value = nextCursor
      hasMore.value = Boolean(nextCursor)

      if (matches.length >= targetNewMatches) break
      if (!nextCursor) break
    }
  } finally {
    loading.value = false
  }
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

  closeDetail()
  await resetAndSearch()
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
  closeDetail()
  await resetAndSearch()
}

function cancelHardDelete() {
  hardDeleteTarget.value = null
  showHardDeleteConfirm.value = false
}

onMounted(async () => {
  await resetAndSearch()
})

watch(() => [props.mode, props.query], async () => {
  await resetAndSearch()
})
</script>

<template>
  <div class="search-panel">
    <div class="panel-head">
      <div class="panel-title">{{ title }}</div>
      <div class="panel-meta">
        <span class="pill">匹配 {{ results.length }} 条</span>
        <span class="pill subtle">扫描 {{ scanned }} 条</span>
      </div>
    </div>

    <div v-if="!query.trim()" class="search-hint">
      输入关键字开始搜索（只搜索标题、备注、标签）。
    </div>

    <div v-else-if="results.length === 0 && !loading" class="search-hint">
      暂无匹配结果。
    </div>

    <div v-for="r in results" :key="r.id" class="result-item hand-drawn-card" @click="openDetail(r)">
      <div class="result-title">{{ r.snapshot?.title || '(无标题)' }}</div>
      <div v-if="r.snapshot?.description" class="result-desc">{{ r.snapshot.description }}</div>
      <div class="result-meta">
        <span v-if="r.status === 'deleted'">删除：{{ formatDateTime(r.snapshot?.deletedAt || r.archivedAt) }}</span>
        <span v-else>完成：{{ formatDateTime(r.snapshot?.completedAt || r.archivedAt) }}</span>
        <span v-if="r.snapshot?.tags?.length">标签：{{ r.snapshot.tags.join('，') }}</span>
      </div>
    </div>

    <div class="panel-actions">
      <button class="hand-drawn-btn" :disabled="loading || !hasMore" @click="loadMore">
        {{ loading ? '加载中...' : (hasMore ? '加载更多匹配' : '没有更多了') }}
      </button>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="showDetail" class="detail-overlay" @click.self="closeDetail">
      <div class="detail-modal hand-drawn-card">
        <div class="modal-header">
          <h3 class="handwritten-title">🧾 快照详情</h3>
          <button class="hand-drawn-btn icon-btn" @click="closeDetail">✕</button>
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

          <div class="detail-row">
            <div class="detail-label">状态</div>
            <div class="detail-value">
              <span :class="['badge', selectedRecord.status === 'deleted' ? 'deleted' : 'completed']">
                {{ selectedRecord.status === 'deleted' ? '已删除' : '已完成' }}
              </span>
            </div>
          </div>

          <div class="detail-row">
            <div class="detail-label">{{ selectedRecord.status === 'deleted' ? '删除时间' : '完成时间' }}</div>
            <div class="detail-value">
              {{ formatDateTime(selectedRecord.status === 'deleted' ? (selectedRecord.snapshot?.deletedAt || selectedRecord.archivedAt) : (selectedRecord.snapshot?.completedAt || selectedRecord.archivedAt)) }}
            </div>
          </div>

          <div v-if="selectedRecord.snapshot?.tags?.length" class="detail-row">
            <div class="detail-label">标签</div>
            <div class="detail-value tags">
              <span v-for="t in selectedRecord.snapshot.tags" :key="t" class="tag">{{ t }}</span>
            </div>
          </div>
        </div>

        <div class="detail-footer">
          <button class="hand-drawn-btn" @click="closeDetail">关闭</button>
          <button class="hand-drawn-btn primary" @click="handleRestore(selectedRecord)">
            {{ selectedRecord?.status === 'deleted' ? '恢复' : '重新开启' }}
          </button>
          <button
            v-if="selectedRecord && selectedRecord.status === 'deleted'"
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
.search-panel {
  margin-top: 0.75rem;
  border-top: 1px solid var(--theme-border);
  padding-top: 0.75rem;
}

.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}

.panel-title {
  font-weight: 800;
  color: var(--theme-text);
}

.panel-meta {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.pill {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.78rem;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text);
  font-weight: 600;
}

.pill.subtle {
  color: var(--theme-text-light);
  font-weight: 500;
}

.search-hint {
  padding: 0.75rem;
  color: var(--theme-text-light);
  background: var(--theme-bg);
  border: 1px solid var(--theme-border);
  border-radius: 12px;
}

.result-item {
  padding: 0.75rem;
  cursor: pointer;
  margin-top: 0.6rem;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.result-item:hover {
  transform: translateY(-1px);
  box-shadow: 4px 4px 0 var(--theme-shadow);
}

.result-title {
  font-weight: 800;
  word-break: break-word;
}

.result-desc {
  color: var(--theme-text-light);
  font-size: 0.875rem;
  margin-top: 0.25rem;
  word-break: break-word;
}

.result-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: var(--theme-text-light);
}

.panel-actions {
  display: flex;
  justify-content: center;
  padding-top: 0.75rem;
}

/* Detail modal (shared look with ArchivePanel) */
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

.detail-body {
  display: flex;
  flex-direction: column;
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
</style>

