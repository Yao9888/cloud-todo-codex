<script setup>
import { ref, onMounted } from 'vue'
import { useThemeStore } from '../stores/theme'

const themeStore = useThemeStore()
const showCustomPanel = ref(false)
const showSaveDialog = ref(false)
const newPresetName = ref('')

// 主题配置（预设主题）
const themes = [
  { id: 'sakura', name: '樱花粉', icon: '🌸' },
  { id: 'mint', name: '薄荷绿', icon: '🌿' },
  { id: 'sky', name: '天空蓝', icon: '☁️' },
  { id: 'lavender', name: '暮光紫', icon: '🌙' }
]

// 完整的颜色选项 - 所有可自定义的颜色
const colorOptions = [
  // 主色系
  { key: 'primary', label: '主色调', icon: '🎨', hint: '按钮、高亮等主色' },
  { key: 'primaryLight', label: '主色（浅）', icon: '🌸', hint: '浅色背景、hover 效果' },
  { key: 'primaryDark', label: '主色（深）', icon: '🌹', hint: '深色按钮、激活状态' },
  
  // 背景色
  { key: 'bg', label: '页面背景', icon: '🖼️', hint: '整个页面的背景色' },
  { key: 'surface', label: '卡片背景', icon: '📦', hint: '任务卡片、面板背景' },
  
  // 文字颜色
  { key: 'text', label: '主要文字', icon: '✏️', hint: '标题、正文颜色' },
  { key: 'textLight', label: '次要文字', icon: '📝', hint: '描述、提示文字' },
  
  // 边框和阴影
  { key: 'border', label: '边框颜色', icon: '⬜', hint: '卡片、输入框边框' }
]

// 用户自定义的预设配色（从 localStorage 加载）
const userPresets = ref([])

// 加载用户预设
function loadUserPresets() {
  const saved = localStorage.getItem('ticking-user-presets')
  if (saved) {
    try {
      userPresets.value = JSON.parse(saved)
    } catch (e) {
      console.error('Failed to load user presets:', e)
      userPresets.value = []
    }
  }
}

// 保存用户预设
function saveUserPresets() {
  localStorage.setItem('ticking-user-presets', JSON.stringify(userPresets.value))
}

// 打开保存对话框
function openSaveDialog() {
  newPresetName.value = ''
  showSaveDialog.value = true
}

// 保存当前配色为预设
function saveCurrentPreset() {
  if (!newPresetName.value.trim()) {
    alert('请输入配色名称')
    return
  }
  
  const preset = {
    id: Date.now().toString(),
    name: newPresetName.value.trim(),
    colors: { ...themeStore.customColors }
  }
  
  userPresets.value.push(preset)
  saveUserPresets()
  showSaveDialog.value = false
}

// 应用用户预设
function applyUserPreset(preset) {
  themeStore.setCustomColors(preset.colors)
}

// 删除用户预设
function deleteUserPreset(presetId, presetName) {
  if (confirm(`确定要删除"${presetName}"这个配色方案吗？`)) {
    const index = userPresets.value.findIndex(p => p.id === presetId)
    if (index !== -1) {
      userPresets.value.splice(index, 1)
      saveUserPresets()
      console.log('已删除配色:', presetName)
    }
  }
}

function toggleDarkMode() {
  themeStore.toggleDarkMode()
}

function changeTheme(themeId) {
  themeStore.setTheme(themeId)
  showCustomPanel.value = false
}

function openCustomPanel() {
  themeStore.setTheme('custom')
  showCustomPanel.value = true
  loadUserPresets()
}

// 应用系统预设配色
function applySystemPreset(preset) {
  themeStore.setCustomColors(preset.colors)
}

