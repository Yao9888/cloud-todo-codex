import * as XLSX from 'xlsx'

/**
 * 导出任务数据到 Excel
 * @param {Array} tasks - 任务数组
 */
export function exportTasksToExcel(tasks) {
  // 准备数据
  const data = tasks.map(task => ({
    'ID': task.id,
    '标题': task.title,
    '描述': task.description || '',
    '状态': task.completed ? '已完成' : '进行中',
    '优先级': getPriorityName(task.priority),
    '截止日期': task.dueDate || '',
    '标签': task.tags?.join(', ') || '',
    '子任务数': task.subtasks?.length || 0,
    '创建时间': formatDate(task.createdAt),
    '完成时间': task.completedAt ? formatDate(task.completedAt) : ''
  }))

  // 创建工作表
  const worksheet = XLSX.utils.json_to_sheet(data)

  // 设置列宽
  const colWidths = [
    { wch: 30 }, // ID
    { wch: 40 }, // 标题
    { wch: 60 }, // 描述
    { wch: 12 }, // 状态
    { wch: 12 }, // 优先级
    { wch: 15 }, // 截止日期
    { wch: 30 }, // 标签
    { wch: 12 }, // 子任务数
    { wch: 20 }, // 创建时间
    { wch: 20 }  // 完成时间
  ]
  worksheet['!cols'] = colWidths

  // 创建工作簿
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, '任务列表')

  // 添加统计工作表
  const statsData = calculateStats(tasks)
  const statsWorksheet = XLSX.utils.json_to_sheet(statsData)
  XLSX.utils.book_append_sheet(workbook, statsWorksheet, '统计信息')

  // 导出文件
  const fileName = `TickingTodo-${new Date().toISOString().split('T')[0]}.xlsx`
  XLSX.writeFile(workbook, fileName)
}

/**
 * 计算统计数据
 */
function calculateStats(tasks) {
  const total = tasks.length
  const completed = tasks.filter(t => t.completed).length
  const active = total - completed
  const overdue = tasks.filter(t => {
    if (!t.dueDate || t.completed) return false
    return new Date(t.dueDate) < new Date(new Date().toDateString())
  }).length

  const priorityCounts = { low: 0, normal: 0, high: 0, urgent: 0 }
  tasks.forEach(task => {
    if (!task.completed) {
      priorityCounts[task.priority]++
    }
  })

  return [
    { '指标': '总任务数', '数值': total },
    { '指标': '进行中', '数值': active },
    { '指标': '已完成', '数值': completed },
    { '指标': '逾期', '数值': overdue },
    { '指标': '完成率', '数值': total > 0 ? Math.round((completed / total) * 100) + '%' : '0%' },
    { '指标': '低优先级', '数值': priorityCounts.low },
    { '指标': '中优先级', '数值': priorityCounts.normal },
    { '指标': '高优先级', '数值': priorityCounts.high },
    { '指标': '紧急', '数值': priorityCounts.urgent }
  ]
}

/**
 * 获取优先级名称
 */
function getPriorityName(priority) {
  const names = {
    low: '低',
    normal: '中',
    high: '高',
    urgent: '紧急'
  }
  return names[priority] || '中'
}

/**
 * 格式化日期
 */
function formatDate(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  return date.toLocaleString('zh-CN')
}

/**
 * 从 Excel 导入任务
 * @param {File} file - Excel 文件
 * @returns {Promise<Array>} - 任务数组
 */
export function importTasksFromExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result)
        const workbook = XLSX.read(data, { type: 'array' })
        
        // 读取第一个工作表
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
        const jsonData = XLSX.utils.sheet_to_json(firstSheet)
        
        // 转换数据格式
        const tasks = jsonData.map(row => ({
          id: row['ID'] || Date.now().toString() + Math.random().toString(36).substr(2, 9),
          title: row['标题'] || '未命名任务',
          description: row['描述'] || '',
          completed: row['状态'] === '已完成',
          priority: getPriorityValue(row['优先级']),
          dueDate: row['截止日期'] || null,
          tags: row['标签'] ? row['标签'].split(',').map(t => t.trim()) : [],
          subtasks: [],
          createdAt: new Date().toISOString(),
          completedAt: null
        }))
        
        resolve(tasks)
      } catch (error) {
        reject(error)
      }
    }
    
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsArrayBuffer(file)
  })
}

/**
 * 获取优先级值
 */
function getPriorityValue(name) {
  const values = {
    '低': 'low',
    '中': 'normal',
    '高': 'high',
    '紧急': 'urgent'
  }
  return values[name] || 'normal'
}
