<script setup>
import { computed } from 'vue'

const props = defineProps({
  record: {
    type: Object,
    required: true
  },
  showHardDelete: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'restore', 'hardDelete'])

const snapshot = computed(() => props.record?.snapshot || {})
const statusLabel = computed(() => (props.record?.status === 'deleted' ? '已删除' : '已完成'))
const headerIcon = computed(() => (props.record?.status === 'deleted' ? '🗑️' : '✓'))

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

const tagsText = computed(() => (Array.isArray(snapshot.value.tags) ? snapshot.value.tags.join(', ') : ''))
const subtasks = computed(() => (Array.isArray(snapshot.value.subtasks) ? snapshot.value.subtasks : []))
const subtaskDone = computed(() => subtasks.value.filter(s => s?.completed).length)
const subtaskTotal = computed(() => subtasks.value.length)
const subtaskProgress = computed(() => (subtaskTotal.value === 0 ? 0 : Math.round((subtaskDone.value / subtaskTotal.value) * 100)))
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="task-form-modal hand-drawn-card">
      <div class="modal-header">
        <h2 class="handwritten-title">
          {{ headerIcon }} 归档快照
          <span class="status-pill" :class="record.status">{{ statusLabel }}</span>
        </h2>
        <button class="hand-drawn-btn icon-btn" @click="emit('close')">✕</button>
      </div>

      <div class="modal-body">
        <div class="meta-row">
          <div class="meta-item">
            <span class="meta-label">创建</span>
            <span class="meta-value">{{ formatDateTime(snapshot.createdAt) }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">{{ record.status === 'deleted' ? '删除' : '完成' }}</span>
            <span class="meta-value">
              {{ formatDateTime(record.status === 'deleted' ? (snapshot.deletedAt || record.archivedAt) : (snapshot.completedAt || record.archivedAt)) }}
            </span>
          </div>
        </div>

        <div class="form-group">
          <label>标题</label>
          <input
            :value="snapshot.title || ''"
            type="text"
            class="hand-drawn-input"
            disabled
          />
        </div>

        <div class="form-group">
          <label>描述</label>
          <textarea
            :value="snapshot.description || ''"
            class="hand-drawn-input"
            rows="3"
            disabled
          ></textarea>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>📅 原截止日期</label>
            <input
              :value="snapshot.dueDate || ''"
              type="date"
              class="hand-drawn-input"
              disabled
            />
          </div>

          <div class="form-group">
            <label>⚡ 原优先级</label>
            <select :value="snapshot.priority || 'normal'" class="hand-drawn-select" disabled>
              <option value="low">🔵 低</option>
              <option value="normal">⚪ 中</option>
              <option value="high">🟠 高</option>
              <option value="urgent">🔴 紧急</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label>🏷️ 原始标签</label>
          <input
            :value="tagsText"
            type="text"
            class="hand-drawn-input"
            disabled
          />
        </div>

        <div class="form-group">
          <label>🧩 任务拆解</label>
          <div v-if="subtaskTotal === 0" class="subtask-empty">暂无拆解步骤</div>
          <div v-else class="subtasks">
            <div class="subtask-progress">
              <span>进度：{{ subtaskDone }}/{{ subtaskTotal }}</span>
              <span>{{ subtaskProgress }}%</span>
            </div>
            <div class="subtask-list">
              <div v-for="st in subtasks" :key="st.id" class="subtask-item" :class="{ done: st.completed }">
                <span class="check">{{ st.completed ? '✓' : '○' }}</span>
                <span class="text">{{ st.title }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="form-hint">
          💡 归档快照为只读；如需继续执行任务，请使用右下角“恢复/重新开启”。
        </div>
      </div>

      <div class="modal-footer">
        <button
          v-if="showHardDelete"
          class="hand-drawn-btn"
          style="--theme-primary: #ff6b6b;"
          @click="emit('hardDelete')"
        >
          彻底删除
        </button>

        <div class="modal-actions">
          <button class="hand-drawn-btn" @click="emit('close')">关闭</button>
          <button class="hand-drawn-btn primary" @click="emit('restore')">
            {{ record.status === 'deleted' ? '恢复' : '重新开启' }}
          </button>
        </div>
      </div>
    </div>
  </div>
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

.task-form-modal {
  width: 100%;
  max-width: 560px;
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
}

.modal-header h2 {
  font-size: 1.5rem;
  color: var(--theme-text);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.8rem;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text-light);
  font-weight: 700;
}

.status-pill.completed {
  border-color: rgba(16, 185, 129, 0.6);
  color: #10b981;
}

.status-pill.deleted {
  border-color: rgba(239, 68, 68, 0.6);
  color: #ef4444;
}

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.meta-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.meta-item {
  padding: 0.75rem;
  background: var(--theme-bg);
  border: 2px solid var(--theme-border);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.meta-label {
  font-size: 0.75rem;
  color: var(--theme-text-light);
  font-weight: 700;
}

.meta-value {
  font-size: 0.875rem;
  font-weight: 700;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group label {
  font-weight: 600;
  color: var(--theme-text-light);
  font-size: 0.875rem;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.form-hint {
  font-size: 0.875rem;
  color: var(--theme-text-light);
  padding: 0.75rem;
  background: var(--theme-bg);
  border-radius: 8px;
  border-left: 3px solid var(--theme-primary);
}

.subtask-empty {
  padding: 0.75rem;
  background: var(--theme-bg);
  border: 2px dashed var(--theme-border);
  border-radius: 12px;
  color: var(--theme-text-light);
}

.subtasks {
  padding: 0.75rem;
  background: var(--theme-bg);
  border: 2px solid var(--theme-border);
  border-radius: 12px;
}

.subtask-progress {
  display: flex;
  justify-content: space-between;
  font-weight: 700;
  color: var(--theme-text-light);
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
}

.subtask-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.subtask-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.5rem;
  border-radius: 10px;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface);
}

.subtask-item.done .text {
  text-decoration: line-through;
  color: var(--theme-text-light);
}

.check {
  width: 18px;
  text-align: center;
  font-weight: 800;
}

.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1rem;
  border-top: 2px solid var(--theme-border);
  margin-top: 1rem;
}

.modal-actions {
  display: flex;
  gap: 0.75rem;
  margin-left: auto;
}

@media (max-width: 640px) {
  .form-row {
    grid-template-columns: 1fr;
  }

  .meta-row {
    grid-template-columns: 1fr;
  }

  .modal-footer {
    flex-direction: column;
    gap: 1rem;
  }

  .modal-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>

