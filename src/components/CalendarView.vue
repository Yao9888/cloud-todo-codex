<script setup>
import { onMounted, ref, computed, watch } from 'vue'
import { useTaskStore } from '../stores/task'
import { listArchiveMonths, listArchivedTasksByDueMonth } from '../utils/archiveDb'

const emit = defineEmits(['edit'])

const taskStore = useTaskStore()

// 当前显示的月份
const currentMonth = ref(new Date())
const openDayKey = ref(null)

// 计算属性
const tasks = computed(() => taskStore.tasks)

const archiveMonths = ref([])
const archivedDueRecords = ref([]) // records for current month (completed+deleted)

const yearValue = ref(new Date().getFullYear())
const monthValue = ref(new Date().getMonth() + 1) // 1-12

// 月份信息
const year = computed(() => currentMonth.value.getFullYear())
const month = computed(() => currentMonth.value.getMonth())
const monthName = computed(() => {
  return currentMonth.value.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })
})

// 生成日历网格
const calendarDays = computed(() => {
  const firstDay = new Date(year.value, month.value, 1)
  const lastDay = new Date(year.value, month.value + 1, 0)
  
  // 当月第一天是周几（0=周日，6=周六）
  const firstDayOfWeek = firstDay.getDay()
  
  // 上个月需要显示的天数
  const prevMonthLastDay = new Date(year.value, month.value, 0).getDate()
  
  const days = []
  
  // 添加上个月的日期
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthLastDay - i
    const date = new Date(year.value, month.value - 1, day)
    const dateKey = localDateKey(date)
    days.push({
      day,
      date,
      dateKey,
      isCurrentMonth: false,
      isToday: isToday(date),
      tasks: getTasksForDate(date)
    })
  }
  
  // 添加当月的日期
  for (let day = 1; day <= lastDay.getDate(); day++) {
    const date = new Date(year.value, month.value, day)
    const dateKey = localDateKey(date)
    days.push({
      day,
      date,
      dateKey,
      isCurrentMonth: true,
      isToday: isToday(date),
      tasks: getTasksForDate(date)
    })
  }
  
  // 添加下个月的日期（补齐 6 行）
  const remainingDays = 42 - days.length // 6 行 x 7 天 = 42
  for (let day = 1; day <= remainingDays; day++) {
    const date = new Date(year.value, month.value + 1, day)
    const dateKey = localDateKey(date)
    days.push({
      day,
      date,
      dateKey,
      isCurrentMonth: false,
      isToday: isToday(date),
      tasks: getTasksForDate(date)
    })
  }
  
  return days
})

// 星期标题
const weekDays = ['日', '一', '二', '三', '四', '五', '六']

