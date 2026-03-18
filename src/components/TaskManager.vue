<script setup>
import { ref, computed, watch } from 'vue'
import { useTaskStore } from '../stores/task'
import { usePomodoroStore } from '../stores/pomodoro'
import TaskItem from './TaskItem.vue'
import TaskForm from './TaskForm.vue'
import CalendarView from './CalendarView.vue'
import StatsPanel from './StatsPanel.vue'
import PomodoroTimer from './PomodoroTimer.vue'
import ArchivePanel from './ArchivePanel.vue'
import { VueDraggable } from 'vue-draggable-plus'
import ArchiveSearchPanel from './ArchiveSearchPanel.vue'
import SettingsPanel from './SettingsPanel.vue'

const taskStore = useTaskStore()
const pomodoroStore = usePomodoroStore()

// 折叠状态
const showSearch = ref(false)
const showFilters = ref(true)
const showQuickAdd = ref(true)

// 状态
const showTaskForm = ref(false)
const showStats = ref(false)
const showPomodoro = ref(false)
const showArchive = ref(false)
const showSettings = ref(false)
const newTaskTitle = ref('')
const showDataMenu = ref(false) // 数据菜单显示状态
// 使用本地时间获取今天的日期
const getTodayDate = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const selectedDate = ref(getTodayDate())

// 编辑中的任务
const editingTask = ref(null)

// 计算属性
const stats = computed(() => taskStore.stats)
const filteredTasks = computed(() => taskStore.filteredTasks)
const draggableTasks = computed({
  get: () => filteredTasks.value,
  set: (val) => taskStore.reorderVisibleTasks(val)
})
const allTags = computed(() => taskStore.allTags)
const filterStatus = computed({
  get: () => taskStore.filterStatus,
  set: (val) => taskStore.filterStatus = val
})
const filterTag = computed({
  get: () => taskStore.filterTag,
  set: (val) => taskStore.filterTag = val
})
const searchQuery = computed({
  get: () => taskStore.searchQuery,
  set: (val) => taskStore.searchQuery = val
})
const searchScope = ref('today') // today | archived | trash
const archiveSearchQuery = ref('')
const globalSearch = computed({
  get: () => taskStore.searchGlobal,
  set: (val) => taskStore.searchGlobal = val
})
const taskFormPreset = ref(null) // { dueDate?: 'YYYY-MM-DD' }
const viewMode = computed({
  get: () => taskStore.viewMode,
  set: (val) => taskStore.viewMode = val
})

// 方法
function addTask() {
  if (newTaskTitle.value.trim()) {
    taskStore.addTask(newTaskTitle.value.trim(), selectedDate.value)
    newTaskTitle.value = ''
    // 重置为今天
    selectedDate.value = getTodayDate()
  }
}

function handleEdit(task) {
  editingTask.value = task
  taskFormPreset.value = null
  showTaskForm.value = true
}

function handleAddForDate(dateStr) {
  editingTask.value = null
  taskFormPreset.value = { dueDate: dateStr }
  showTaskForm.value = true
}

function handleDelete(task) {
  taskStore.deleteTask(task.id)
}

function exportData(format) {
  taskStore.exportTasks(format)
}

async function importData(event, format = 'json') {
  const file = event.target.files[0]
  if (!file) return
  
  const result = await taskStore.importTasks(file, format)
  if (result.success) {
    alert(`成功导入 ${result.count} 个任务！`)
  } else {
    alert('导入失败：' + result.error)
  }
  event.target.value = ''
}

function toggleSearch() {
  showSearch.value = !showSearch.value
}

function toggleFilters() {
  showFilters.value = !showFilters.value
}

function onSearchScopeChange() {
  // Keep main list unfiltered when searching in archive/trash.
  if (searchScope.value !== 'today') {
    taskStore.searchQuery = ''
    taskStore.searchGlobal = false
  }
}

watch(searchScope, () => {
  onSearchScopeChange()
  // Reset archive query when switching scopes to avoid confusing results.
  if (searchScope.value === 'today') {
    archiveSearchQuery.value = ''
  }
})

// 拖拽结束处理
function onDragEnd(evt) {
  // v-model setter 已经把顺序写回 store，这里只兜底保存。
  taskStore.saveTasks()
}

