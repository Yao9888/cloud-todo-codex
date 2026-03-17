import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useThemeStore = defineStore('theme', () => {
  // 主题列表
  const themes = ['sakura', 'mint', 'sky', 'lavender', 'custom']
  
  // 当前主题和深色模式状态
  const currentTheme = ref('sakura')
  const isDark = ref(false)
  
  // 自定义主题颜色
  const customColors = ref({
    primary: '#ffb7c5',
    primaryLight: '#ffd6e0',
    primaryDark: '#ff8fa3',
    bg: '#fff9fb',
    surface: '#ffffff',
    text: '#4a4a4a',
    textLight: '#7a7a7a',
    border: '#ffe0e8'
  })
  
  // 计算属性 - 完整的主题类名
  const themeClass = computed(() => {
    const classes = []
    if (isDark.value) classes.push('dark')
    if (currentTheme.value !== 'sakura') {
      if (currentTheme.value === 'custom') {
        classes.push('theme-custom')
      } else {
        classes.push(`theme-${currentTheme.value}`)
      }
    }
    return classes.join(' ')
  })
  
  // 切换深色模式
  function toggleDarkMode() {
    isDark.value = !isDark.value
    applyTheme()
  }
  
  // 设置主题
  function setTheme(theme) {
    if (themes.includes(theme)) {
      currentTheme.value = theme
      applyTheme()
    }
  }
  
  // 设置自定义颜色
  function setCustomColor(key, color) {
    if (customColors.value[key]) {
      customColors.value[key] = color
      if (currentTheme.value === 'custom') {
        applyCustomTheme()
      }
    }
  }
  
  // 批量设置自定义颜色
  function setCustomColors(colors) {
    customColors.value = { ...customColors.value, ...colors }
    if (currentTheme.value === 'custom') {
      applyCustomTheme()
    }
    localStorage.setItem('ticking-custom-colors', JSON.stringify(customColors.value))
  }
  
  // 应用自定义主题
  function applyCustomTheme() {
    const root = document.documentElement.style
    root.setProperty('--theme-primary', customColors.value.primary)
    root.setProperty('--theme-primary-light', customColors.value.primaryLight)
    root.setProperty('--theme-primary-dark', customColors.value.primaryDark)
    root.setProperty('--theme-bg', customColors.value.bg)
    root.setProperty('--theme-surface', customColors.value.surface)
    root.setProperty('--theme-text', customColors.value.text)
    root.setProperty('--theme-text-light', customColors.value.textLight)
    root.setProperty('--theme-border', customColors.value.border)
  }
  
  // 应用主题到 HTML
  function applyTheme() {
    const html = document.documentElement
    
    if (currentTheme.value === 'custom') {
      html.className = 'dark theme-custom'
      if (isDark.value) {
        applyCustomThemeDark()
      } else {
        applyCustomTheme()
      }
    } else {
      // 清除自定义样式
      document.documentElement.style.removeProperty('--theme-primary')
      document.documentElement.style.removeProperty('--theme-primary-light')
      document.documentElement.style.removeProperty('--theme-primary-dark')
      document.documentElement.style.removeProperty('--theme-bg')
      document.documentElement.style.removeProperty('--theme-surface')
      document.documentElement.style.removeProperty('--theme-text')
      document.documentElement.style.removeProperty('--theme-text-light')
      document.documentElement.style.removeProperty('--theme-border')
      
      html.className = themeClass.value
    }
    
    // 保存到 localStorage
    localStorage.setItem('ticking-theme', currentTheme.value)
    localStorage.setItem('ticking-dark', isDark.value.toString())
    if (currentTheme.value === 'custom') {
      localStorage.setItem('ticking-custom-colors', JSON.stringify(customColors.value))
    }
  }
  
  // 应用自定义深色主题
  function applyCustomThemeDark() {
    const root = document.documentElement.style
    // 深色模式下调整自定义颜色
    root.setProperty('--theme-primary', adjustColorBrightness(customColors.value.primary, -20))
    root.setProperty('--theme-primary-light', adjustColorBrightness(customColors.value.primary, 10))
    root.setProperty('--theme-primary-dark', adjustColorBrightness(customColors.value.primary, -30))
    root.setProperty('--theme-bg', '#1a1a2e')
    root.setProperty('--theme-surface', '#252542')
    root.setProperty('--theme-text', '#e8e8e8')
    root.setProperty('--theme-text-light', '#b0b0b0')
    root.setProperty('--theme-border', '#3a3a5a')
  }
  
  // 调整颜色亮度
  function adjustColorBrightness(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16)
    const amt = Math.round(2.55 * percent)
    const R = (num >> 16) + amt
    const G = (num >> 8 & 0x00FF) + amt
    const B = (num & 0x0000FF) + amt
    return '#' + (0x1000000 + 
      (R < 255 ? (R < 1 ? 0 : R) : 255) * 0x10000 + 
      (G < 255 ? (G < 1 ? 0 : G) : 255) * 0x100 + 
      (B < 255 ? (B < 1 ? 0 : B) : 255)
    ).toString(16).slice(1)
  }
  
  // 重置自定义颜色
  function resetCustomColors() {
    customColors.value = {
      primary: '#ffb7c5',
      primaryLight: '#ffd6e0',
      primaryDark: '#ff8fa3',
      bg: '#fff9fb',
      surface: '#ffffff',
      text: '#4a4a4a',
      textLight: '#7a7a7a',
      border: '#ffe0e8'
    }
    if (currentTheme.value === 'custom') {
      applyCustomTheme()
    }
    localStorage.removeItem('ticking-custom-colors')
  }
  
  // 从 localStorage 加载主题
  function loadTheme() {
    const savedTheme = localStorage.getItem('ticking-theme')
    const savedDark = localStorage.getItem('ticking-dark')
    const savedCustom = localStorage.getItem('ticking-custom-colors')
    
    if (savedTheme && themes.includes(savedTheme)) {
      currentTheme.value = savedTheme
    }
    if (savedDark !== null) {
      isDark.value = savedDark === 'true'
    }
    if (savedCustom) {
      try {
        customColors.value = JSON.parse(savedCustom)
      } catch (e) {
        console.error('Failed to load custom colors:', e)
      }
    }
    
    applyTheme()
  }
  
  // 初始化
  loadTheme()
  
  return {
    currentTheme,
    isDark,
    themeClass,
    themes,
    customColors,
    toggleDarkMode,
    setTheme,
    setCustomColor,
    setCustomColors,
    resetCustomColors,
    loadTheme
  }
})
