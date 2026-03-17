<script setup>
import { computed } from 'vue'
import { useTaskStore } from '../stores/task'
import { usePomodoroStore } from '../stores/pomodoro'

const emit = defineEmits(['close'])

const taskStore = useTaskStore()
const pomodoroStore = usePomodoroStore()

// 计算属性
const stats = computed(() => taskStore.stats)
const tasks = computed(() => taskStore.tasks)
const completedPomodoros = computed(() => pomodoroStore.completedPomodoros)

// 按优先级统计
const priorityStats = computed(() => {
  const counts = { low: 0, normal: 0, high: 0, urgent: 0 }
  tasks.value.forEach(task => {
    if (!task.completed) {
      counts[task.priority]++
    }
  })
  return counts
})

// 按日期统计（最近 7 天）
const weekStats = computed(() => {
  const days = []
  const today = new Date()
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const dateStr = date.toISOString().split('T')[0]
    
    const dayTasks = tasks.value.filter(task => {
      if (!task.dueDate) return false
      return task.dueDate === dateStr
    })
    
    const completed = dayTasks.filter(t => t.completed).length
    const total = dayTasks.length
    
    days.push({
      date: dateStr,
      dayName: date.toLocaleDateString('zh-CN', { weekday: 'short' }),
      day: date.getDate(),
      total,
      completed
    })
  }
  
  return days
})

// 标签统计
const tagStats = computed(() => {
  const counts = {}
  tasks.value.forEach(task => {
    task.tags.forEach(tag => {
      counts[tag] = (counts[tag] || 0) + 1
    })
  })
  
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
})

// 完成率
const completionRate = computed(() => {
  if (stats.value.total === 0) return 0
  return Math.round((stats.value.completed / stats.value.total) * 100)
})

// 最大优先级数量（用于图表）
const maxPriority = computed(() => {
  return Math.max(...Object.values(priorityStats.value), 1)
})

// 最大任务数（用于周统计图表）
const maxWeekTasks = computed(() => {
  return Math.max(...weekStats.value.map(d => d.total), 1)
})
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="stats-modal hand-drawn-card">
      <!-- 头部 -->
      <div class="modal-header">
        <h2 class="handwritten-title">📊 数据统计</h2>
        <button 
          class="hand-drawn-btn icon-btn"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>

      <div class="stats-content">
        <!-- 概览卡片 -->
        <div class="overview-cards">
          <div class="stat-card">
            <div class="stat-value">{{ stats.total }}</div>
            <div class="stat-label">总任务数</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{{ stats.active }}</div>
            <div class="stat-label">进行中</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{{ stats.completed }}</div>
            <div class="stat-label">已完成</div>
          </div>
          <div class="stat-card warning">
            <div class="stat-value">{{ stats.overdue }}</div>
            <div class="stat-label">逾期</div>
          </div>
        </div>

        <!-- 完成率进度条 -->
        <div class="completion-section">
          <div class="completion-header">
            <span>完成率</span>
            <span class="completion-rate">{{ completionRate }}%</span>
          </div>
          <div class="progress-bar">
            <div 
              class="progress-fill"
              :style="{ width: completionRate + '%' }"
            ></div>
          </div>
        </div>

        <!-- 优先级分布 -->
        <div class="stats-section">
          <h3>⚡ 优先级分布</h3>
          <div class="priority-chart">
            <div class="priority-bar">
              <span class="priority-label">🔵 低</span>
              <div class="bar-container">
                <div 
                  class="bar-fill low"
                  :style="{ width: (priorityStats.low / maxPriority * 100) + '%' }"
                ></div>
              </div>
              <span class="bar-value">{{ priorityStats.low }}</span>
            </div>
            <div class="priority-bar">
              <span class="priority-label">⚪ 中</span>
              <div class="bar-container">
                <div 
                  class="bar-fill normal"
                  :style="{ width: (priorityStats.normal / maxPriority * 100) + '%' }"
                ></div>
              </div>
              <span class="bar-value">{{ priorityStats.normal }}</span>
            </div>
            <div class="priority-bar">
              <span class="priority-label">🟠 高</span>
              <div class="bar-container">
                <div 
                  class="bar-fill high"
                  :style="{ width: (priorityStats.high / maxPriority * 100) + '%' }"
                ></div>
              </div>
              <span class="bar-value">{{ priorityStats.high }}</span>
            </div>
            <div class="priority-bar">
              <span class="priority-label">🔴 紧急</span>
              <div class="bar-container">
                <div 
                  class="bar-fill urgent"
                  :style="{ width: (priorityStats.urgent / maxPriority * 100) + '%' }"
                ></div>
              </div>
              <span class="bar-value">{{ priorityStats.urgent }}</span>
            </div>
          </div>
        </div>

        <!-- 周统计 -->
        <div class="stats-section">
          <h3>📅 最近 7 天</h3>
          <div class="week-chart">
            <div 
              v-for="day in weekStats" 
              :key="day.date"
              class="week-day"
            >
              <div class="week-bar-container">
                <div 
                  class="week-bar-fill"
                  :style="{ height: (day.total / maxWeekTasks * 100) + '%' }"
                ></div>
              </div>
              <div class="week-label">{{ day.dayName }}</div>
              <div class="week-count">{{ day.total }}</div>
            </div>
          </div>
        </div>

        <!-- 标签统计 -->
        <div v-if="tagStats.length > 0" class="stats-section">
          <h3>🏷️ 热门标签</h3>
          <div class="tag-cloud">
            <span 
              v-for="[tag, count] in tagStats" 
              :key="tag"
              class="tag-item"
            >
              {{ tag }}
              <span class="tag-count">{{ count }}</span>
            </span>
          </div>
        </div>

        <!-- 番茄钟统计 -->
        <div class="stats-section">
          <h3>🍅 番茄钟</h3>
          <div class="pomodoro-stats">
            <div class="pomodoro-count">
              <span class="big-number">{{ completedPomodoros }}</span>
              <span class="label">今日完成番茄钟</span>
            </div>
            <div class="pomodoro-time">
              ≈ {{ completedPomodoros * 25 }} 分钟专注时间
            </div>
          </div>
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

