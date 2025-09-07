import { createApp } from 'vue'
import App from './App.vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import cloudbase from '@cloudbase/js-sdk'
import router from './router'

const cloudApp = cloudbase.init({
  env: 'cloud1-9gxwt4vz66a21927'
})

const app = createApp(App)
app.use(ElementPlus)
app.use(router)
app.config.globalProperties.$cloudbase = cloudApp

// 屏蔽 ResizeObserver loop 错误和警告
const ignoreResizeObserverErr = (err) => {
  if (err.message && err.message.includes('ResizeObserver')) {
    return true
  }
  return false
}
window.addEventListener('error', function(e) {
  if (ignoreResizeObserverErr(e)) {
    e.stopImmediatePropagation()
    e.preventDefault()
  }
})
window.addEventListener('unhandledrejection', function(e) {
  if (e.reason && e.reason.message && e.reason.message.includes('ResizeObserver')) {
    e.stopImmediatePropagation()
    e.preventDefault()
  }
})

app.mount('#app')

