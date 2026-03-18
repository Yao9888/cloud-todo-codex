<script setup>
import { onMounted, onUnmounted, ref, computed, watch } from 'vue'
import { useTaskStore } from '../stores/task'
import { listArchiveMonths, listArchivedTasksByDueMonth } from '../utils/archiveDb'

const emit = defineEmits(['edit', 'add'])

const taskStore = useTaskStore()

// 当前显示的月份
const currentMonth = ref(new Date())
const openDayKey = ref(null) // pinned day flyout
const hoverDayKey = ref(null)
const flyoutPos = ref({ x: 0, y: 0 })
let hideTimer = null

// 计算属性
const tasks = computed(() => taskStore.tasks)

const archiveMonths = ref([])
const archivedDueRecords = ref([]) // records for current month (completed+deleted)

const showMonthPicker = ref(false)
const pickerYear = ref(new Date().getFullYear())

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
  hoverDayKey.value = null
  showMonthPicker.value = false
}

function nextMonth() {
  currentMonth.value = new Date(year.value, month.value + 1, 1)
  openDayKey.value = null
  hoverDayKey.value = null
  showMonthPicker.value = false
}

function goToToday() {
  currentMonth.value = new Date()
  openDayKey.value = null
  hoverDayKey.value = null
  showMonthPicker.value = false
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
  hoverDayKey.value = null
  showMonthPicker.value = false
}

function editTask(task) {
  emit('edit', task)
}

function addTaskForDay(dayInfo) {
  if (!dayInfo?.dateKey) return
  emit('add', dayInfo.dateKey)
}

function openPicker() {
  pickerYear.value = year.value
  showMonthPicker.value = true
}

function closePicker() {
  showMonthPicker.value = false
}

function pickPrevYear() {
  pickerYear.value -= 1
}

function pickNextYear() {
  pickerYear.value += 1
}

function pickMonth(m) {
  currentMonth.value = new Date(pickerYear.value, m - 1, 1)
  showMonthPicker.value = false
  openDayKey.value = null
  hoverDayKey.value = null
}