// 切换数据菜单
function toggleDataMenu() {
  showDataMenu.value = !showDataMenu.value
}

// 点击外部关闭数据菜单
function handleClickOutside(event) {
  if (showDataMenu.value && event.target && !event.target.closest('.dropdown')) {
    showDataMenu.value = false
  }
}

// 监听全局点击
if (typeof document !== 'undefined') {
  document.addEventListener('click', handleClickOutside)
}
</script>

<template>
  <div class="task-manager">
    <!-- 紧凑控制栏 -->
    <div class="compact-bar hand-drawn-card">
      <div class="compact-left">
        <!-- 搜索切换 -->
        <button 
          class="hand-drawn-btn icon-btn"
          @click="toggleSearch"
          :class="{ active: showSearch }"
          title="搜索"
        >
          🔍
        </button>
        
        <!-- 筛选切换 -->
        <button 
          class="hand-drawn-btn icon-btn"
          @click="toggleFilters"
          :class="{ active: showFilters }"
          title="筛选"
        >
          🎛️
        </button>
        
        <!-- 视图切换 -->
        <div class="view-toggle">
          <button 
            class="hand-drawn-btn icon-btn"
            :class="{ active: viewMode === 'list' }"
            @click="viewMode = 'list'"
            title="列表"
          >
            📋
          </button>
          <button 
            class="hand-drawn-btn icon-btn"
            :class="{ active: viewMode === 'calendar' }"
            @click="viewMode = 'calendar'"
            title="日历"
          >
            📅
          </button>
        </div>
      </div>
      
      <div class="compact-right">
        <!-- 功能按钮 -->
        <div class="action-group">
          <button 
            class="hand-drawn-btn icon-btn"
            @click="showPomodoro = !showPomodoro"
            title="番茄钟"
          >
            🍅
          </button>
          <button 
            class="hand-drawn-btn icon-btn"
            @click="showStats = !showStats"
            title="统计"
          >
            📊
          </button>
          
          <!-- 数据菜单 -->
          <div class="dropdown">
            <button 
              class="hand-drawn-btn icon-btn" 
              :class="{ active: showDataMenu }"
              title="数据"
              @click.stop="toggleDataMenu"
            >
              💾
            </button>
            <div v-if="showDataMenu" class="dropdown-menu">
              <button @click="exportData('json'); showDataMenu = false">导出 JSON</button>
              <button @click="exportData('excel'); showDataMenu = false">导出 Excel</button>
              <label>
                导入 JSON
                <input type="file" accept=".json" @change="(e) => { importData(e, 'json'); showDataMenu = false }" hidden />
              </label>
              <label>
                导入 Excel
                <input type="file" accept=".xlsx,.xls" @change="(e) => { importData(e, 'excel'); showDataMenu = false }" hidden />
              </label>
            </div>
          </div>

          <!-- 归档（与“数据”按钮样式完全一致） -->
          <button
            class="hand-drawn-btn icon-btn"
            :class="{ active: showArchive }"
            title="归档"
            @click="showArchive = !showArchive"
          >
            🗄️
          </button>

          <!-- 设置 -->
          <button
            class="hand-drawn-btn icon-btn"
            :class="{ active: showSettings }"
            title="设置"
            @click="showSettings = !showSettings"
          >
            ⚙️
          </button>
        </div>
      </div>
    </div>

    <!-- 搜索栏（可折叠） -->
    <div v-if="showSearch" class="search-section hand-drawn-card">
      <div class="search-row">
        <input 
          v-if="searchScope === 'today'"
          v-model="searchQuery"
          type="text"
          class="hand-drawn-input"
          placeholder="搜索当天任务标题、描述、标签..."
          autofocus
        />
        <input
          v-else
          v-model="archiveSearchQuery"
          type="text"
          class="hand-drawn-input"
          :placeholder="searchScope === 'trash' ? '搜索回收站（归档内）...' : '搜索已归档（历史）...'"
          autofocus
        />

        <select v-model="searchScope" class="hand-drawn-select search-scope">
          <option value="today">当天任务</option>
          <option value="archived">已归档</option>
          <option value="trash">回收站</option>
        </select>
      </div>

      <div v-if="searchScope === 'today'" class="search-options">
        <label class="search-toggle">
          <input type="checkbox" v-model="globalSearch" />
          <span>全局搜索（包含未来日期任务）</span>
        </label>
      </div>

      <ArchiveSearchPanel
        v-if="searchScope !== 'today'"
        :mode="searchScope"
        :query="archiveSearchQuery"
      />
    </div>

    <!-- 筛选栏（可折叠） -->
    <div v-if="showFilters" class="filter-section hand-drawn-card">
      <div class="filter-group">
        <label>状态</label>
        <select v-model="filterStatus" class="hand-drawn-select">
          <option value="all">全部</option>
          <option value="active">进行中</option>
          <option value="completed">已完成</option>
        </select>
      </div>

      <div class="filter-group">
        <label>标签</label>
        <select v-model="filterTag" class="hand-drawn-select">
          <option value="all">全部</option>
          <option v-for="tag in allTags" :key="tag" :value="tag">{{ tag }}</option>
        </select>
      </div>
    </div>

    <!-- 快速添加任务（可折叠） -->
    <div v-if="showQuickAdd" class="quick-add-section hand-drawn-card">
      <input 
        v-model="newTaskTitle"
        @keyup.enter="addTask"
        type="text"
        class="hand-drawn-input"
        placeholder="✏️ 添加新任务... (按 Enter 确认)"
      />
      
      <!-- 日期选择器 -->
      <div class="date-picker-wrapper">
        <input 
          v-model="selectedDate"
          type="date"
          class="hand-drawn-input date-input"
          title="选择任务日期"
        />
      </div>
      
      <button class="hand-drawn-btn primary add-btn" @click="addTask">
        添加
      </button>
    </div>

    <!-- 主内容区 - 任务列表 -->
    <div class="main-content">
      <!-- 列表视图 -->
      <div v-if="viewMode === 'list'" class="task-list">
        <VueDraggable
          v-model="draggableTasks"
          item-key="id"
          :animation="300"
          tag="div"
          class="draggable-list"
          ghost-class="ghost"
          drag-class="dragging"
          @end="onDragEnd"
        >
          <TaskItem 
            v-for="task in filteredTasks"
            :key="task.id"
            :task="task"
            @edit="handleEdit"
            @delete="handleDelete"
          />
        </VueDraggable>
        
        <div v-if="filteredTasks.length === 0" class="empty-state">
          <div class="empty-icon">☁️</div>
          <p>暂无任务</p>
          <p class="hint">添加你的第一个任务吧！</p>
        </div>
      </div>

      <!-- 日历视图 -->
      <CalendarView v-else @edit="handleEdit" @add="handleAddForDate" />
    </div>

    <!-- 任务表单弹窗 -->
    <TaskForm 
      v-if="showTaskForm" 
      :task="editingTask"
      :preset="taskFormPreset"
      @close="showTaskForm = false; editingTask = null; taskFormPreset = null"
    />

    <!-- 番茄钟弹窗 -->
    <PomodoroTimer 
      v-if="showPomodoro"
      @close="showPomodoro = false"
    />

    <!-- 统计面板 -->
    <StatsPanel 
      v-if="showStats"
      @close="showStats = false"
    />

    <!-- 归档面板 -->
    <ArchivePanel
      v-if="showArchive"
      @close="showArchive = false"
    />

    <!-- 设置面板 -->
    <SettingsPanel
      v-if="showSettings"
      @close="showSettings = false"
    />
  </div>
