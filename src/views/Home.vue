<template>
  <div class="medical-container">
    <div class="header header-center">
      <img src="/hospital-logo.png" alt="医院LOGO" class="logo" />
      <span class="main-title">24小时尿量实时监测窗口</span>
    </div>
    <div class="actions-card">
      <div class="actions actions-center">
        <el-select
          v-model="selectedPreset"
          placeholder="请选择日期"
          style="width:200px"
          @change="onPresetChange"
        >
          <el-option
            v-for="item in dateOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
            :class="{ 'today-option': item.value === todayStr }"
          />
        </el-select>
        <el-input
          v-model="searchText"
          placeholder="姓名或床号搜索"
          clearable
          size="small"
          style="width:220px; margin-left:16px;"
          @input="filterTable"
        />
        <el-button class="export-btn" @click="exportExcel" type="primary" size="small" style="margin-left:12px;">导出 Excel</el-button>
        <el-button @click="printTable" type="success" size="small" style="margin-left:8px;">打印</el-button>
      </div>
    </div>
    <el-table
      :data="tableData"
      :empty-text="tableEmptyText"
      style="width: 100%; margin-top: 16px;"
      border
      :default-sort="{ prop: 'bedNumber', order: 'ascending' }"
      :cell-style="tableCellStyle"
      height="600px"
    >
      <el-table-column prop="bedNumber" label="床号" align="center" sortable
        header-class-name="col-bed"
        class-name="col-bed"
      />
      <el-table-column prop="name" label="姓名" align="center" sortable
        header-class-name="col-bed"
        class-name="col-bed"
      />
      <el-table-column prop="latestUrine" label="最新尿量" align="center"
        header-class-name="col-urine"
        class-name="col-urine"
      />
      <el-table-column prop="latestIntake" label="最新饮水量" align="center"
        header-class-name="col-intake"
        class-name="col-intake"
      />
      <el-table-column prop="latestWeight" label="最新体重" align="center"
        header-class-name="col-weight"
        class-name="col-weight"
      />
      <el-table-column prop="nightUrine" align="center" header-class-name="col-night" class-name="col-night">
        <template #header>
          <div style="line-height:1.2;">
            <span style="font-weight:bold;font-size:16px;">夜班尿量</span><br />
            <span style="font-weight:normal;font-size:13px;color:#888;">(昨6:00-今5:00)</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="morningUrine" align="center" header-class-name="col-morning" class-name="col-morning">
        <template #header>
          <div style="line-height:1.2;">
            <span style="font-weight:bold;font-size:16px;">白班尿量</span><br />
            <span style="font-weight:normal;font-size:13px;color:#888;">(今6:00-今15:00)</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="eveningUrine" align="center" header-class-name="col-evening" class-name="col-evening">
        <template #header>
          <div style="line-height:1.2;">
            <span style="font-weight:bold;font-size:16px;">晚班尿量</span><br />
            <span style="font-weight:normal;font-size:13px;color:#888;">(今16:00-今21:00)</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" width="110">
        <template #default="scope">
          <el-button size="small" type="warning" @click="goDetail(scope.row)">查看详情</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script>