function keepFlyout() {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

function scheduleHideFlyout() {
  if (openDayKey.value) return
  hideTimer = setTimeout(() => {
    hoverDayKey.value = null
    hideTimer = null
  }, 120)
}

function onDayEnter(dayInfo, e) {
  if (!dayInfo?.dateKey) return
  keepFlyout()
  hoverDayKey.value = dayInfo.dateKey
  flyoutPos.value = { x: e?.clientX || 0, y: e?.clientY || 0 }
}

function onDayMove(dayInfo, e) {
  if (!dayInfo?.dateKey) return
  if (hoverDayKey.value !== dayInfo.dateKey) hoverDayKey.value = dayInfo.dateKey
  flyoutPos.value = { x: e?.clientX || 0, y: e?.clientY || 0 }
}

function onDayLeave() {
  scheduleHideFlyout()
}

const activeFlyoutKey = computed(() => openDayKey.value || hoverDayKey.value || null)
const flyoutItems = computed(() => {
  const key = activeFlyoutKey.value
  if (!key) return []
  const day = calendarDays.value.find(d => d.dateKey === key)
  return day?.tasks || []
})

const flyoutStyle = computed(() => {
  const baseLeft = flyoutPos.value.x + 18
  const baseTop = flyoutPos.value.y + 18

  if (typeof window === 'undefined') {
    return { left: `${baseLeft}px`, top: `${baseTop}px` }
  }

  const width = 380
  const margin = 12
  const maxLeft = Math.max(margin, window.innerWidth - width - margin)
  const left = Math.min(baseLeft, maxLeft)
  const top = Math.min(baseTop, window.innerHeight - margin - 120)

  return { left: `${left}px`, top: `${top}px` }
})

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
  for (let y = nowY - 5; y <= nowY + 2; y++) set.add(y)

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

onMounted(async () => {
  archiveMonths.value = await listArchiveMonths()
  await loadArchiveForMonth(currentMonth.value)
})

watch(currentMonth, async () => {
  await loadArchiveForMonth(currentMonth.value)
  openDayKey.value = null
  hoverDayKey.value = null
  showMonthPicker.value = false
})

onUnmounted(() => {
  if (hideTimer) clearTimeout(hideTimer)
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
        <button class="month-title handwritten-title" @click.stop="showMonthPicker ? closePicker() : openPicker()">
          {{ monthName }}
          <span class="caret">{{ showMonthPicker ? '▲' : '▼' }}</span>
        </button>

        <div v-if="showMonthPicker" class="month-picker hand-drawn-card" @click.stop>
          <div class="picker-head">
            <button class="hand-drawn-btn icon-btn" @click="pickPrevYear">◀</button>
            <select v-model.number="pickerYear" class="hand-drawn-select year-select">
              <option v-for="y in yearOptions" :key="y" :value="y">{{ y }} 年</option>
            </select>
            <button class="hand-drawn-btn icon-btn" @click="pickNextYear">▶</button>
          </div>
          <div class="picker-grid">
            <button v-for="m in 12" :key="m" class="hand-drawn-btn month-btn" @click="pickMonth(m)">
              {{ m }} 月
            </button>
          </div>
        </div>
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

    <div v-if="showMonthPicker" class="picker-scrim" @click="closePicker"></div>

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
        @dblclick.stop="addTaskForDay(dayInfo)"
        @mouseenter="onDayEnter(dayInfo, $event)"
        @mousemove="onDayMove(dayInfo, $event)"
        @mouseleave="onDayLeave"
      >
        <div class="day-number">
          {{ dayInfo.day }}
        </div>

        <div v-if="dayInfo.tasks.length > 0" class="day-lines" :title="`共 ${dayInfo.tasks.length} 条`">
          <div
            v-for="item in dayInfo.tasks.slice(0, 2)"
            :key="item.type === 'archived' ? item.record.id : item.task.id"
            class="line-item"
            :class="{ archived: item.type === 'archived' }"
            @click.stop="item.type === 'active' ? editTask(item.task) : null"
          >
            <span class="line-dot" :style="{ backgroundColor: getItemColor(item) }"></span>
            <span v-if="item.type === 'archived'" class="line-flag" :class="item.record?.status">
              {{ item.record?.status === 'deleted' ? '删' : '档' }}
            </span>
            <span class="line-text">{{ item.type === 'archived' ? (item.task?.title || '(无标题)') : item.task.title }}</span>
          </div>

          <div v-if="dayInfo.tasks.length > 2" class="line-more">
            +{{ dayInfo.tasks.length - 2 }}
          </div>
        </div>

        <!-- 今日标记 -->
        <div v-if="dayInfo.isToday" class="today-badge">
          今天
        </div>
      </div>
    </div>

    <div
      v-if="activeFlyoutKey"
      class="day-flyout hand-drawn-card"
      :style="flyoutStyle"
      @mouseenter="keepFlyout"
      @mouseleave="scheduleHideFlyout"
    >
      <div class="flyout-head">
        <div class="flyout-title">{{ activeFlyoutKey }}</div>
        <div class="flyout-actions">
          <button class="hand-drawn-btn icon-btn" title="固定/取消固定" @click.stop="openDayKey = openDayKey ? null : activeFlyoutKey">📌</button>
          <button class="hand-drawn-btn icon-btn" title="关闭" @click.stop="openDayKey = null; hoverDayKey = null">✕</button>
        </div>
      </div>
      <div class="flyout-list">
        <div
          v-for="item in flyoutItems"
          :key="item.type === 'archived' ? item.record.id : item.task.id"
          class="flyout-item"
          :class="{ archived: item.type === 'archived' }"
          :title="item.type === 'active' ? '点击编辑' : '已归档（只读）'"
          @click.stop="item.type === 'active' ? editTask(item.task) : null"
        >
          <span class="flyout-dot" :style="{ backgroundColor: getItemColor(item) }"></span>
          <span v-if="item.type === 'archived'" class="flyout-flag" :class="item.record?.status">{{ item.record?.status === 'deleted' ? '删' : '档' }}</span>
          <span class="flyout-text">{{ item.type === 'archived' ? (item.task?.title || '(无标题)') : item.task.title }}</span>
        </div>
      </div>
      <div class="flyout-foot">提示：双击对应日期格子可添加任务。悬停实时刷新；点击📌可固定。</div>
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
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 240px;
}

.month-title {
  background: transparent;
  border: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem;
}

.month-title:hover {
  color: var(--theme-primary-dark);
}

.caret {
  font-size: 0.9rem;
  color: var(--theme-text-light);
}

.picker-scrim {
  position: fixed;
  inset: 0;
  background: transparent;
  z-index: 40;
}

.month-picker {
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  width: 320px;
  padding: 0.75rem;
}

.picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--theme-border);
  margin-bottom: 0.5rem;
}

