<script setup>
import { ref } from 'vue'
import ConfirmDialog from './ConfirmDialog.vue'
import { clearArchiveData, exportArchiveDump, importArchiveDump } from '../utils/archiveDb'
import { useTaskStore } from '../stores/task'
import { useThemeStore } from '../stores/theme'
import { usePomodoroStore } from '../stores/pomodoro'

const emit = defineEmits(['close'])

const taskStore = useTaskStore()
const themeStore = useThemeStore()
const pomodoroStore = usePomodoroStore()

const resettingStep1 = ref(false)
const resettingStep2 = ref(false)

const restoring = ref(false)
const restoreConfirm = ref(false)
const pendingRestorePayload = ref(null)

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function downloadJson(obj, filename) {
  const text = JSON.stringify(obj, null, 2)
  const blob = new Blob([text], { type: 'application/json' })
  downloadBlob(blob, filename)
}

function nowDateStamp() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

async function exportBackup() {
  const archive = await exportArchiveDump()
  const keys = [
    'ticking-tasks',
    'ticking-theme',
    'ticking-dark',
    'ticking-custom-colors',
    'ticking-user-presets',
    'ticking-pomodoro-settings'
  ]

  const localStorageDump = {}
  for (const k of keys) {
    const v = localStorage.getItem(k)
    if (v !== null) localStorageDump[k] = v
  }

  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    localStorage: localStorageDump,
    archiveDb: archive
  }

  downloadJson(payload, `cloud-todo-backup-${nowDateStamp()}.json`)
}

async function onRestoreFileChange(e) {
  const file = e.target.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const payload = JSON.parse(text)
    pendingRestorePayload.value = payload
    restoreConfirm.value = true
  } catch (err) {
    console.error(err)
    alert('备份文件解析失败，请确认选择的是正确的 JSON 备份文件。')
  } finally {
    e.target.value = ''
  }
}

async function confirmRestore() {
  const payload = pendingRestorePayload.value
  pendingRestorePayload.value = null
  restoreConfirm.value = false
  if (!payload) return

  restoring.value = true
  try {
    // 1) Restore IndexedDB archive
    if (payload.archiveDb) {
      await importArchiveDump(payload.archiveDb)
    } else {
      await clearArchiveData()
    }

    // 2) Restore localStorage keys
    const keys = [
      'ticking-tasks',
      'ticking-theme',
      'ticking-dark',
      'ticking-custom-colors',
      'ticking-user-presets',
      'ticking-pomodoro-settings'
    ]
    const ls = payload.localStorage || {}
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(ls, k)) {
        localStorage.setItem(k, ls[k])
      } else {
        localStorage.removeItem(k)
      }
    }

    // Reload to refresh Pinia stores from persisted data.
    window.location.reload()
  } catch (err) {
    console.error(err)
    alert('恢复失败，请查看控制台错误信息。')
  } finally {
    restoring.value = false
  }
}

function cancelRestore() {
  pendingRestorePayload.value = null
  restoreConfirm.value = false
}

function askReset() {
  resettingStep1.value = true
}

function confirmResetStep1() {
  resettingStep1.value = false
  resettingStep2.value = true
}

function cancelReset() {
  resettingStep1.value = false
  resettingStep2.value = false
}

async function confirmResetStep2() {
  resettingStep2.value = false

  try {
    // Clear archive
    await clearArchiveData()

    // Clear tasks in-memory + persisted
    taskStore.tasks = []
    taskStore.saveTasks()
    localStorage.removeItem('ticking-tasks')

    // Clear theme/pomodoro/user presets
    localStorage.removeItem('ticking-theme')
    localStorage.removeItem('ticking-dark')
    localStorage.removeItem('ticking-custom-colors')
    localStorage.removeItem('ticking-user-presets')
    localStorage.removeItem('ticking-pomodoro-settings')

    // Reset stores best-effort
    themeStore.loadTheme()
    pomodoroStore.stop?.()

    window.location.reload()
  } catch (err) {
    console.error(err)
    alert('初始化失败，请查看控制台错误信息。')
  }
}
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="settings-modal hand-drawn-card">
      <div class="modal-header">
        <h2 class="handwritten-title">⚙️ 设置</h2>
        <button class="hand-drawn-btn icon-btn" @click="emit('close')">✕</button>
      </div>

      <div class="settings-content">
        <div class="section">
          <h3>🧹 初始化</h3>
          <p class="muted">清空所有数据：待办任务、归档、主题设置、番茄钟设置等。该操作不可恢复。</p>
          <button class="hand-drawn-btn danger" @click="askReset">初始化（全部重置）</button>
        </div>

        <div class="section">
          <h3>💾 备份与恢复</h3>
          <p class="muted">备份会导出一个 JSON 文件，包含待办 + 归档（IndexedDB）+ 本地设置。</p>
          <div class="row">
            <button class="hand-drawn-btn primary" @click="exportBackup">导出备份（JSON）</button>
            <label class="hand-drawn-btn">
              {{ restoring ? '恢复中...' : '恢复备份（JSON）' }}
              <input type="file" accept=".json" hidden :disabled="restoring" @change="onRestoreFileChange" />
            </label>
          </div>
        </div>

        <div class="section">
          <h3>👤 关于作者</h3>
          <p class="muted">Yao</p>
        </div>
      </div>
    </div>
  </div>

  <ConfirmDialog
    v-if="resettingStep1"
    title="初始化确认"
    message="你确定要初始化吗？该操作会清空所有数据。"
    confirm-text="继续"
    cancel-text="取消"
    type="warning"
    @confirm="confirmResetStep1"
    @cancel="cancelReset"
    @close="cancelReset"
  />

  <ConfirmDialog
    v-if="resettingStep2"
    title="再次确认"
    message="最后确认：初始化会导致所有数据永久丢失，且无法恢复。确定初始化吗？"
    confirm-text="确认初始化"
    cancel-text="取消"
    type="warning"
    @confirm="confirmResetStep2"
    @cancel="cancelReset"
    @close="cancelReset"
  />

  <ConfirmDialog
    v-if="restoreConfirm"
    title="恢复备份"
    message="恢复会覆盖当前所有数据。确定继续吗？"
    confirm-text="确认恢复"
    cancel-text="取消"
    type="warning"
    @confirm="confirmRestore"
    @cancel="cancelRestore"
    @close="cancelRestore"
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

.settings-modal {
  width: 100%;
  max-width: 640px;
  max-height: 90vh;
  overflow-y: auto;
  animation: modalSlideIn 0.25s ease-out;
}

@keyframes modalSlideIn {
  from {
    opacity: 0;
    transform: translateY(-18px);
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
  margin-bottom: 1rem;
  position: sticky;
  top: 0;
  background: var(--theme-surface);
  z-index: 10;
}

.settings-content {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.section {
  padding: 1rem;
  background: var(--theme-bg);
  border: 2px solid var(--theme-border);
  border-radius: 12px;
}

.section h3 {
  margin: 0 0 0.5rem;
  color: var(--theme-text);
}

.muted {
  margin: 0 0 0.75rem;
  color: var(--theme-text-light);
  font-size: 0.9rem;
  line-height: 1.6;
}

.row {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.hand-drawn-btn.danger {
  background: rgba(239, 68, 68, 0.12);
  border-color: rgba(239, 68, 68, 0.5);
  color: #ef4444;
}
</style>

