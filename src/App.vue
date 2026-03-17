<script setup>
import { useThemeStore } from './stores/theme'
import ThemeSwitcher from './components/ThemeSwitcher.vue'
import TaskManager from './components/TaskManager.vue'

const themeStore = useThemeStore()
</script>

<template>
  <div id="app" :class="themeStore.themeClass">
    <!-- 顶部导航栏 -->
    <header class="app-header hand-drawn-card">
      <div class="header-content">
        <h1 class="handwritten-title">
          <span class="logo">☁️</span> 云朵 Todo
        </h1>
        
        <div class="header-actions">
          <ThemeSwitcher />
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="app-main">
      <TaskManager />
    </main>

    <!-- 页脚 -->
    <footer class="app-footer">
      <p>Vibe coding by Yao</p>
    </footer>
  </div>
</template>

<style scoped>
#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  max-width: 1400px;
  width: 100%;
  margin: 0 auto;
}

.app-header {
  margin: 1rem;
  padding: 1rem 1.5rem;
  width: calc(100% - 2rem);
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-content h1 {
  font-size: 1.75rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--theme-text);
}

.logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: var(--theme-primary);
  border: 2px solid var(--theme-text);
  border-radius: 8px;
  font-weight: bold;
  font-size: 1.25rem;
}

.app-main {
  flex: 1;
  padding: 0 1rem 2rem;
  width: 100%;
}

.app-footer {
  text-align: center;
  padding: 1.5rem;
  color: var(--theme-text-light);
  font-size: 0.875rem;
}

/* 响应式 */
@media (max-width: 768px) {
  .header-content h1 {
    font-size: 1.25rem;
  }
  
  .logo {
    width: 28px;
    height: 28px;
    font-size: 1rem;
  }
}
</style>