.year-select {
  min-width: 140px;
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
}

.month-btn {
  padding: 0.5rem 0.25rem;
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
  overflow: hidden;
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

.day-lines {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 0.25rem;
  min-height: 0;
}

.line-item {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 3px 6px;
  border-radius: 10px;
  border: 1px solid var(--theme-border);
  background: rgba(255, 255, 255, 0.55);
  cursor: pointer;
  transition: background 0.12s ease, transform 0.12s ease;
}

.line-item.archived {
  cursor: default;
}

.line-item:hover {
  background: var(--theme-bg);
  transform: translateY(-1px);
}

.line-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.line-flag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 6px;
  font-size: 0.7rem;
  font-weight: 900;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  color: var(--theme-text-light);
  flex-shrink: 0;
}

.line-flag.completed {
  border-color: rgba(16, 185, 129, 0.6);
  color: #10b981;
}

.line-flag.deleted {
  border-color: rgba(239, 68, 68, 0.6);
  color: #ef4444;
}

.line-text {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--theme-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.line-more {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  font-size: 0.75rem;
  font-weight: 800;
  color: var(--theme-text-light);
  border: 1px dashed var(--theme-border);
  border-radius: 10px;
  padding: 2px 6px;
  background: transparent;
}


.day-flyout {
  position: fixed;
  z-index: 3000;
  width: 380px;
  max-width: calc(100vw - 24px);
  max-height: 60vh;
  overflow: hidden;
  padding: 0.75rem;
  border: 2px solid var(--theme-text);
  box-shadow: 4px 4px 0 var(--theme-shadow);
  background: var(--theme-surface);
}

.flyout-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--theme-border);
  margin-bottom: 0.5rem;
}

.flyout-title {
  font-weight: 900;
  color: var(--theme-text);
  font-size: 0.95rem;
}

.flyout-actions {
  display: flex;
  gap: 0.25rem;
}

.flyout-list {
  overflow: auto;
  max-height: 46vh;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding-right: 0.25rem;
}

.flyout-item {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.5rem 0.6rem;
  border-radius: 12px;
  border: 1px solid var(--theme-border);
  background: var(--theme-bg);
  cursor: pointer;
}

.flyout-item.archived {
  cursor: default;
}

.flyout-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-top: 0.25rem;
  flex-shrink: 0;
}

.flyout-flag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 6px;
  font-size: 0.7rem;
  font-weight: 900;
  border: 1px solid var(--theme-border);
  background: var(--theme-surface);
  color: var(--theme-text-light);
  flex-shrink: 0;
  margin-top: 0.1rem;
}

.flyout-flag.completed {
  border-color: rgba(16, 185, 129, 0.6);
  color: #10b981;
}

.flyout-flag.deleted {
  border-color: rgba(239, 68, 68, 0.6);
  color: #ef4444;
}

.flyout-text {
  font-weight: 700;
  color: var(--theme-text);
  font-size: 0.9rem;
  line-height: 1.25;
  white-space: normal;
  overflow-wrap: anywhere;
}

.flyout-foot {
  padding-top: 0.5rem;
  margin-top: 0.5rem;
  border-top: 1px solid var(--theme-border);
  color: var(--theme-text-light);
  font-size: 0.8rem;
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
  
  .calendar-legend {
    flex-wrap: wrap;
    gap: 1rem;
  }

  .month-picker {
    width: min(320px, calc(100vw - 24px));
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