import * as XLSX from 'xlsx'
export default {
  data() {
    const today = new Date()
    const dateOptions = []
    for (let i = 0; i < 16; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const y = d.getFullYear()
      const m = (d.getMonth() + 1).toString().padStart(2, '0')
      const day = d.getDate().toString().padStart(2, '0')
      const label = `${y}-${m}-${day}`
      dateOptions.push({
        label,
        value: label
      })
    }
    const y = today.getFullYear()
    const m = (today.getMonth() + 1).toString().padStart(2, '0')
    const d = today.getDate().toString().padStart(2, '0')
    const todayStr = `${y}-${m}-${d}`
    return {
      selectedPreset: dateOptions[0].value,
      dateOptions,
      todayStr,
      patients: [],
      allUrineMap: {},
      allIntakeMap: {},
      allWeightMap: {},
      tableData: [],
      searchText: '',
      tableEmptyText: '今日无数据',
      autoRefreshTimer: null
    }
  },
  async mounted() {
    await this.preloadPatientsAndRecords()
    this.onPresetChange(this.selectedPreset)
    // 自动刷新，每5分钟刷新一次（300000毫秒）
    this.autoRefreshTimer = setInterval(() => {
      this.preloadPatientsAndRecords()
      this.onPresetChange(this.selectedPreset)
    }, 300000)
  },
  beforeUnmount() {
    // 清理定时器
    if (this.autoRefreshTimer) {
      clearInterval(this.autoRefreshTimer)
      this.autoRefreshTimer = null
    }
  },
  methods: {
    async preloadPatientsAndRecords() {
      try {
        const cloudbase = this.$cloudbase
        const auth = cloudbase.auth()
        await auth.signInAnonymously()
        const db = cloudbase.database()
        const usersRes = await db.collection('users').where({ role: 'patient' }).get()
        this.patients = usersRes.data || []
        for (const p of this.patients) {
          const openid = p._openid
          this.allUrineMap[openid] = await this.getAllRecords(db, 'urine_records', openid)
          this.allIntakeMap[openid] = await this.getAllRecords(db, 'intake_records', openid)
          this.allWeightMap[openid] = await this.getAllRecords(db, 'weight_records', openid)
        }
      } catch (e) {
        this.patients = []
        this.allUrineMap = {}
        this.allIntakeMap = {}
        this.allWeightMap = {}
        this.tableData = []
        this.tableEmptyText = '数据加载失败，请检查网络或稍后重试'
        console.error('数据加载失败:', e)
      }
    },
    onPresetChange(val) {
      const s = new Date(val + ' 00:00:00')
      const e = new Date(val + ' 23:59:59')
      this.buildSummaryTable(s, e)
      this.tableEmptyText = `${val}无数据`
    },
    buildSummaryTable(start, end) {
      const rows = []
      const yesterday = new Date(start)
      yesterday.setDate(yesterday.getDate() - 1)
      // 夜班：昨6:00:00 ~ 今5:59:59
      const nightStart = new Date(yesterday); nightStart.setHours(6,0,0,0)
      const nightEnd = new Date(start); nightEnd.setHours(5,59,59,999)
      // 白班：今6:00:00 ~ 今15:59:59
      const morningStart = new Date(start); morningStart.setHours(6,0,0,0)
      const morningEnd = new Date(start); morningEnd.setHours(15,59,59,999)
      // 晚班：今16:00:00 ~ 今20:59:59
      const eveningStart = new Date(start); eveningStart.setHours(16,0,0,0)
      const eveningEnd = new Date(start); eveningEnd.setHours(20,59,59,999)

      for (const p of this.patients) {
        const openid = p._openid
        const bed = p.bedNumber
        const name = p.name

        // 最新尿量
        const urineList = this.allUrineMap[openid] || []
        const latestUrineRec = urineList.length ? urineList.reduce((a, b) => new Date(a.recordTime) > new Date(b.recordTime) ? a : b) : null
        const latestUrine = latestUrineRec ? latestUrineRec.volume : ''

        // 最新饮水
        const intakeList = this.allIntakeMap[openid] || []
        const latestIntakeRec = intakeList.length ? intakeList.reduce((a, b) => new Date(a.recordTime) > new Date(b.recordTime) ? a : b) : null
        const latestIntake = latestIntakeRec ? latestIntakeRec.intake : ''

        // 最新体重
        const weightList = this.allWeightMap[openid] || []
        const latestWeightRec = weightList.length ? weightList.reduce((a, b) => new Date(a.recordTime) > new Date(b.recordTime) ? a : b) : null
        const latestWeight = latestWeightRec ? latestWeightRec.weight : ''

        // 夜班尿量
        const nightUrine = urineList
          .filter(r => {
            const t = new Date(r.recordTime).getTime()
            return t >= nightStart.getTime() && t <= nightEnd.getTime()
          })
          .reduce((sum, r) => sum + (Number(r.volume) || 0), 0)

        // 白班尿量
        const morningUrine = urineList
          .filter(r => {
            const t = new Date(r.recordTime).getTime()
            return t >= morningStart.getTime() && t <= morningEnd.getTime()
          })
          .reduce((sum, r) => sum + (Number(r.volume) || 0), 0)

        // 晚班尿量
        const eveningUrine = urineList
          .filter(r => {
            const t = new Date(r.recordTime).getTime()
            return t >= eveningStart.getTime() && t <= eveningEnd.getTime()
          })
          .reduce((sum, r) => sum + (Number(r.volume) || 0), 0)

        rows.push({
          bedNumber: bed,
          name,
          latestUrine,
          latestIntake,
          latestWeight,
          nightUrine,
          morningUrine,
          eveningUrine,
          _openid: openid
        })
      }
      this.tableData = this.applySearch(rows)
    },
    applySearch(rows) {
      const text = this.searchText.trim()
      if (!text) return rows
      return rows.filter(item =>
        (item.name && item.name.includes(text)) ||
        (item.bedNumber && item.bedNumber.toString().includes(text))
      )
    },
    filterTable() {
      this.onPresetChange(this.selectedPreset)
    },
    exportExcel() {
      if (!this.tableData.length) return
      const exportFields = [
        { key: 'bedNumber', label: '床号' },
        { key: 'name', label: '姓名' },
        { key: 'latestUrine', label: '最新尿量' },
        { key: 'latestIntake', label: '最新饮水量' },
        { key: 'latestWeight', label: '最新体重' },
        { key: 'nightUrine', label: '夜班尿量(昨6:00-今5:59)' },
        { key: 'morningUrine', label: '白班尿量(今6:00-15:59)' },
        { key: 'eveningUrine', label: '晚班尿量(今16:00-20:59)' }
      ]
      const exportData = this.tableData.map(row => {
        const obj = {}
        exportFields.forEach(f => { obj[f.label] = row[f.key] })
        return obj
      })
      const header = exportFields.map(f => f.label)
      const worksheet = XLSX.utils.json_to_sheet(exportData, { header })
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, '患者汇总')
      const now = new Date()
      const pad = n => n.toString().padStart(2, '0')
      const filename = `患者汇总_${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.xlsx`
      XLSX.writeFile(workbook, filename)
    },
    printTable() {
      window.print()
    },
    goDetail(row) {
      this.$router.push({ name: 'PatientDetail', params: { openid: row._openid } })
    },
    async getAllRecords(db, collection, openid) {
      try {
        const PAGE_SIZE = 100
        let allData = []
        let hasMore = true
        let skip = 0
        while (hasMore) {
          const res = await db.collection(collection)
            .where({ patient_openid: openid })
            .skip(skip)
            .limit(PAGE_SIZE)
            .get()
          allData = allData.concat(res.data || [])
          if (!res.data || res.data.length < PAGE_SIZE) {
            hasMore = false
          } else {
            skip += PAGE_SIZE
          }
        }
        allData.sort((a,b) => new Date(a.recordTime) - new Date(b.recordTime))
        return allData
      } catch (e) {
        console.error(`加载${collection}失败:`, e)
        return []
      }
    },
    tableCellStyle({ column }) {
      if (column.property === 'bedNumber' || column.property === 'name') {
        return { background: '#e3f2fd' }
      }
      if (column.property === 'latestUrine') {
        return { background: '#fffde7' }
      }
      if (column.property === 'latestIntake') {
        return { background: '#e8f5e9' }
      }
      if (column.property === 'latestWeight') {
        return { background: '#f3e5f5' }
      }
      if (column.property === 'nightUrine') {
        return { background: '#e1f5fe' }
      }
      if (column.property === 'morningUrine') {
        return { background: '#fff3e0' }
      }
      if (column.property === 'eveningUrine') {
        return { background: '#fce4ec' }
      }
      return {}
    }
  }
}
</script>

