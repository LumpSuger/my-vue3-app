<template>
  <router-view />
</template>

<script>
import * as XLSX from 'xlsx'

export default {
  data() {
    return {
      tableData: []
    }
  },
  async mounted() {
    const cloudbase = this.$cloudbase
    const auth = cloudbase.auth()

    // 匿名登录
    await auth.signInAnonymously()
    const loginState = await auth.getLoginState()
    console.log('匿名登录状态:', loginState.isAnonymous) // 应该为 true

    const db = cloudbase.database()

    // 获取所有患者
    const usersRes = await db.collection('users').where({ role: 'patient' }).get()
    const patients = usersRes.data

    const tableData = []
    for (const patient of patients) {
      const { _openid, name, bedNumber } = patient

      // 获取尿量
      const urineRes = await db.collection('urine_records')
        .where({ patient_openid: _openid })
        .get()
      const urine = urineRes.data.reduce((sum, item) => sum + item.volume, 0)

      // 获取饮水量
      const intakeRes = await db.collection('intake_records')
        .where({ patient_openid: _openid })
        .get()
      const intake = intakeRes.data.reduce((sum, item) => sum + item.intake, 0)

      // 获取最新体重
      const weightRes = await db.collection('weight_records')
        .where({ patient_openid: _openid })
        .orderBy('recordTime', 'desc')
        .limit(1)
        .get()
      const weight = weightRes.data.length > 0 ? weightRes.data[0].weight : null

      tableData.push({
        bedNumber,
        name,
        urine,
        intake,
        weight
      })
    }

    this.tableData = tableData
  },
  methods: {
    exportExcel() {
      const worksheet = XLSX.utils.json_to_sheet(this.tableData)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, '患者统计')
      // 自动生成文件名：报告_年月日_时分秒.xlsx
      const now = new Date()
      const pad = n => n.toString().padStart(2, '0')
      const filename = `患者统计_${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.xlsx`
      XLSX.writeFile(workbook, filename)
    },
    printTable() {
      window.print()
    }
  }
}
</script>

<style scoped>
.medical-container {
  max-width: 900px;
  margin: 40px auto;
  background: #f7fbff;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 123, 255, 0.08);
  padding: 32px 24px;
  font-family: 'Segoe UI', 'PingFang SC', 'Arial', sans-serif;
}
.header {
  display: flex;
  align-items: center;
  margin-bottom: 24px;
}
.logo {
  width: 40px;
  height: 40px;
  margin-right: 16px;
}
.header h2 {
  color: #1976d2;
  font-weight: 600;
  font-size: 1.6rem;
  margin: 0;
}
.actions {
  margin-bottom: 8px;
}
.el-table th {
  background: #e3f2fd !important;
  color: #1976d2;
  font-weight: 600;
}
.el-table {
  background: #fff;
  border-radius: 8px;
}
</style>