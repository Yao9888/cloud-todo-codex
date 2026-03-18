<script setup>
import { ref, watch } from 'vue'
import { useTaskStore } from '../stores/task'

const props = defineProps({
  task: {
    type: Object,
    default: null
  },
  preset: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['close'])

const taskStore = useTaskStore()

// 表单数据
const formData = ref({
  title: '',
  description: '',
  dueDate: '',
  priority: 'normal',
  tags: '',
  subtaskMode: 'all', // all | sequential
  subtasks: []
})

function createSubtask(title = '') {
  return {
    id: Date.now().toString() + Math.random().toString(36).slice(2, 8),
    title,
    completed: false
  }
}

// 初始化表单
watch(() => props.task, (newTask) => {
  if (newTask) {
    formData.value = {
      title: newTask.title,
      description: newTask.description || '',
      dueDate: newTask.dueDate || '',
      priority: newTask.priority || 'normal',
      tags: newTask.tags?.join(', ') || '',
      subtaskMode: newTask.subtaskMode || 'all',
      subtasks: Array.isArray(newTask.subtasks) ? newTask.subtasks.map(st => ({ ...st })) : []
    }
  } else {
    formData.value = {
      title: '',
      description: '',
      dueDate: '',
      priority: 'normal',
      tags: '',
      subtaskMode: 'all',
      subtasks: []
    }
  }
}, { immediate: true })

watch(() => props.preset, (preset) => {
  if (props.task) return
  if (!preset) return
  if (preset.dueDate) formData.value.dueDate = preset.dueDate
}, { immediate: true })

function addSubtaskRow() {
  formData.value.subtasks.push(createSubtask(''))
}

function removeSubtaskRow(id) {
  formData.value.subtasks = formData.value.subtasks.filter(st => st.id !== id)
}

// 保存任务
function saveTask() {
  if (!formData.value.title.trim()) {
    alert('请输入任务标题')
    return
  }

  const tags = formData.value.tags
    .split(',')
    .map(t => t.trim())
    .filter(t => t)

  if (props.task) {
    // 更新任务
    taskStore.updateTask(props.task.id, {
      title: formData.value.title.trim(),
      description: formData.value.description.trim(),
      dueDate: formData.value.dueDate || null,
      priority: formData.value.priority,
      tags,
      subtaskMode: formData.value.subtaskMode,
      subtasks: formData.value.subtasks
        .map(st => ({ ...st, title: (st.title || '').trim() }))
        .filter(st => st.title)
    })
  } else {
    // 添加新任务
    const task = taskStore.addTask(
      formData.value.title.trim(),
      formData.value.dueDate || null
    )
    // 设置其他字段
    taskStore.updateTask(task.id, {
      description: formData.value.description.trim(),
      priority: formData.value.priority,
      tags,
      subtaskMode: formData.value.subtaskMode,
      subtasks: formData.value.subtasks
        .map(st => ({ ...st, title: (st.title || '').trim() }))
        .filter(st => st.title)
    })
  }

  emit('close')
}

// 删除任务
function deleteTask() {
  if (props.task && confirm('确定要删除这个任务吗？')) {
    taskStore.deleteTask(props.task.id)
    emit('close')
  }
}

// 优先级选项
const priorityOptions = [
  { value: 'low', label: '低', icon: '🔵' },
  { value: 'normal', label: '中', icon: '⚪' },
  { value: 'high', label: '高', icon: '🟠' },
  { value: 'urgent', label: '紧急', icon: '🔴' }
]
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="task-form-modal hand-drawn-card">
      <div class="modal-header">
        <h2 class="handwritten-title">
          {{ task ? '✏️ 编辑任务' : '➕ 添加任务' }}
        </h2>
        <button 
          class="hand-drawn-btn icon-btn"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>

      <div class="modal-body">
        <!-- 标题 -->
        <div class="form-group">
          <label>标题 *</label>
          <input 
            v-model="formData.title"
            @keyup.enter="saveTask"
            type="text"
            class="hand-drawn-input"
            placeholder="任务标题..."
            autofocus
          />
        </div>

        <!-- 描述 -->
        <div class="form-group">
          <label>描述</label>
          <textarea 
            v-model="formData.description"
            class="hand-drawn-input"
            placeholder="任务描述（可选）..."
            rows="3"
          ></textarea>
        </div>

        <!-- 截止日期和优先级 -->
        <div class="form-row">
          <div class="form-group">
            <label>📅 截止日期</label>
            <input 
              v-model="formData.dueDate"
              type="date"
              class="hand-drawn-input"
            />
          </div>

          <div class="form-group">
            <label>⚡ 优先级</label>
            <select v-model="formData.priority" class="hand-drawn-select">
              <option 
                v-for="opt in priorityOptions" 
                :key="opt.value"
                :value="opt.value"
              >
                {{ opt.icon }} {{ opt.label }}
              </option>
            </select>
          </div>
        </div>

        <!-- 标签 -->
        <div class="form-group">
          <label>🏷️ 标签</label>
          <input 
            v-model="formData.tags"
            type="text"
            class="hand-drawn-input"
            placeholder="用逗号分隔多个标签，如：工作，重要，项目 A"
          />
        </div>

        <!-- 任务拆解 -->
        <div class="form-group">
          <div class="subtask-header">
            <label>🧩 任务拆解</label>
            <select v-model="formData.subtaskMode" class="hand-drawn-select subtask-mode">
              <option value="all">全部显示</option>
              <option value="sequential">逐步模式（只显示下一步）</option>
            </select>
          </div>

          <div class="subtask-list">
            <div
              v-for="st in formData.subtasks"
              :key="st.id"
              class="subtask-row"
            >
              <input v-model="st.completed" type="checkbox" class="subtask-check" :title="st.completed ? '已完成' : '未完成'" />
              <input
                v-model="st.title"
                type="text"
                class="hand-drawn-input subtask-input"
                placeholder="拆解步骤…"
              />
              <button class="hand-drawn-btn icon-btn subtask-del" type="button" title="删除步骤" @click="removeSubtaskRow(st.id)">
                ✕
              </button>
            </div>

            <button class="hand-drawn-btn subtask-add" type="button" @click="addSubtaskRow">
              ＋ 添加步骤
            </button>
          </div>

          <div class="subtask-hint">
            💡 建议：拆解步骤保持“可执行”的动词开头。逐步模式适合让任务更聚焦（卡片上只提示下一步）。
          </div>
        </div>

        <!-- 提示信息 -->
        <div class="form-hint">
          💡 提示：双击任务卡片可快速编辑，拖拽可调整顺序
        </div>
      </div>

      <div class="modal-footer">
        <button 
          v-if="task"
          class="hand-drawn-btn"
          style="--theme-primary: #ff6b6b;"
          @click="deleteTask"
        >
          🗑️ 删除
        </button>
        
        <div class="modal-actions">
          <button 
            class="hand-drawn-btn"
            @click="emit('close')"
          >
            取消
          </button>
          <button 
            class="hand-drawn-btn primary"
            @click="saveTask"
          >
            {{ task ? '💾 保存' : '➕ 添加' }}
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
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
  animation: modalSlideIn 0.3s ease-out;
}

@keyframes modalSlideIn {
  from {
    opacity: 0;
    transform: translateY(-20px);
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
}

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 1rem;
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

.subtask-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.subtask-mode {
  width: auto;
  min-width: 180px;
}

.subtask-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.subtask-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.subtask-check {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.subtask-input {
  flex: 1;
}

.subtask-del {
  width: 32px;
  height: 32px;
  padding: 0;
  font-size: 1.25rem;
}

.subtask-add {
  align-self: flex-start;
}

.subtask-hint {
  font-size: 0.85rem;
  color: var(--theme-text-light);
  padding: 0.75rem;
  background: var(--theme-surface);
  border-radius: 10px;
  border: 2px dashed var(--theme-border);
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

/* 响应式 */
@media (max-width: 640px) {
  .form-row {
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
