import { defineStore } from 'pinia'
import { ref, computed, toRaw } from 'vue'
import { exportTasksToExcel, importTasksFromExcel } from '../utils/export'
import { archivePut, archivePutMany, createArchiveRecord, formatLocalDateTime } from '../utils/archiveDb'

// 任务数据结构
const createTask = (title, dueDate = null) => ({
  id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
  title,
  description: '',
  completed: false,
  dueDate, // 格式：YYYY-MM-DD
  priority: 'normal', // low, normal, high, urgent
  tags: [],
  subtasks: [],
  subtaskMode: 'all', // all | sequential
  createdAt: new Date().toISOString(),
  completedAt: null,
  reminders: [],
  repeatRule: null // { type: 'daily' | 'weekly' | 'monthly', interval: 1 }
})

export const useTaskStore = defineStore('tasks', () => {
  // 任务列表
  const tasks = ref([])
  
  // 筛选状态
  const filterStatus = ref('all') // all, active, completed
  const filterPriority = ref('all') // all, low, normal, high, urgent
  const filterTag = ref('all')
  const searchQuery = ref('')
  const searchGlobal = ref(false) // 仅在有搜索词时启用：跳过“只看今天”日期过滤
  const viewMode = ref('list') // list, calendar
  
  // 计算属性 - 所有标签
  const allTags = computed(() => {
    const tagSet = new Set()
    tasks.value.forEach(task => {
      task.tags.forEach(tag => tagSet.add(tag))
    })
    return Array.from(tagSet).sort()
  })
  
  // 计算属性 - 筛选后的任务
  const filteredTasks = computed(() => {
    // 获取今天的日期（本地时间）
    const today = new Date()
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const isGlobalSearch = searchGlobal.value && Boolean(searchQuery.value && searchQuery.value.trim())
    
    console.log('=== 筛选任务 ===')
    console.log('今天日期:', todayStr)
    
    let result = tasks.value.filter(task => {
      // 状态筛选
      if (filterStatus.value === 'active' && task.completed) return false
      if (filterStatus.value === 'completed' && !task.completed) return false
      
      // 优先级筛选
      if (filterPriority.value !== 'all' && task.priority !== filterPriority.value) return false
      
      // 标签筛选
      if (filterTag.value !== 'all' && !task.tags.includes(filterTag.value)) return false
      
      // 搜索
      if (searchQuery.value) {
        const query = searchQuery.value.toLowerCase()
        const matchTitle = task.title.toLowerCase().includes(query)
        const matchDesc = task.description.toLowerCase().includes(query)
        const matchTag = task.tags.some(tag => tag.toLowerCase().includes(query))
        const matchSubtask = (task.subtasks || []).some(st => (st?.title || '').toLowerCase().includes(query))
        if (!matchTitle && !matchDesc && !matchTag && !matchSubtask) return false
      }
      
      // 日期筛选逻辑：
      if (!isGlobalSearch) {
        // 1. 未完成任务：只显示今天及之前到期的，未来日期的不显示
        if (!task.completed && task.dueDate && task.dueDate > todayStr) {
          console.log(`过滤 [${task.title}]: 未来日期的未完成任务 (${task.dueDate})`)
          return false
        }
        
        // 2. 已完成任务：只要是今天完成的，都显示
        //    昨天及之前完成的不显示
        if (task.completed) {
          if (!task.completedAt) {
            console.log(`过滤 [${task.title}]: 已完成但没有完成时间`)
            return false
          }
          const completedDate = task.completedAt.split('T')[0]
          if (completedDate < todayStr) {
            console.log(`过滤 [${task.title}]: 昨天或之前完成的 (${completedDate})`)
            return false
          }
          console.log(`保留 [${task.title}]: 今天完成的 (${completedDate})`)
        }
      }
      
      return true
    })
    
    // 不在这里做排序：排序由 tasks 数组本身的顺序决定（支持拖拽“放哪就在哪”）。
    
    console.log('筛选后任务数:', result.length)
    console.log('================')
    
    return result
  })
  
  // 计算属性 - 统计信息
  const stats = computed(() => {
    const total = tasks.value.length
    const completed = tasks.value.filter(t => t.completed).length
    const active = total - completed
    const overdue = tasks.value.filter(t => {
      if (!t.dueDate || t.completed) return false
      return new Date(t.dueDate) < new Date(new Date().toDateString())
    }).length
    
    return { total, completed, active, overdue }
  })
  
  // 添加任务
  function addTask(title, dueDate = null) {
    const task = createTask(title, dueDate)
    tasks.value.unshift(task)
    saveTasks()
    return task
  }
  
  // 更新任务
  function updateTask(id, updates) {
    const task = tasks.value.find(t => t.id === id)
    if (task) {
      Object.assign(task, updates)
      saveTasks()
    }
  }
  
  // 删除任务
  async function deleteTask(id) {
    const index = tasks.value.findIndex(t => t.id === id)
    if (index !== -1) {
      const task = toRaw(tasks.value[index])
      const deletedAt = formatLocalDateTime()

      try {
        const record = createArchiveRecord(task, 'deleted', {
          eventAtLocal: deletedAt
        })
        await archivePut(record)
        tasks.value.splice(index, 1)
        saveTasks()
      } catch (e) {
        console.error('Failed to archive deleted task:', e)
        alert('归档失败，任务未删除。请稍后重试。')
      }
    }
  }
  
  // 切换任务完成状态
  async function toggleTask(id) {
    const task = tasks.value.find(t => t.id === id)
    if (task) {
      if (!task.completed) {
        // 当天完成：保留在当天列表里（便于回看），并置底。
        const completedAt = formatLocalDateTime()
        task.completed = true
        task.completedAt = completedAt

        // Move to bottom to match "completed at bottom" expectation.
        const index = tasks.value.findIndex(t => t.id === id)
        if (index !== -1) {
          const [moved] = tasks.value.splice(index, 1)
          tasks.value.push(moved)
        }

        saveTasks()

        // Best-effort: write snapshot into archive for history/search/calendar.
        try {
          const taskSnapshot = {
            ...toRaw(task),
            completed: true,
            completedAt
          }
          const record = createArchiveRecord(taskSnapshot, 'completed', {
            eventAtLocal: completedAt,
            archivedAtISO: (() => {
              const d = new Date(completedAt)
              return Number.isNaN(d.getTime()) ? null : d.toISOString()
            })()
          })
          await archivePut(record)
        } catch (e) {
          console.error('Failed to archive completed task:', e)
          // Do not block completion UX; user still sees it as completed today.
        }

        return
      }

      // 取消完成：回到进行中（按当前顺序，不自动置顶）。
      task.completed = false
      task.completedAt = null
      saveTasks()
    }
  }

  // 从归档恢复回待办列表（供归档模块调用）
  function restoreTaskFromArchive(taskSnapshot, options = {}) {
    if (!taskSnapshot) return

    const restored = {
      ...taskSnapshot,
      archivedStatus: undefined,
      deletedAt: undefined,
      // 恢复回待办时，确保是未完成状态
      completed: false,
      completedAt: null
    }

    if (options.dueDate) restored.dueDate = options.dueDate

    const existingIndex = tasks.value.findIndex(t => t.id === restored.id)
    if (existingIndex !== -1) tasks.value.splice(existingIndex, 1)

    tasks.value.unshift(restored)
    saveTasks()
  }
  
  // 添加子任务
  function addSubtask(taskId, title) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      task.subtasks.push({
        id: Date.now().toString(),
        title,
        completed: false
      })
      saveTasks()
    }
  }
  
  // 切换子任务状态
  function toggleSubtask(taskId, subtaskId) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      const subtask = task.subtasks.find(st => st.id === subtaskId)
      if (subtask) {
        subtask.completed = !subtask.completed
        saveTasks()
      }
    }
  }
  
  // 删除子任务
  function deleteSubtask(taskId, subtaskId) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      const index = task.subtasks.findIndex(st => st.id === subtaskId)
      if (index !== -1) {
        task.subtasks.splice(index, 1)
        saveTasks()
      }
    }
  }
  
  // 添加标签到任务
  function addTagToTask(taskId, tag) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task && !task.tags.includes(tag)) {
      task.tags.push(tag)
      saveTasks()
    }
  }
  
  // 从任务移除标签
  function removeTagFromTask(taskId, tag) {
    const task = tasks.value.find(t => t.id === taskId)
    if (task) {
      task.tags = task.tags.filter(t => t !== tag)
      saveTasks()
    }
  }
  
  // 拖拽排序
  function reorderTasks(fromIndex, toIndex) {
    const filtered = filteredTasks.value
    const fromTask = filtered[fromIndex]
    const toTask = filtered[toIndex]
    
    const actualFromIndex = tasks.value.indexOf(fromTask)
    const actualToIndex = tasks.value.indexOf(toTask)
    
    if (actualFromIndex !== -1 && actualToIndex !== -1) {
      tasks.value.splice(actualFromIndex, 1)
      tasks.value.splice(actualToIndex, 0, fromTask)
      saveTasks()
    }
  }

  // 用于 Draggable v-model：传入“当前可见列表”的新顺序，把该顺序写回 tasks 数组。
  function reorderVisibleTasks(newVisibleList) {
    if (!Array.isArray(newVisibleList)) return

    const visibleIds = newVisibleList.map(t => t?.id).filter(Boolean)
    const visibleSet = new Set(visibleIds)
    const byId = new Map(tasks.value.map(t => [t.id, t]))

    const visible = visibleIds.map(id => byId.get(id)).filter(Boolean)
    const hidden = tasks.value.filter(t => !visibleSet.has(t.id))

    tasks.value = [...visible, ...hidden]
    saveTasks()
  }
  
  // 导出任务数据
  function exportTasks(format = 'json') {
    if (format === 'json') {
      const data = JSON.stringify(tasks.value, null, 2)
      const blob = new Blob([data], { type: 'application/json' })
      downloadBlob(blob, `ticking-todo-${new Date().toISOString().split('T')[0]}.json`)
    } else if (format === 'excel') {
      exportTasksToExcel(tasks.value)
    }
  }
  
  // 导入任务数据
  async function importTasksData(file, format = 'json') {
    try {
      if (format === 'json') {
        const text = await file.text()
        const imported = JSON.parse(text)
        if (Array.isArray(imported)) {
          tasks.value = [...tasks.value, ...imported]
          saveTasks()
          return { success: true, count: imported.length }
        }
      } else if (format === 'excel') {
        const imported = await importTasksFromExcel(file)
        if (Array.isArray(imported)) {
          tasks.value = [...tasks.value, ...imported]
          saveTasks()
          return { success: true, count: imported.length }
        }
      }
      return { success: false, error: 'Invalid format' }
    } catch (e) {
      return { success: false, error: e.message }
    }
  }
  
  // 保存到 localStorage
  function saveTasks() {
    localStorage.setItem('ticking-tasks', JSON.stringify(tasks.value))
  }
  
  // 从 localStorage 加载
  function loadTasks() {
    const saved = localStorage.getItem('ticking-tasks')
    if (saved) {
      try {
        tasks.value = JSON.parse(saved)
      } catch (e) {
        console.error('Failed to load tasks:', e)
      }
    }
  }

  async function purgeOldCompletedToArchive() {
    // Keep only "today completed" in main list; older completed should live in archive.
    const today = new Date()
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

    const oldCompleted = tasks.value.filter(t => {
      if (!t || !t.completed) return false
      if (!t.completedAt) return true // legacy: treat as old
      const completedDate = String(t.completedAt).split('T')[0]
      return completedDate < todayStr
    })

    if (oldCompleted.length === 0) return

    try {
      const records = oldCompleted.map(t0 => {
        const t = toRaw(t0)
        const archivedAtISO = (() => {
          const raw = t.completedAt || t.createdAt
          const d = raw ? new Date(raw) : null
          return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null
        })()

        return createArchiveRecord(t, 'completed', {
          eventAtLocal: t.completedAt || null,
          archivedAtISO
        })
      })

      await archivePutMany(records)
      tasks.value = tasks.value.filter(t => !oldCompleted.includes(t))
      saveTasks()
    } catch (e) {
      console.error('Failed to purge old completed tasks:', e)
      // Best-effort; do not break app if archive is unavailable.
    }
  }
  
  // 初始化
  loadTasks()
  void purgeOldCompletedToArchive()
  
  return {
    tasks,
    filterStatus,
    filterPriority,
    filterTag,
    searchQuery,
    searchGlobal,
    viewMode,
    filteredTasks,
    allTags,
    stats,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addTagToTask,
    removeTagFromTask,
    reorderTasks,
    reorderVisibleTasks,
    exportTasks,
    importTasks: importTasksData,
    saveTasks,
    restoreTaskFromArchive
  }
})

// 辅助函数：下载 blob
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
