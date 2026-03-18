<script setup>
import { ref, computed, nextTick, onUnmounted } from 'vue'
import { useTaskStore } from '../stores/task'
import ConfirmDialog from './ConfirmDialog.vue'

const props = defineProps({
  task: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['edit', 'delete'])

const taskStore = useTaskStore()
const showSubtasks = ref(false)
const newSubtaskTitle = ref('')
const showAddTag = ref(false)
const newTag = ref('')
const showPrioritySelect = ref(false)
const showDeleteConfirm = ref(false)
const dropdownPosition = ref({ top: 0, left: 0 })
const priorityButtonRef = ref(null)

// 优先级选项
const priorityOptions = [
  { value: 'low', label: '低', icon: '🔵' },
  { value: 'normal', label: '中', icon: '⚪' },
  { value: 'high', label: '高', icon: '🟠' },
  { value: 'urgent', label: '紧急', icon: '🔴' }
]

// 优先级图标
const priorityIcons = {
  low: '🔵',
  normal: '⚪',
  high: '🟠',
  urgent: '🔴'
}

// 计算下拉菜单位置
function updateDropdownPosition() {
  if (!priorityButtonRef.value) return
  
  const rect = priorityButtonRef.value.getBoundingClientRect()
  const dropdownHeight = 180
  
  // 计算位置：始终显示在正下方
  const top = rect.bottom + 8
  
  // 计算水平位置：居中
  const left = rect.left + rect.width / 2
  
  dropdownPosition.value = { top, left }
}

// 修改优先级
function changePriority(priority) {
  taskStore.updateTask(props.task.id, { priority })
  showPrioritySelect.value = false
}

// 切换下拉菜单显示
function togglePrioritySelect() {
  showPrioritySelect.value = !showPrioritySelect.value
  if (showPrioritySelect.value) {
    // 下一帧更新位置
    nextTick(() => {
      updateDropdownPosition()
    })
  }
}

// 点击外部关闭下拉菜单
function handleClickOutside(event) {
  if (showPrioritySelect.value && event.target && !event.target.closest('.priority-selector-wrapper')) {
    showPrioritySelect.value = false
  }
}

// 监听全局点击
if (typeof document !== 'undefined') {
  document.addEventListener('click', handleClickOutside)
  
  // 组件卸载时清理
  onUnmounted(() => {
    document.removeEventListener('click', handleClickOutside)
  })
}

// 计算属性
const isOverdue = computed(() => {
  if (!props.task.dueDate || props.task.completed) return false
  return new Date(props.task.dueDate) < new Date(new Date().toDateString())
})

const subtaskDoneCount = computed(() => {
  return props.task.subtasks.filter(st => st.completed).length
})

const subtaskProgress = computed(() => {
  if (props.task.subtasks.length === 0) return 0
  return Math.round((subtaskDoneCount.value / props.task.subtasks.length) * 100)
})

const isSequential = computed(() => props.task.subtaskMode === 'sequential')
const nextSubtask = computed(() => {
  return props.task.subtasks.find(st => !st.completed) || null
})

// 方法
function toggleTask() {
  taskStore.toggleTask(props.task.id)
}

function handleDeleteConfirm() {
  // 直接在当前组件删除任务，避免 emit 导致的重新渲染问题
  taskStore.deleteTask(props.task.id)
  showDeleteConfirm.value = false
}

function toggleSubtask(subtaskId) {
  taskStore.toggleSubtask(props.task.id, subtaskId)
}

function addSubtask() {
  if (newSubtaskTitle.value.trim()) {
    taskStore.addSubtask(props.task.id, newSubtaskTitle.value.trim())
    newSubtaskTitle.value = ''
  }
}

function deleteSubtask(subtaskId) {
  taskStore.deleteSubtask(props.task.id, subtaskId)
}

function addTag() {
  if (newTag.value.trim()) {
    taskStore.addTagToTask(props.task.id, newTag.value.trim())
    newTag.value = ''
    showAddTag.value = false
  }
}

function removeTag(tag) {
  taskStore.removeTagFromTask(props.task.id, tag)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  
  if (date.toDateString() === today.toDateString()) {
    return '今天'
  } else if (date.toDateString() === tomorrow.toDateString()) {
    return '明天'
  } else {
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }
}
</script>

<template>
  <div 
    class="task-item hand-drawn-card"
    :class="{ 
      completed: task.completed,
      overdue: isOverdue 
    }"
  >
    <!-- 任务主体 -->
    <div class="task-main">
      <!-- 完成 checkbox -->
      <button 
        class="task-checkbox hand-drawn-btn icon-btn"
        :class="{ checked: task.completed }"
        @click="toggleTask"
        title="标记完成"
      >
        {{ task.completed ? '✓' : '' }}
      </button>

      <!-- 优先级选择器 - 与 checkbox 平行 -->
      <div class="priority-selector-wrapper">
        <button 
          ref="priorityButtonRef"
          class="priority-dot"
          :class="task.priority"
          @click.stop="togglePrioritySelect"
          :title="'点击切换优先级：' + priorityOptions.find(p => p.value === task.priority)?.label"
        >
        </button>
        
        <!-- 优先级下拉菜单 -->
        <div v-if="showPrioritySelect" class="priority-dropdown" :style="{ top: dropdownPosition.top + 'px', left: dropdownPosition.left + 'px' }">
          <button
            v-for="opt in priorityOptions"
            :key="opt.value"
            class="priority-option"
            :class="{ active: task.priority === opt.value }"
            @click.stop="changePriority(opt.value)"
          >
            <span class="option-icon">{{ opt.icon }}</span>
            <span class="option-label">{{ opt.label }}</span>
          </button>
        </div>
      </div>

      <!-- 任务信息 -->
      <div class="task-info" @dblclick="emit('edit', task)">
        <div class="task-title">{{ task.title }}</div>
        
        <!-- 任务描述 -->
        <div v-if="task.description" class="task-description">
          {{ task.description }}
        </div>
        
        <div class="task-meta">
          <!-- 截止日期 -->
          <span v-if="task.dueDate" class="due-date" :class="{ overdue: isOverdue }">
            📅 {{ formatDate(task.dueDate) }}
          </span>
          
          <!-- 子任务进度 -->
          <span v-if="task.subtasks.length > 0" class="subtask-progress">
            📝 {{ subtaskProgress }}%
          </span>

          <!-- 逐步模式：只提示下一步 -->
          <span v-if="isSequential && task.subtasks.length > 0" class="next-subtask">
            下一步：{{ nextSubtask ? nextSubtask.title : '全部完成' }} ({{ subtaskDoneCount }}/{{ task.subtasks.length }})
          </span>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="task-actions">
        <button 
          class="hand-drawn-btn icon-btn"
          @click="emit('edit', task)"
          title="编辑"
        >
          ✏️
        </button>
        <button 
          class="hand-drawn-btn icon-btn"
          @click.stop="showDeleteConfirm = true"
          title="删除"
        >
          🗑️
        </button>
      </div>
    </div>

    <!-- 删除确认弹窗 -->
    <ConfirmDialog
      v-if="showDeleteConfirm"
      type="warning"
      title="删除任务"
      :message="`确定要删除任务 '${task.title}' 吗？`"
      confirm-text="删除"
      cancel-text="取消"
      @confirm="handleDeleteConfirm"
      @cancel="showDeleteConfirm = false"
      @close="showDeleteConfirm = false"
    />

    <!-- 标签区域 -->
    <div v-if="task.tags.length > 0" class="task-tags">
      <span 
        v-for="tag in task.tags" 
        :key="tag"
        class="tag"
      >
        {{ tag }}
        <button @click="removeTag(tag)" class="remove-tag">×</button>
      </span>
      <button 
        v-if="!showAddTag"
        class="add-tag-btn hand-drawn-btn icon-btn"
        @click="showAddTag = true"
      >
        +
      </button>
      
      <div v-if="showAddTag" class="add-tag-form">
        <input 
          v-model="newTag"
          @keyup.enter="addTag"
          @blur="showAddTag = false"
          type="text"
          class="hand-drawn-input"
          placeholder="标签名..."
          autofocus
        />
      </div>
    </div>

    <!-- 子任务区域 -->
    <div v-if="task.subtasks.length > 0 || showSubtasks" class="subtasks-section">
      <button 
        class="toggle-subtasks"
        @click="showSubtasks = !showSubtasks"
      >
        {{ showSubtasks ? '▼' : '▶' }} 子任务 ({{ task.subtasks.length }})
      </button>

      <div v-if="showSubtasks" class="subtasks-list">
        <div 
          v-for="subtask in task.subtasks" 
          :key="subtask.id"
          class="subtask-item"
        >
          <input 
            type="checkbox"
            :checked="subtask.completed"
            @change="toggleSubtask(subtask.id)"
          />
          <span :class="{ completed: subtask.completed }">{{ subtask.title }}</span>
          <button @click="deleteSubtask(subtask.id)" class="delete-subtask">×</button>
        </div>

        <!-- 添加子任务 -->
        <div class="add-subtask">
          <input 
            v-model="newSubtaskTitle"
            @keyup.enter="addSubtask"
            type="text"
            class="hand-drawn-input"
            placeholder="+ 添加子任务..."
          />
          <button class="hand-drawn-btn icon-btn" @click="addSubtask">+</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.task-item {
  padding: 1rem;
  transition: all 0.3s;
}