// 方法
function isToday(date) {
  const today = new Date()
  return date.toDateString() === today.toDateString()
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function getTasksForDate(date) {
  // Use local date to avoid timezone shifting (e.g. today showing as tomorrow).
  const dateStr = localDateKey(date)

  const active = tasks.value.filter(task => task.dueDate === dateStr).map(t => ({ type: 'active', task: t }))

  const archived = archivedDueRecords.value
    .filter(r => (r?.dueDate || '').slice(0, 10) === dateStr)
    .map(r => ({ type: 'archived', record: r, task: r.snapshot }))

  return [...active, ...archived]
}

function prevMonth() {
  currentMonth.value = new Date(year.value, month.value - 1, 1)
  openDayKey.value = null
}

function nextMonth() {
  currentMonth.value = new Date(year.value, month.value + 1, 1)
  openDayKey.value = null
}

function goToToday() {
  currentMonth.value = new Date()
  openDayKey.value = null
}

function selectDate(dayInfo) {
  if (!dayInfo.isCurrentMonth) {
    if (dayInfo.date < new Date()) {
      prevMonth()
    } else {
      nextMonth()
    }
  }
  openDayKey.value = null
}

function editTask(task) {
  emit('edit', task)
}

function toggleMore(dayInfo) {
  if (!dayInfo?.dateKey) return
  openDayKey.value = openDayKey.value === dayInfo.dateKey ? null : dayInfo.dateKey
}

function isOpen(dayInfo) {
  return openDayKey.value && dayInfo?.dateKey === openDayKey.value
}

function toYearMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

async function loadArchiveForMonth(date) {
  const ym = toYearMonth(date)
  const [completed, deleted] = await Promise.all([
    listArchivedTasksByDueMonth({ yearMonth: ym, status: 'completed' }),
    listArchivedTasksByDueMonth({ yearMonth: ym, status: 'deleted' })
  ])

  const merged = [...completed, ...deleted]
  // Sort by dueDate then id for deterministic display.
  merged.sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')) || String(a.id).localeCompare(String(b.id)))
  archivedDueRecords.value = merged
}

// 获取任务颜色
function getTaskColor(task) {
  if (task.completed) return '#9ca3af'
  if (task.priority === 'urgent') return '#ef4444'
  if (task.priority === 'high') return '#f97316'
  if (task.priority === 'low') return '#3b82f6'
  return '#10b981'
}

function getItemColor(item) {
  if (item.type === 'archived') {
    if (item.record?.status === 'deleted') return '#ef4444'
    return '#10b981'
  }
  return getTaskColor(item.task)
}

const yearOptions = computed(() => {
  const set = new Set()
  const nowY = new Date().getFullYear()
  for (let y = nowY - 5; y <= nowY + 1; y++) set.add(y)

  tasks.value.forEach(t => {
    const y = t?.dueDate ? Number(String(t.dueDate).slice(0, 4)) : null
    if (y) set.add(y)
  })
  archiveMonths.value.forEach(m => {
    const y = m?.year ? Number(m.year) : Number(String(m?.yearMonth || '').slice(0, 4))
    if (y) set.add(y)
  })

  return Array.from(set).sort((a, b) => b - a)
})

const monthOptions = computed(() => Array.from({ length: 12 }, (_, i) => i + 1))

function syncDropdownFromCurrent() {
  yearValue.value = year.value
  monthValue.value = month.value + 1
}

function applyDropdownToCurrent() {
  currentMonth.value = new Date(yearValue.value, monthValue.value - 1, 1)
  openDayKey.value = null
}

onMounted(async () => {
  archiveMonths.value = await listArchiveMonths()
  syncDropdownFromCurrent()
  await loadArchiveForMonth(currentMonth.value)
})

watch(currentMonth, async () => {
  syncDropdownFromCurrent()
  await loadArchiveForMonth(currentMonth.value)
  openDayKey.value = null
})
</script>

<template>
  <div class="calendar-view hand-drawn-card">
    <!-- 日历头部 -->
    <div class="calendar-header">
      <button class="hand-drawn-btn icon-btn" @click="prevMonth">
        ◀
      </button>
      
      <div class="calendar-title">
        <select v-model.number="yearValue" class="hand-drawn-select ym-select" @change="applyDropdownToCurrent">
          <option v-for="y in yearOptions" :key="y" :value="y">{{ y }} 年</option>
        </select>
        <select v-model.number="monthValue" class="hand-drawn-select ym-select" @change="applyDropdownToCurrent">
          <option v-for="m in monthOptions" :key="m" :value="m">{{ m }} 月</option>
        </select>
      </div>
      
      <div class="calendar-actions">
        <button class="hand-drawn-btn" @click="goToToday">
          今天
        </button>
        <button class="hand-drawn-btn icon-btn" @click="nextMonth">
          ▶
        </button>
      </div>
    </div>

    <!-- 星期标题 -->
    <div class="calendar-weekdays">
      <div 
        v-for="day in weekDays" 
        :key="day"
        class="weekday"
      >
        {{ day }}
      </div>
    </div>

    <!-- 日历网格 -->
    <div class="calendar-grid">
      <div 
        v-for="(dayInfo, index) in calendarDays" 
        :key="index"
        class="calendar-day"
        :class="{ 
          'current-month': dayInfo.isCurrentMonth,
          'today': dayInfo.isToday,
          'has-tasks': dayInfo.tasks.length > 0
        }"
        @click="selectDate(dayInfo)"
      >
        <div class="day-number">
          {{ dayInfo.day }}
        </div>
        
        <!-- 任务列表（可点击编辑） -->
        <div class="day-tasks">
          <div 
            v-for="item in dayInfo.tasks.slice(0, 2)"
            :key="item.type === 'archived' ? item.record.id : item.task.id"
            class="task-chip"
            :style="{ borderColor: getItemColor(item) }"
            :title="item.type === 'archived' ? (item.task?.title || '') : item.task.title"
            @click.stop="item.type === 'active' ? editTask(item.task) : null"
          >
            <span class="chip-dot" :style="{ backgroundColor: getItemColor(item) }"></span>
            <span class="chip-title">
              <span v-if="item.type === 'archived'" class="chip-flag" :class="item.record?.status">{{ item.record?.status === 'deleted' ? '删' : '档' }}</span>
              {{ item.type === 'archived' ? (item.task?.title || '(无标题)') : item.task.title }}
            </span>
          </div>
          
          <button
            v-if="dayInfo.tasks.length > 2"
            class="more-tasks"
            :class="{ open: isOpen(dayInfo) }"
            @click.stop="toggleMore(dayInfo)"
            :title="isOpen(dayInfo) ? '收起' : '展开更多任务'"
          >
            <span class="more-text">+{{ dayInfo.tasks.length - 2 }}</span>
            <span class="more-arrow">{{ isOpen(dayInfo) ? '▲' : '▼' }}</span>
          </button>
        </div>

        <div v-if="isOpen(dayInfo)" class="day-popover" @click.stop>
          <div class="popover-head">
            <span class="popover-title">{{ dayInfo.dateKey }}</span>
            <button class="hand-drawn-btn icon-btn popover-close" @click.stop="toggleMore(dayInfo)">✕</button>
          </div>
          <div class="popover-list">
            <div
              v-for="item in dayInfo.tasks"
              :key="item.type === 'archived' ? item.record.id : item.task.id"
              class="popover-item"
              :class="{ archived: item.type === 'archived' }"
              @click.stop="item.type === 'active' ? editTask(item.task) : null"
              :title="item.type === 'active' ? '点击编辑' : '已归档（只读）'"
            >
              <span class="popover-dot" :style="{ backgroundColor: getItemColor(item) }"></span>
              <span v-if="item.type === 'archived'" class="popover-flag" :class="item.record?.status">
                {{ item.record?.status === 'deleted' ? '删' : '档' }}
              </span>
              <span class="popover-text">{{ item.type === 'archived' ? (item.task?.title || '(无标题)') : item.task.title }}</span>
            </div>
          </div>
          <div class="popover-foot">
            <span class="popover-hint">待办任务可点开编辑；归档为只读。</span>
          </div>
        </div>
        
        <!-- 今日标记 -->
        <div v-if="dayInfo.isToday" class="today-badge">
          今天
        </div>
      </div>
    </div>

    <!-- 图例 -->
    <div class="calendar-legend">
      <div class="legend-item">
        <div class="legend-dot" style="background: #ef4444;"></div>
        <span>紧急</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #f97316;"></div>
        <span>高优先级</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #10b981;"></div>
        <span>普通</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #3b82f6;"></div>
        <span>低优先级</span>
      </div>
      <div class="legend-item">
        <div class="legend-dot" style="background: #9ca3af;"></div>
        <span>已完成</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar-view {
  padding: 1.5rem;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
  gap: 1rem;
}

