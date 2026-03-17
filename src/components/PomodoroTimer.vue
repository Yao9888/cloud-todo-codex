<script setup>
import { computed } from 'vue'
import { usePomodoroStore } from '../stores/pomodoro'

const emit = defineEmits(['close'])

const pomodoroStore = usePomodoroStore()

// 计算属性
const formattedTime = computed(() => pomodoroStore.formattedTime)
const progress = computed(() => pomodoroStore.progress)
const mode = computed(() => pomodoroStore.mode)
const isActive = computed(() => pomodoroStore.isActive)
const isPaused = computed(() => pomodoroStore.isPaused)
const completedPomodoros = computed(() => pomodoroStore.completedPomodoros)

// 模式名称
const modeName = computed(() => {
  switch (mode.value) {
    case 'work': return '🍅 专注工作'
    case 'shortBreak': return '☕ 短休息'
    case 'longBreak': return '🌴 长休息'
    default: return '🍅 番茄钟'
  }
})

// 方法
function handleStart() {
  if (!isActive.value) {
    pomodoroStore.start()
  } else if (isPaused.value) {
    pomodoroStore.resume()
  }
}

function handlePause() {
  pomodoroStore.pause()
}

function handleStop() {
  pomodoroStore.stop()
}

function handleReset() {
  pomodoroStore.resetTimer()
}

function switchMode(newMode) {
  pomodoroStore.switchMode(newMode)
}

// 进度环样式
const circleProgress = computed(() => {
  const radius = 120
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (progress.value / 100) * circumference
  return offset
})
</script>

<template>
  <div class="modal-overlay" @click.self="emit('close')">
    <div class="pomodoro-modal hand-drawn-card">
      <!-- 头部 -->
      <div class="modal-header">
        <h2 class="handwritten-title">{{ modeName }}</h2>
        <button 
          class="hand-drawn-btn icon-btn"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>

      <!-- 计时器显示 -->
      <div class="timer-display">
        <!-- 进度环 -->
        <svg class="progress-ring" width="300" height="300">
          <circle
            class="progress-ring-bg"
            stroke="var(--theme-border)"
            stroke-width="8"
            fill="transparent"
            r="120"
            cx="150"
            cy="150"
          />
          <circle
            class="progress-ring-circle"
            stroke="var(--theme-primary)"
            stroke-width="8"
            fill="transparent"
            :r="120"
            cx="150"
            cy="150"
            :style="{
              strokeDasharray: 2 * Math.PI * 120,
              strokeDashoffset: circleProgress
            }"
            transform="rotate(-90 150 150)"
          />
        </svg>
        
        <!-- 时间显示 -->
        <div class="time-content">
          <div class="time">{{ formattedTime }}</div>
          <div class="completed-count">
            🎯 今日完成：{{ completedPomodoros }} 个番茄
          </div>
        </div>
      </div>

      <!-- 控制按钮 -->
      <div class="timer-controls">
        <button 
          v-if="!isActive || isPaused"
          class="hand-drawn-btn primary timer-btn"
          @click="handleStart"
        >
          {{ isPaused ? '▶ 继续' : '▶ 开始' }}
        </button>
        
        <button 
          v-else
          class="hand-drawn-btn timer-btn"
          @click="handlePause"
        >
          ⏸ 暂停
        </button>
        
        <button 
          class="hand-drawn-btn timer-btn"
          @click="handleReset"
        >
          ↻ 重置
        </button>
        
        <button 
          class="hand-drawn-btn timer-btn"
          @click="handleStop"
        >
          ⏹ 停止
        </button>
      </div>

      <!-- 模式切换 -->
      <div class="mode-selector">
        <button 
          class="mode-btn hand-drawn-btn"
          :class="{ active: mode === 'work' }"
          @click="switchMode('work')"
        >
          🍅 工作
        </button>
        <button 
          class="mode-btn hand-drawn-btn"
          :class="{ active: mode === 'shortBreak' }"
          @click="switchMode('shortBreak')"
        >
          ☕ 短休息
        </button>
        <button 
          class="mode-btn hand-drawn-btn"
          :class="{ active: mode === 'longBreak' }"
          @click="switchMode('longBreak')"
        >
          🌴 长休息
        </button>
      </div>

      <!-- 设置提示 -->
      <div class="settings-hint">
        💡 建议：工作 25 分钟，休息 5 分钟，每 4 个番茄钟后长休息 15 分钟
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

.pomodoro-modal {
  width: 100%;
  max-width: 450px;
  animation: modalSlideIn 0.3s ease-out;
}

@keyframes modalSlideIn {
  from {
    opacity: 0;
    transform: translateY(-20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 1rem;
  border-bottom: 2px solid var(--theme-border);
  margin-bottom: 1.5rem;
}

.modal-header h2 {
  font-size: 1.5rem;
}

/* 计时器显示 */
.timer-display {
  position: relative;
  display: flex;
  justify-content: center;
  margin: 2rem 0;
}

.progress-ring {
  width: 300px;
  height: 300px;
}

.progress-ring-circle {
  transition: stroke-dashoffset 0.5s ease;
  stroke-linecap: round;
}

.time-content {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.time {
  font-size: 4rem;
  font-weight: bold;
  font-family: 'Courier New', monospace;
  color: var(--theme-text);
  line-height: 1;
}

.completed-count {
  margin-top: 0.5rem;
  font-size: 1rem;
  color: var(--theme-text-light);
}

/* 控制按钮 */
.timer-controls {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.timer-btn {
  min-width: 80px;
}

/* 模式切换 */
.mode-selector {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  margin-bottom: 1rem;
}

.mode-btn {
  flex: 1;
}

.mode-btn.active {
  background: var(--theme-primary-dark);
  color: white;
}

/* 设置提示 */
.settings-hint {
  text-align: center;
  font-size: 0.875rem;
  color: var(--theme-text-light);
  padding: 0.75rem;
  background: var(--theme-bg);
  border-radius: 8px;
  border-left: 3px solid var(--theme-primary);
}

/* 响应式 */
@media (max-width: 480px) {
  .progress-ring {
    width: 240px;
    height: 240px;
  }
  
  .time {
    font-size: 3rem;
  }
  
  .timer-controls {
    gap: 0.5rem;
  }
  
  .timer-btn {
    min-width: 60px;
    font-size: 0.875rem;
  }
  
  .mode-selector {
    flex-direction: column;
  }
}
</style>