<style scoped>
:root {
  --main-theme-color: #1976d2;
}
.medical-container {
  max-width: 1200px;
  margin: 24px auto;
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  font-family: 'Segoe UI','PingFang SC', Arial, sans-serif;
}
.header {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 18px;
}
.header-center {
  justify-content: center;
  text-align: center;
}
.logo {
  width: 130px;
  height: 130px;
  object-fit: contain;
}
.main-title {
  font-size: 2rem;
  font-weight: bold;
  color: var(--main-theme-color);
  letter-spacing: 2px;
  margin-left: 18px;
}
.actions-card {
  background: #f5f7fa;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
  padding: 18px 20px 10px 20px;
  margin-bottom: 18px;
  margin-top: 8px;
}
.actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
  text-align: center;
}
.actions-center {
  justify-content: center;
  text-align: center;
}

/* 表头分组颜色 */
.col-bed { background: #bbdefb !important; }
.col-urine { background: #fff9c4 !important; }
.col-intake { background: #c8e6c9 !important; }
.col-weight { background: #e1bee7 !important; }
.col-night { background: #b3e5fc !important; }
.col-morning { background: #ffe0b2 !important; }
.col-evening { background: #f8bbd0 !important; }

/* 优化表格字体和行高 */
.el-table {
  font-size: 18px;
  line-height: 2.2;
}
.el-table th {
  font-size: 17px;
  font-weight: bold;
  line-height: 2.2;
}
.el-table .cell {
  padding: 10px 0;
}

/* 高亮今天的下拉项 */
.today-option {
  background: var(--main-theme-color) !important;
  color: #fff !important;
  font-weight: bold;
}

/* 主题色按钮 */
.el-button--primary {
  background: var(--main-theme-color) !important;
  border-color: var(--main-theme-color) !important;
  color: #fff !important;
}
.el-button--primary:hover,
.el-button--primary:focus {
  background: #1565c0 !important; /* 主色加深一点 */
  border-color: #1565c0 !important;
  color: #fff !important;
}
.el-select .el-input__inner:focus {
  border-color: var(--main-theme-color) !important;
}

/* 打印样式 */
@media print {
  body, html {
    background: #fff !important;
  }
  .medical-container {
    box-shadow: none !important;
    padding: 0 !important;
    margin: 0 !important;
    background: #fff !important;
  }
  .header,
  .actions-card {
    display: none !important;
  }
  .el-table {
    font-size: 16px !important;
    color: #000 !important;
  }
  .el-table th, .el-table td {
    background: #fff !important;
    color: #000 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .el-table__body-wrapper {
    overflow: visible !important;
  }
  .el-table {
    width: 100vw !important;
    margin: 0 !important;
  }
}

/* 响应式样式 */
@media (max-width: 900px) {
  .medical-container {
    max-width: 100vw;
    padding: 8px;
  }
  .header {
    flex-direction: column;
    gap: 8px;
  }
  .logo {
    width: 80px;
    height: 80px;
  }
  .main-title {
    font-size: 1.2rem;
    margin-left: 0;
  }
  .actions-card {
    padding: 8px 4px 6px 4px;
    margin-bottom: 8px;
  }
  .el-table {
    font-size: 14px;
  }
  .el-table th {
    font-size: 13px;
  }
}

@media (max-width: 600px) {
  .logo {
    width: 48px;
    height: 48px;
  }
  .main-title {
    font-size: 1rem;
  }
  .el-table .cell {
    padding: 4px 0;
  }
}

.export-btn {
  background: #43a047 !important;  /* 绿色 */
  border-color: #43a047 !important;
  color: #fff !important;
}
.export-btn:hover,
.export-btn:focus {
  background: #388e3c !important;
  border-color: #388e3c !important;
}
</style><!-- filepath: d:\wechat3\web\my-vue3-app\src\views\Home.vue -->