.task-item.completed {
  opacity: 0.7;
}

.task-item.completed .task-title {
  text-decoration: line-through;
  color: var(--theme-text-light);
}

.task-item.overdue {
  border-color: #ff6b6b;
  box-shadow: 3px 3px 0 rgba(255, 107, 107, 0.2);
}

.task-main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.task-checkbox {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  font-size: 1.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.task-checkbox.checked {
  background: var(--theme-primary-dark);
  color: white;
}

/* 优先级选择器 */
.priority-selector-wrapper {
  flex-shrink: 0;
  position: relative;
  display: flex;
  align-items: center;
}

.priority-dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid var(--theme-text-light);
  background: transparent;
  cursor: pointer;
  transition: all 0.2s;
  padding: 0;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.priority-dot::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 8px;
  height: 8px;
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.2s;
}

.priority-dot:hover::after {
  opacity: 1;
}

.priority-dot.low {
  border-color: #3b82f6;
}
.priority-dot.low::after {
  background: #3b82f6;
  opacity: 1;
}

.priority-dot.normal {
  border-color: #10b981;
}
.priority-dot.normal::after {
  background: #10b981;
  opacity: 1;
}

.priority-dot.high {
  border-color: #f97316;
}
.priority-dot.high::after {
  background: #f97316;
  opacity: 1;
}

