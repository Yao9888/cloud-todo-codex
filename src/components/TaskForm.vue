<script setup>
import { ref, watch } from 'vue'
import { useTaskStore } from '../stores/task'

const props = defineProps({
  task: {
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
  tags: ''
})

// 初始化表单
watch(() => props.task, (newTask) => {
  if (newTask) {
    formData.value = {
      title: newTask.title,
      description: newTask.description || '',
      dueDate: newTask.dueDate || '',
      priority: newTask.priority || 'normal',
      tags: newTask.tags?.join(', ') || ''
    }
  }
}, { immediate: true })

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
      tags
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
      tags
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