// 系统预设配色（仅供参考使用）
const systemPresets = [
  { name: '樱花粉', colors: { primary: '#ffb7c5', primaryLight: '#ffd6e0', primaryDark: '#ff8fa3', bg: '#fff9fb', surface: '#ffffff', text: '#4a4a4a', textLight: '#7a7a7a', border: '#ffe0e8' } },
  { name: '薄荷绿', colors: { primary: '#b8e6d5', primaryLight: '#d4f0e5', primaryDark: '#8fd4bc', bg: '#f7fdf9', surface: '#ffffff', text: '#3d5a4a', textLight: '#6b8a7a', border: '#c4ebd9' } },
  { name: '天空蓝', colors: { primary: '#b8d4f0', primaryLight: '#d4e5f7', primaryDark: '#8fc4e8', bg: '#f7f9fd', surface: '#ffffff', text: '#3d4a5a', textLight: '#6b7a8a', border: '#c4d9eb' } },
  { name: '暮光紫', colors: { primary: '#d4b8f0', primaryLight: '#e5d4f7', primaryDark: '#c48fe8', bg: '#faf7fd', surface: '#ffffff', text: '#4a3d5a', textLight: '#7a6b8a', border: '#e5c4eb' } },
  { name: '柠檬黄', colors: { primary: '#f0e6b8', primaryLight: '#f7f5d4', primaryDark: '#e8d48f', bg: '#fdfdf7', surface: '#ffffff', text: '#5a553d', textLight: '#8a826b', border: '#f0ebd9' } },
  { name: '珊瑚橙', colors: { primary: '#ffb8a8', primaryLight: '#ffd6d0', primaryDark: '#ff8f7a', bg: '#fff9f8', surface: '#ffffff', text: '#5a423d', textLight: '#8a6b62', border: '#ffe0d8' } },
  { name: '薄荷青', colors: { primary: '#a8e6cf', primaryLight: '#d4f5e8', primaryDark: '#7ad4b8', bg: '#f0fdf7', surface: '#ffffff', text: '#3d5a4a', textLight: '#6b8a72', border: '#c4f0d9' } },
  { name: '薰衣草', colors: { primary: '#c4b5fd', primaryLight: '#e0d8f7', primaryDark: '#a08bf0', bg: '#f8f5fd', surface: '#ffffff', text: '#4a3d5a', textLight: '#7a6b8a', border: '#e0d4f0' } }
]
</script>

<template>
  <div class="theme-switcher">
    <!-- 深色模式切换 -->
    <button 
      class="hand-drawn-btn icon-btn dark-mode-toggle"
      @click="toggleDarkMode"
      :title="themeStore.isDark ? '切换到浅色模式' : '切换到深色模式'"
    >
      {{ themeStore.isDark ? '🌙' : '☀️' }}
    </button>

    <!-- 主题选择器 -->
    <div class="theme-selector">
      <button 
        v-for="theme in themes" 
        :key="theme.id"
        class="hand-drawn-btn icon-btn theme-btn"
        :class="{ active: themeStore.currentTheme === theme.id && !showCustomPanel }"
        @click="changeTheme(theme.id)"
        :title="theme.name"
      >
        {{ theme.icon }}
      </button>
      
      <!-- 自定义主题按钮 -->
      <button 
        class="hand-drawn-btn icon-btn theme-btn"
        :class="{ active: showCustomPanel }"
        @click="openCustomPanel"
        title="自定义主题颜色"
      >
        🎨
      </button>
    </div>
  </div>

  <!-- 自定义颜色面板 - 使用 Teleport 传送到 body，实现居中弹窗 -->
  <Teleport to="body">
    <div v-if="showCustomPanel" class="custom-overlay" @click.self="showCustomPanel = false">
      <div class="custom-panel hand-drawn-card">
        <div class="custom-header">
          <h3 class="handwritten-title">🎨 自定义主题颜色</h3>
          <button class="hand-drawn-btn icon-btn" @click="showCustomPanel = false">✕</button>
        </div>
        
        <!-- 用户预设配色区域 -->
        <div class="preset-section">
          <div class="preset-header">
            <h4 class="preset-title">💾 我的配色</h4>
            <button 
              class="hand-drawn-btn save-preset-btn"
              @click="openSaveDialog"
              title="保存当前配色为新预设"
            >
              ➕ 保存配色
            </button>
          </div>
          
          <div v-if="userPresets.length > 0" class="preset-grid">
            <div 
              v-for="preset in userPresets" 
              :key="preset.id"
              class="preset-item"
            >
              <button 
                class="hand-drawn-btn preset-btn"
                @click="applyUserPreset(preset)"
                :title="preset.name"
              >
                {{ preset.name }}
              </button>
              <button 
                class="delete-preset-btn"
                @click.stop="deleteUserPreset(preset.id, preset.name)"
                title="删除此配色"
              >
                🗑️
              </button>
            </div>
          </div>
          <div v-else class="no-presets-hint">
            💡 还没有保存的配色，调整好颜色后点击"保存配色"来创建你的专属配色方案
          </div>
        </div>
        
        <!-- 系统预设配色（参考用） -->
        <div class="system-preset-section">
          <h4 class="preset-title">📦 系统预设（参考）</h4>
          <div class="system-preset-grid">
            <button 
              v-for="preset in systemPresets" 
              :key="preset.name"
              class="hand-drawn-btn preset-btn small"
              @click="applySystemPreset(preset)"
              :title="preset.name"
            >
              {{ preset.name }}
            </button>
          </div>
        </div>
        
        <!-- 分隔线 -->
        <div class="divider"></div>
        
        <!-- 自定义颜色选择器 -->
        <div class="color-grid">
          <div 
            v-for="option in colorOptions" 
            :key="option.key"
            class="color-item"
          >
            <label>
              <span class="color-label">{{ option.icon }} {{ option.label }}</span>
              <span class="hint">{{ option.hint }}</span>
            </label>
            <input 
              type="color"
              :value="themeStore.customColors[option.key]"
              @input="themeStore.setCustomColor(option.key, $event.target.value)"
              class="color-picker"
            />
          </div>
        </div>
        
        <!-- 操作按钮 -->
        <div class="custom-actions">
          <button 
            class="hand-drawn-btn secondary"
            @click="themeStore.resetCustomColors"
          >
            🔄 重置默认颜色
          </button>
        </div>
        
        <!-- 提示信息 -->
        <div class="custom-hint">
          💡 提示：调整好颜色后记得点击"保存配色"，方便下次快速使用
        </div>
      </div>
    </div>
  </Teleport>

  <!-- 保存配色对话框 -->
  <Teleport to="body">
    <div v-if="showSaveDialog" class="save-dialog-overlay" @click.self="showSaveDialog = false">
      <div class="save-dialog hand-drawn-card">
        <h3 class="handwritten-title">💾 保存配色方案</h3>
        <p class="save-hint">给当前的配色方案起个名字吧：</p>
        <input 
          v-model="newPresetName"
          type="text"
          class="save-input hand-drawn-input"
          placeholder="例如：我的樱花粉、清爽夏日..."
          @keyup.enter="saveCurrentPreset"
          autofocus
        />
        <div class="save-actions">
          <button 
            class="hand-drawn-btn"
            @click="saveCurrentPreset"
          >
            ✅ 保存
          </button>
          <button 
            class="hand-drawn-btn secondary"
            @click="showSaveDialog = false"
          >
            ❌ 取消
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.theme-switcher {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  position: relative;
}

