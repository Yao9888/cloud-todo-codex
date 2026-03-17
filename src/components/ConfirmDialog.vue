<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  title: {
    type: String,
    default: '确认'
  },
  message: {
    type: String,
    required: true
  },
  confirmText: {
    type: String,
    default: '确认'
  },
  cancelText: {
    type: String,
    default: '取消'
  },
  type: {
    type: String,
    default: 'warning', // warning, info, success
    validator: (value) => ['warning', 'info', 'success'].includes(value)
  }
})

const emit = defineEmits(['confirm', 'cancel', 'close'])

const isVisible = ref(false)

onMounted(() => {
  isVisible.value = true
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})

function handleKeydown(e) {
  if (e.key === 'Escape') {
    close()
  } else if (e.key === 'Enter') {
    confirm()
  }
}

function confirm() {
  emit('confirm')
  isVisible.value = false
}

function cancel() {
  emit('cancel')
  isVisible.value = false
}

function close() {
  emit('close')
  isVisible.value = false
}

const typeIcons = {
  warning: '⚠️',
  info: 'ℹ️',
  success: '✅'
}

const typeColors = {
  warning: '#f97316',
  info: '#3b82f6',
  success: '#10b981'
}
</script>

<template>
  <Teleport to="body">
    <div 
      class="dialog-overlay"
      :class="{ visible: isVisible }"
      @click.self="close"
    >
      <div 
        class="dialog-content hand-drawn-card"
        :class="{ visible: isVisible }"
      >
        <div class="dialog-header">
          <div 
            class="dialog-icon"
            :style="{ backgroundColor: typeColors[type] }"
          >
            {{ typeIcons[type] }}
          </div>
          <h3 class="handwritten-title">{{ title }}</h3>
          <button 
            class="hand-drawn-btn icon-btn close-btn"
            @click="close"
          >
            ✕
          </button>
        </div>
        
        <div class="dialog-body">
          <p>{{ message }}</p>
        </div>
        
        <div class="dialog-footer">
          <button 
            class="hand-drawn-btn"
            @click="cancel"
          >
            {{ cancelText }}
          </button>
          <button 
            class="hand-drawn-btn primary"
            :style="{ backgroundColor: typeColors[type] }"
            @click="confirm"
          >
            {{ confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  backdrop-filter: blur(4px);
  opacity: 0;
  transition: opacity 0.2s ease-out;
}

.dialog-overlay.visible {
  opacity: 1;
}

.dialog-content {
  width: 90%;
  max-width: 420px;
  padding: 1.5rem;
  transform: scale(0.9) translateY(-20px);
  transition: transform 0.2s ease-out;
}

.dialog-content.visible {
  transform: scale(1) translateY(0);
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 2px solid var(--theme-border);
}

.dialog-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  flex-shrink: 0;
}

.dialog-header h3 {
  flex: 1;
  font-size: 1.125rem;
  color: var(--theme-text);
  margin: 0;
}

.close-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  font-size: 1.25rem;
}

.dialog-body {
  margin-bottom: 1.5rem;
}

.dialog-body p {
  font-size: 1rem;
  line-height: 1.6;
  color: var(--theme-text);
  margin: 0;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

/* 响应式 */
@media (max-width: 480px) {
  .dialog-content {
    padding: 1.25rem;
  }
  
  .dialog-footer {
    flex-direction: column;
  }
  
  .dialog-footer button {
    width: 100%;
  }
}
</style>