</template>

<style scoped>
.task-manager {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* 紧凑控制栏 */
.compact-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
}

.compact-left,
.compact-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.view-toggle {
  display: flex;
  gap: 0.25rem;
  padding-left: 0.5rem;
  border-left: 2px solid var(--theme-border);
}

/* 迷你统计 */
.mini-stats {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.stat-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--theme-bg);
  border: 2px solid var(--theme-border);
  color: var(--theme-text);
}

.stat-dot.active {
  border-color: var(--theme-primary);
  color: var(--theme-primary-dark);
}

.stat-dot.done {
  border-color: #10b981;
  color: #10b981;
}

.stat-dot.overdue {
  border-color: #ef4444;
  color: #ef4444;
}

.action-group {
  display: flex;
  gap: 0.25rem;
}

/* 搜索和筛选区域 */
.search-section,
.filter-section {
  padding: 1rem;
  animation: slideDown 0.2s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.search-section input {
  width: 100%;
}

.search-row {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

.search-row .hand-drawn-input {
  flex: 1;
}

.search-scope {
  width: auto;
  min-width: 120px;
}

.search-options {
  margin-top: 0.75rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.search-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--theme-text-light);
  font-weight: 600;
  font-size: 0.875rem;
  user-select: none;
}

.search-toggle input[type="checkbox"] {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.filter-section {
  display: flex;
  gap: 1.5rem;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.filter-group label {
  font-weight: 600;
  color: var(--theme-text-light);
  font-size: 0.875rem;
}

/* 快速添加 */
.quick-add-section {
  display: flex;
  gap: 0.75rem;
  padding: 1rem;
  animation: slideDown 0.2s ease-out;
  align-items: stretch;
}

.quick-add-section input {
  flex: 1;
}

.date-picker-wrapper {
  display: flex;
  align-items: stretch;
}

.date-input {
  width: auto;
  min-width: 140px;
  padding: 0.625rem 0.75rem;
  font-size: 0.875rem;
  border: 2px solid var(--theme-border);
  border-radius: 12px;
  background: var(--theme-surface);
  color: var(--theme-text);
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}

.date-input:hover {
  border-color: var(--theme-primary);
}

.date-input:focus {
  outline: none;
  border-color: var(--theme-primary-dark);
  box-shadow: 0 0 0 3px rgba(255, 183, 197, 0.2);
}

.add-btn {
  padding: 0.625rem 1.5rem;
  white-space: nowrap;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 主内容区 */
.main-content {
  min-height: 400px;
  flex: 1;
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* 拖拽样式 */
.draggable-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.ghost {
  opacity: 0.5;
  background: var(--theme-bg);
  border: 2px dashed var(--theme-primary);
  border-radius: 16px;
}

.dragging {
  opacity: 0.8;
  transform: scale(1.02);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.15);
  z-index: 1000;
}

.empty-state {
  text-align: center;
  padding: 4rem 2rem;
  color: var(--theme-text-light);
}

.empty-icon {
  font-size: 4rem;
  margin-bottom: 1rem;
}

.empty-state p {
  font-size: 1.125rem;
  margin-bottom: 0.5rem;
}

.empty-state .hint {
  font-size: 0.875rem;
}

/* 下拉菜单 */
.dropdown {
  position: relative;
}

.dropdown .hand-drawn-btn.active {
  background: var(--theme-primary-dark);
  color: white;
  border-color: var(--theme-text);
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 0.5rem;
  background: var(--theme-surface);
  border: 2px solid var(--theme-text);
  border-radius: 12px;
  box-shadow: 3px 3px 0 var(--theme-shadow);
  z-index: 1000;
  min-width: 150px;
  animation: dropdownSlideIn 0.2s ease-out;
  overflow: hidden;
}

.dropdown-menu button,
.dropdown-menu label {
  display: block;
  width: 100%;
  padding: 0.75rem 1rem;
  text-align: left;
  background: none;
  border: none;
  border-bottom: 1px solid var(--theme-border);
  cursor: pointer;
  color: var(--theme-text);
  font-size: 0.875rem;
  transition: background 0.2s;
}

.dropdown-menu button:last-child,
.dropdown-menu label:last-child {
  border-bottom: none;
}

.dropdown-menu button:hover,
.dropdown-menu label:hover {
  background: var(--theme-primary-light);
}

/* 按钮激活状态 */
.hand-drawn-btn.icon-btn.active {
  background: var(--theme-primary-dark);
  color: white;
  border-color: var(--theme-text);
}

/* 响应式 */
@media (max-width: 768px) {
  .compact-bar {
    flex-wrap: wrap;
    gap: 0.75rem;
  }
  
  .compact-left,
  .compact-right {
    width: 100%;
    justify-content: space-between;
  }
  
  .filter-section {
    flex-direction: column;
    gap: 0.75rem;
  }
  
  .quick-add-section {
    flex-direction: column;
  }
  
  .date-picker-wrapper {
    width: 100%;
  }
  
  .date-input {
    flex: 1;
    width: 100%;
  }
  
  .add-btn {
    width: 100%;
  }
  
  .mini-stats {
    display: none;
  }
}
</style>
