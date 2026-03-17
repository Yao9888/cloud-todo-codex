import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const usePomodoroStore = defineStore('pomodoro', () => {
  // 番茄钟配置
  const workDuration = ref(25 * 60) // 25 分钟
  const shortBreakDuration = ref(5 * 60) // 5 分钟
  const longBreakDuration = ref(15 * 60) // 15 分钟
  const autoStartBreaks = ref(false)
  const autoStartPomodoros = ref(false)
  
  // 状态
  const isActive = ref(false)
  const isPaused = ref(false)
  const timeLeft = ref(workDuration.value)
  const mode = ref('work') // work, shortBreak, longBreak
  const completedPomodoros = ref(0)
  const currentTaskId = ref(null)
  
  // 计时器引用
  let timerInterval = null
  
  // 计算属性 - 格式化时间
  const formattedTime = computed(() => {
    const minutes = Math.floor(timeLeft.value / 60)
    const seconds = timeLeft.value % 60
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  })
  
  // 计算属性 - 进度百分比
  const progress = computed(() => {
    const total = mode.value === 'work' 
      ? workDuration.value 
      : mode.value === 'shortBreak' 
        ? shortBreakDuration.value 
        : longBreakDuration.value
    return ((total - timeLeft.value) / total) * 100
  })
  
  // 开始番茄钟
  function start(taskId = null) {
    if (taskId) {
      currentTaskId.value = taskId
    }
    
    isActive.value = true
    isPaused.value = false
    
    timerInterval = setInterval(() => {
      if (timeLeft.value > 0) {
        timeLeft.value--
      } else {
        completeTimer()
      }
    }, 1000)
  }
  
  // 暂停
  function pause() {
    isPaused.value = true
    if (timerInterval) {
      clearInterval(timerInterval)
      timerInterval = null
    }
  }
  
  // 恢复
  function resume() {
    if (isPaused.value) {
      isActive.value = true
      isPaused.value = false
      
      timerInterval = setInterval(() => {
        if (timeLeft.value > 0) {
          timeLeft.value--
        } else {
          completeTimer()
        }
      }, 1000)
    }
  }
  
  // 停止
  function stop() {
    isActive.value = false
    isPaused.value = false
    if (timerInterval) {
      clearInterval(timerInterval)
      timerInterval = null
    }
    resetTimer()
  }
  
  // 完成计时
  function completeTimer() {
    if (timerInterval) {
      clearInterval(timerInterval)
      timerInterval = null
    }
    
    if (mode.value === 'work') {
      completedPomodoros.value++
      
      // 每 4 个番茄钟后长休息
      if (completedPomodoros.value % 4 === 0) {
        switchMode('longBreak')
      } else {
        switchMode('shortBreak')
      }
      
      if (autoStartBreaks.value) {
        setTimeout(() => start(), 1000)
      }
    } else {
      switchMode('work')
      
      if (mode.value === 'work' && autoStartPomodoros.value) {
        setTimeout(() => start(), 1000)
      }
    }
  }
  
  // 切换模式
  function switchMode(newMode) {
    mode.value = newMode
    timeLeft.value = newMode === 'work' 
      ? workDuration.value 
      : newMode === 'shortBreak' 
        ? shortBreakDuration.value 
        : longBreakDuration.value
  }
  
  // 重置计时器
  function resetTimer() {
    timeLeft.value = mode.value === 'work' 
      ? workDuration.value 
      : mode.value === 'shortBreak' 
        ? shortBreakDuration.value 
        : longBreakDuration.value
  }
  
  // 设置工作时长
  function setWorkDuration(minutes) {
    workDuration.value = minutes * 60
    if (mode.value === 'work') {
      timeLeft.value = workDuration.value
    }
  }
  
  // 设置短休息时长
  function setShortBreakDuration(minutes) {
    shortBreakDuration.value = minutes * 60
    if (mode.value === 'shortBreak') {
      timeLeft.value = shortBreakDuration.value
    }
  }
  
  // 设置长休息时长
  function setLongBreakDuration(minutes) {
    longBreakDuration.value = minutes * 60
    if (mode.value === 'longBreak') {
      timeLeft.value = longBreakDuration.value
    }
  }
  
  // 加载保存的配置
  function loadSettings() {
    const saved = localStorage.getItem('ticking-pomodoro-settings')
    if (saved) {
      try {
        const settings = JSON.parse(saved)
        workDuration.value = settings.workDuration || 25 * 60
        shortBreakDuration.value = settings.shortBreakDuration || 5 * 60
        longBreakDuration.value = settings.longBreakDuration || 15 * 60
        autoStartBreaks.value = settings.autoStartBreaks || false
        autoStartPomodoros.value = settings.autoStartPomodoros || false
        completedPomodoros.value = settings.completedPomodoros || 0
        resetTimer()
      } catch (e) {
        console.error('Failed to load pomodoro settings:', e)
      }
    }
  }
  
  // 保存配置
  function saveSettings() {
    const settings = {
      workDuration: workDuration.value,
      shortBreakDuration: shortBreakDuration.value,
      longBreakDuration: longBreakDuration.value,
      autoStartBreaks: autoStartBreaks.value,
      autoStartPomodoros: autoStartPomodoros.value,
      completedPomodoros: completedPomodoros.value
    }
    localStorage.setItem('ticking-pomodoro-settings', JSON.stringify(settings))
  }
  
  // 初始化
  loadSettings()
  
  return {
    isActive,
    isPaused,
    timeLeft,
    mode,
    completedPomodoros,
    currentTaskId,
    formattedTime,
    progress,
    workDuration,
    shortBreakDuration,
    longBreakDuration,
    autoStartBreaks,
    autoStartPomodoros,
    start,
    pause,
    resume,
    stop,
    switchMode,
    resetTimer,
    setWorkDuration,
    setShortBreakDuration,
    setLongBreakDuration,
    saveSettings
  }
})