.stats-modal {
  width: 100%;
  max-width: 600px;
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
  margin-bottom: 1.5rem;
  position: sticky;
  top: 0;
  background: var(--theme-surface);
  z-index: 10;
}

.modal-header h2 {
  font-size: 1.5rem;
}

.stats-content {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

/* 概览卡片 */
.overview-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1rem;
}

.stat-card {
  text-align: center;
  padding: 1rem;
  background: var(--theme-bg);
  border-radius: 12px;
  border: 2px solid var(--theme-border);
}

.stat-card.warning {
  border-color: #ff6b6b;
}

.stat-value {
  font-size: 2rem;
  font-weight: bold;
  color: var(--theme-primary-dark);
}

.stat-label {
  font-size: 0.75rem;
  color: var(--theme-text-light);
  margin-top: 0.25rem;
}

/* 完成率 */
.completion-section {
  padding: 1rem;
  background: var(--theme-bg);
  border-radius: 12px;
  border: 2px solid var(--theme-border);
}

.completion-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: var(--theme-text-light);
}

.completion-rate {
  color: var(--theme-primary-dark);
  font-size: 1.25rem;
}

.progress-bar {
  height: 12px;
  background: var(--theme-border);
  border-radius: 6px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--theme-primary), var(--theme-primary-dark));
  transition: width 0.5s ease;
}

/* 统计区域 */
.stats-section {
  padding: 1rem;
  background: var(--theme-bg);
  border-radius: 12px;
  border: 2px solid var(--theme-border);
}

.stats-section h3 {
  font-size: 1rem;
  margin-bottom: 1rem;
  color: var(--theme-text-light);
}

/* 优先级图表 */
.priority-chart {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.priority-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.priority-label {
  width: 60px;
  font-size: 0.875rem;
}

.bar-container {
  flex: 1;
  height: 20px;
  background: var(--theme-border);
  border-radius: 10px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  transition: width 0.5s ease;
}

.bar-fill.low { background: #3b82f6; }
.bar-fill.normal { background: #10b981; }
.bar-fill.high { background: #f97316; }
.bar-fill.urgent { background: #ef4444; }

.bar-value {
  width: 30px;
  text-align: right;
  font-weight: 600;
  font-size: 0.875rem;
}

/* 周统计图表 */
.week-chart {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}

.week-day {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.week-bar-container {
  width: 100%;
  height: 100px;
  background: var(--theme-border);
  border-radius: 8px 8px 0 0;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
}

.week-bar-fill {
  width: 100%;
  background: linear-gradient(to top, var(--theme-primary), var(--theme-primary-dark));
  transition: height 0.5s ease;
}

.week-label {
  font-size: 0.75rem;
  color: var(--theme-text-light);
}

.week-count {
  font-weight: 600;
  font-size: 0.875rem;
  color: var(--theme-text);
}

/* 标签云 */
.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tag-item {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--theme-surface);
  padding: 0.5rem 0.75rem;
  border-radius: 8px;
  border: 2px solid var(--theme-border);
  font-size: 0.875rem;
}

.tag-count {
  background: var(--theme-primary);
  color: white;
  font-size: 0.75rem;
  padding: 0.125rem 0.5rem;
  border-radius: 10px;
  font-weight: 600;
}

/* 番茄钟统计 */
.pomodoro-stats {
  text-align: center;
}

.pomodoro-count {
  margin-bottom: 0.5rem;
}

.big-number {
  display: block;
  font-size: 3rem;
  font-weight: bold;
  color: var(--theme-primary-dark);
}

.label {
  font-size: 0.875rem;
  color: var(--theme-text-light);
}

.pomodoro-time {
  font-size: 1rem;
  color: var(--theme-text-light);
}

/* 响应式 */
@media (max-width: 640px) {
  .overview-cards {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .week-chart {
    gap: 0.25rem;
  }
  
  .week-label {
    font-size: 0.625rem;
  }
  
  .week-count {
    font-size: 0.75rem;
  }
}
</style>