.calendar-title {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  min-width: 240px;
}

.ym-select {
  min-width: 120px;
}

.calendar-actions {
  display: flex;
  gap: 0.5rem;
}

/* 星期标题 */
.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.weekday {
  text-align: center;
  font-weight: 600;
  color: var(--theme-text-light);
  padding: 0.5rem;
  font-size: 0.875rem;
}

/* 日历网格 */
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.5rem;
}

.calendar-day {
  aspect-ratio: 1;
  min-height: 80px;
  border: 2px solid var(--theme-border);
  border-radius: 12px;
  padding: 0.5rem;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
  background: var(--theme-surface);
}

.calendar-day:not(.current-month) {
  opacity: 0.4;
}

.calendar-day:hover {
  border-color: var(--theme-primary);
  transform: scale(1.05);
  z-index: 1;
}

.calendar-day.today {
  border-color: var(--theme-primary-dark);
  background: var(--theme-primary-light);
}

.calendar-day.has-tasks {
  border-width: 3px;
}

.day-number {
  font-weight: 600;
  font-size: 0.875rem;
  margin-bottom: 0.25rem;
}

.day-tasks {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.task-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 3px 6px;
  border-radius: 8px;
  border: 1px solid var(--theme-border);
  background: rgba(255, 255, 255, 0.55);
  cursor: pointer;
  transition: transform 0.12s ease, background 0.12s ease;
}