.theme-selector {
  display: flex;
  gap: 0.25rem;
}

.theme-btn {
  font-size: 1.25rem;
  transition: all 0.2s;
}

.theme-btn:hover {
  transform: scale(1.1);
}

.theme-btn.active {
  background: var(--theme-primary-dark);
  border-color: var(--theme-text);
  box-shadow: 2px 2px 0 var(--theme-shadow);
}

.dark-mode-toggle {
  font-size: 1.25rem;
}

/* 自定义面板遮罩层 */
.custom-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  animation: fadeIn 0.2s ease-out;
  padding: 1rem;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* 自定义面板 */
.custom-panel {
  width: 100%;
  max-width: 600px;
  max-height: 85vh;
  overflow-y: auto;
  padding: 1.5rem;
  animation: panelSlideIn 0.3s ease-out;
  position: relative;
}

@keyframes panelSlideIn {
  from {
    opacity: 0;
    transform: translateY(-30px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.custom-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 2px solid var(--theme-border);
}

.custom-header h3 {
  font-size: 1.125rem;
  color: var(--theme-text);
}

/* 用户预设区域 */
.preset-section {
  margin-bottom: 1.25rem;
  background: var(--theme-bg);
  padding: 1rem;
  border-radius: 12px;
  border: 2px solid var(--theme-border);
}

.preset-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}

.preset-title {
  font-size: 0.9rem;
  color: var(--theme-text);
  margin: 0;
  font-weight: 600;
}

.save-preset-btn {
  font-size: 0.8rem;
  padding: 0.4rem 0.75rem;
  background: var(--theme-primary);
  color: white;
  border: 2px solid var(--theme-border);
}

.save-preset-btn:hover {
  background: var(--theme-primary-dark);
  transform: scale(1.05);
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 0.75rem;
}

.preset-item {
  display: flex;
  gap: 0.25rem;
  align-items: center;
}

.preset-btn {
  flex: 1;
  font-size: 0.8rem;
  padding: 0.6rem 0.4rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: all 0.2s;
}

.preset-btn:hover {
  transform: scale(1.05);
  background: var(--theme-primary-dark);
}

.preset-btn.small {
  font-size: 0.75rem;
  padding: 0.5rem 0.3rem;
}

.delete-preset-btn {
  font-size: 1rem;
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0.25rem;
  opacity: 0.6;
  transition: all 0.2s;
  border-radius: 4px;
}

.delete-preset-btn:hover {
  opacity: 1;
  background: rgba(255, 100, 100, 0.2);
  transform: scale(1.1);
}

.no-presets-hint {
  font-size: 0.8rem;
  color: var(--theme-text-light);
  padding: 1rem;
  text-align: center;
  background: var(--theme-surface);
  border-radius: 8px;
  border: 2px dashed var(--theme-border);
}

/* 系统预设区域 */
.system-preset-section {
  margin-bottom: 1rem;
  padding: 0.75rem;
  background: var(--theme-surface);
  border-radius: 8px;
  border: 1px dashed var(--theme-border);
}

.system-preset-section .preset-title {
  margin-bottom: 0.5rem;
}

.system-preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
  gap: 0.5rem;
}

