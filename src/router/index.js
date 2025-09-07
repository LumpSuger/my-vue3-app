import { createRouter, createWebHistory } from 'vue-router'
import Home from '../views/Home.vue'
import PatientDetail from '../views/PatientDetail.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home
  },
  {
    path: '/patient/:openid', // 用 :openid 作为参数
    name: 'PatientDetail',
    component: PatientDetail,
    props: true // 让 openid 作为 props 传递给 PatientDetail.vue
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router