.task-chip:hover {
  background: var(--theme-bg);
  transform: translateY(-1px);
}

.chip-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.chip-title {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--theme-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.chip-flag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 6px;
  font-size: 0.7rem;
  font-weight: 800;
  margin-right: 6px;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text-light);
}

.chip-flag.completed {
  border-color: rgba(16, 185, 129, 0.6);
  color: #10b981;
}

.chip-flag.deleted {
  border-color: rgba(239, 68, 68, 0.6);
  color: #ef4444;
}

.more-tasks {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  font-size: 0.75rem;
  color: var(--theme-text-light);
  text-align: center;
  font-weight: 700;
  background: transparent;
  border: 1px dashed var(--theme-border);
  border-radius: 10px;
  padding: 2px 6px;
  cursor: pointer;
  transition: all 0.12s ease;
}

.more-tasks:hover {
  border-color: var(--theme-primary);
  color: var(--theme-text);
  background: var(--theme-bg);
}

.more-tasks.open {
  border-style: solid;
  border-color: var(--theme-primary-dark);
  color: var(--theme-text);
}

.more-arrow {
  font-size: 0.7rem;
}

.day-popover {
  position: absolute;
  left: 6px;
  right: 6px;
  top: 30px;
  bottom: 6px;
  background: var(--theme-surface);
  border: 2px solid var(--theme-text);
  border-radius: 12px;
  box-shadow: 4px 4px 0 var(--theme-shadow);
  z-index: 20;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.5rem;
  border-bottom: 1px solid var(--theme-border);
  background: var(--theme-bg);
}

.popover-title {
  font-weight: 800;
  font-size: 0.8rem;
  color: var(--theme-text);
}

.popover-close {
  width: 28px;
  height: 28px;
  padding: 0;
  font-size: 1rem;
}

.popover-list {
  padding: 0.5rem;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.popover-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.5rem;
  border-radius: 10px;
  border: 1px solid var(--theme-border);
  background: rgba(255, 255, 255, 0.6);
  cursor: pointer;
  transition: transform 0.12s ease, background 0.12s ease;
}

.popover-item.archived {
  cursor: default;
  opacity: 0.95;
}

.popover-item:hover {
  transform: translateY(-1px);
  background: var(--theme-bg);
}

.popover-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.popover-flag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 6px;
  font-size: 0.7rem;
  font-weight: 800;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text-light);
  flex-shrink: 0;
}

.popover-flag.completed {
  border-color: rgba(16, 185, 129, 0.6);
  color: #10b981;
}

.popover-flag.deleted {
  border-color: rgba(239, 68, 68, 0.6);
  color: #ef4444;
}

.popover-text {
  font-size: 0.8rem;
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.popover-foot {
  padding: 0.4rem 0.5rem;
  border-top: 1px solid var(--theme-border);
  background: var(--theme-bg);
}

.popover-hint {
  font-size: 0.72rem;
  color: var(--theme-text-light);
}
.today-badge {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  background: var(--theme-primary-dark);
  color: white;
  font-size: 0.625rem;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 600;
}

/* 图例 */
.calendar-legend {
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 2px solid var(--theme-border);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: var(--theme-text-light);
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

/* 响应式 */
@media (max-width: 768px) {
  .calendar-view {
    padding: 1rem;
  }
  
  .calendar-header {
    flex-wrap: wrap;
  }
  
  .calendar-title {
    order: 3;
    margin-top: 0.5rem;
    min-width: 100%;
  }
  
  .calendar-grid {
    gap: 0.25rem;
  }
  
  .calendar-day {
    min-height: 60px;
    padding: 0.25rem;
  }
  
  .day-number {
    font-size: 0.75rem;
  }
  
  .task-chip {
    padding: 2px 4px;
  }
  
  .calendar-legend {
    flex-wrap: wrap;
    gap: 1rem;
  }

  .day-popover {
    left: 4px;
    right: 4px;
    top: 26px;
    bottom: 4px;
  }
}

@media (max-width: 480px) {
  .calendar-day {
    min-height: 50px;
  }
  
  .weekday {
    font-size: 0.75rem;
    padding: 0.25rem;
  }
}
</style>