.priority-dot.urgent {
  border-color: #ef4444;
}
.priority-dot.urgent::after {
  background: #ef4444;
  opacity: 1;
}

.priority-dot:hover {
  transform: scale(1.1);
}

.task-info {
  flex: 1;
  cursor: pointer;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.task-title {
  font-weight: 600;
  margin-bottom: 0.25rem;
  word-break: break-word;
  line-height: 1.5;
}

.task-description {
  font-size: 0.875rem;
  color: var(--theme-text-light);
  margin-bottom: 0.5rem;
  line-height: 1.4;
  word-break: break-word;
}

.task-meta {
  display: flex;
  gap: 0.75rem;
  font-size: 0.875rem;
  color: var(--theme-text-light);
  flex-wrap: wrap;
  margin-top: 0.25rem;
}

.due-date {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.due-date.overdue {
  color: #ff6b6b;
}

.subtask-progress {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.next-subtask {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text-light);
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.priority-dropdown {
  position: fixed;
  transform: translateX(-50%);
  background: var(--theme-surface);
  border: 2px solid var(--theme-text);
  border-radius: 12px;
  box-shadow: 3px 3px 0 var(--theme-shadow);
  z-index: 9999;
  min-width: 140px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: dropdownSlideIn 0.2s ease-out;
}

@keyframes dropdownSlideIn {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

.priority-option {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem 0.875rem;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  width: 100%;
  color: var(--theme-text);
  transition: background 0.2s;
}

.priority-option:hover {
  background: var(--theme-bg);
}

.priority-option.active {
  background: var(--theme-primary-light);
}

.option-icon {
  font-size: 1.125rem;
  width: 20px;
  text-align: center;
}

.option-label {
  font-size: 0.875rem;
  font-weight: 500;
}

.due-date {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.due-date.overdue {
  color: #ff6b6b;
}

.subtask-progress {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.task-actions {
  display: flex;
  gap: 0.25rem;
  opacity: 0;
  transition: opacity 0.2s;
}

.task-item:hover .task-actions {
  opacity: 1;
}

/* 标签 */
.task-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--theme-border);
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  background: var(--theme-bg);
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
  font-size: 0.75rem;
  color: var(--theme-text-light);
  border: 1px solid var(--theme-border);
}

.remove-tag {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--theme-text-light);
  font-size: 1rem;
  line-height: 1;
  padding: 0;
  width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.remove-tag:hover {
  color: #ff6b6b;
}

.add-tag-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  font-size: 1.25rem;
}

.add-tag-form {
  width: 120px;
}

/* 子任务 */
.subtasks-section {
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--theme-border);
}

.toggle-subtasks {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--theme-text-light);
  font-size: 0.875rem;
  padding: 0.25rem 0;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.toggle-subtasks:hover {
  color: var(--theme-primary-dark);
}

.subtasks-list {
  margin-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.subtask-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
}

.subtask-item input[type="checkbox"] {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.subtask-item .completed {
  text-decoration: line-through;
  color: var(--theme-text-light);
}

.delete-subtask {
  margin-left: auto;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--theme-text-light);
  font-size: 1.25rem;
  padding: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.delete-subtask:hover {
  color: #ff6b6b;
}

.add-subtask {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.add-subtask input {
  flex: 1;
}

/* 响应式 */
@media (max-width: 640px) {
  .task-actions {
    opacity: 1;
  }
  
  .task-main {
    flex-wrap: wrap;
  }
  
  .task-actions {
    width: 100%;
    justify-content: flex-end;
    margin-top: 0.5rem;
  }
}
</style>
