import { createApp } from 'vue'
import App from './App.vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import 'element-plus/dist/index.css'

const app = createApp(App)
app.use(ElementPlus, { locale: zhCn })
app.mount('#app')

// 彻底隐藏 ResizeObserver loop 报错和警告（只影响开发环境，不影响功能）
const originWarn = console.warn
console.warn = function (...args) {
  if (
    args[0] &&
    typeof args[0] === 'string' &&
    args[0].includes('ResizeObserver')
  ) {
    return
  }
  originWarn.apply(console, args)
}

// 彻底屏蔽 ResizeObserver loop 报错和警告
const ignoreResizeObserverErr = (err: any) => {
  if (err && err.message && err.message.includes('ResizeObserver')) {
    return true;
  }
  return false;
};
window.addEventListener('error', e => {
  if (e.message && e.message.includes('ResizeObserver loop')) {
    e.stopImmediatePropagation()
  }
})
window.addEventListener('unhandledrejection', function (e: any) {
  if (e && e.reason && e.reason.message && e.reason.message.includes('ResizeObserver')) {
    e.stopImmediatePropagation();
    e.preventDefault();
  }
});

// declare module 'element-plus/dist/locale/zh-cn.mjs' {
//   const zhCn: any;
//   export default zhCn;
// }