.divider {
  height: 2px;
  background: var(--theme-border);
  margin: 1.25rem 0;
  border-radius: 2px;
}

.color-label {
  display: block;
  margin-bottom: 0.25rem;
}

.hint {
  display: block;
  font-size: 0.7rem;
  color: var(--theme-text-light);
  font-weight: normal;
}

.color-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.color-item {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.color-item label {
  font-size: 0.8rem;
  color: var(--theme-text);
  font-weight: 600;
}

.color-picker {
  width: 100%;
  height: 45px;
  border: 2px solid var(--theme-border);
  border-radius: 8px;
  cursor: pointer;
  background: var(--theme-surface);
  padding: 2px;
  transition: all 0.2s;
}

.color-picker:hover {
  border-color: var(--theme-primary);
  transform: scale(1.02);
}

.color-picker::-webkit-color-swatch-wrapper {
  padding: 0;
  border-radius: 6px;
}

.color-picker::-webkit-color-swatch {
  border: none;
  border-radius: 6px;
}

.color-picker::-moz-color-swatch {
  border: none;
  border-radius: 6px;
}

.custom-actions {
  margin-bottom: 1rem;
}

.custom-actions button {
  width: 100%;
}

.custom-hint {
  font-size: 0.8rem;
  color: var(--theme-text-light);
  padding: 0.75rem;
  background: var(--theme-bg);
  border-radius: 8px;
  border-left: 4px solid var(--theme-primary);
}

/* 保存对话框 */
.save-dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  animation: fadeIn 0.2s ease-out;
}

.save-dialog {
  width: 90%;
  max-width: 400px;
  padding: 1.5rem;
  animation: dialogSlideIn 0.3s ease-out;
}

@keyframes dialogSlideIn {
  from {
    opacity: 0;
    transform: translateY(-20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.save-dialog h3 {
  font-size: 1.125rem;
  color: var(--theme-text);
  margin-bottom: 0.5rem;
}

.save-hint {
  font-size: 0.875rem;
  color: var(--theme-text-light);
  margin-bottom: 1rem;
}

.save-input {
  width: 100%;
  padding: 0.75rem;
  font-size: 1rem;
  border: 2px solid var(--theme-border);
  border-radius: 8px;
  margin-bottom: 1rem;
  background: var(--theme-surface);
  color: var(--theme-text);
}

.save-input:focus {
  outline: none;
  border-color: var(--theme-primary);
  box-shadow: 0 0 0 3px rgba(255, 183, 197, 0.2);
}

.save-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
}

.save-actions button {
  flex: 1;
  max-width: 120px;
}

/* 响应式 */
@media (max-width: 640px) {
  .theme-selector {
    display: none;
  }
  
  .theme-switcher {
    gap: 0.5rem;
  }
  
  .custom-panel {
    max-width: 100%;
    max-height: 90vh;
    padding: 1.25rem;
  }
  
  .color-grid {
    grid-template-columns: 1fr;
  }
  
  .preset-grid {
    grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  }
  
  .system-preset-grid {
    grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
  }
}
</style>
