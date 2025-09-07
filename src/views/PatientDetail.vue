<template>
  <div class="medical-container">
    <div class="header">
      <el-button type="primary" @click="$router.back()" style="margin-right: 16px;">返回</el-button>
      <h2>{{ patient.name }}（床号：{{ patient.bedNumber }}）详情</h2>
      <el-button @click="exportExcel" type="primary" style="margin-left:16px;">导出 Excel</el-button>
      <el-button @click="printDetail" type="success" style="margin-left:8px;">打印</el-button>
    </div>
    <div class="stats-cards">
      <el-card class="stat-card">
        <div class="stat-title">今日总尿量</div>
        <div class="stat-value">{{ todayTotalUrine }} ml</div>
      </el-card>
      <el-card class="stat-card">
        <div class="stat-title">今日记录次数</div>
        <div class="stat-value">{{ todayCount }}</div>
      </el-card>
      <el-card class="stat-card">
        <div class="stat-title">平均尿量</div>
        <div class="stat-value">{{ avgUrine }} ml</div>
      </el-card>
      <el-card class="stat-card">
        <div class="stat-title">当前时间段尿量</div>
        <div class="stat-value">{{ currentPeriodUrine }} ml</div>
      </el-card>
    </div>
    <div class="chart-container">
      <div ref="urineChart" style="width: 100%; height: 350px;"></div>
    </div>

    <!-- 历史尿量记录 -->
    <el-table
      :data="urineRecordsSorted"
      style="width: 100%; margin-top: 32px;"
      border
      :default-sort="{ prop: 'recordTime', order: 'descending' }"
    >
      <el-table-column prop="recordTime" label="记录时间" align="center">
        <template #default="scope">
          {{ formatDate(scope.row.recordTime) }}
        </template>
      </el-table-column>
      <el-table-column prop="volume" label="尿量（ml）" align="center" />
    </el-table>

    <!-- 历史饮水量记录 -->
    <el-table
      :data="intakeRecordsSorted"
      style="width: 100%; margin-top: 32px;"
      border
      :default-sort="{ prop: 'recordTime', order: 'descending' }"
    >
      <el-table-column prop="recordTime" label="记录时间" align="center">
        <template #default="scope">
          {{ formatDate(scope.row.recordTime) }}
        </template>
      </el-table-column>
      <el-table-column prop="intake" label="饮水量（ml）" align="center" />
    </el-table>

    <!-- 历史体重记录 -->
    <el-table
      :data="weightRecordsSorted"
      style="width: 100%; margin-top: 32px;"
      border
      :default-sort="{ prop: 'recordTime', order: 'descending' }"
    >
      <el-table-column prop="recordTime" label="记录时间" align="center">
        <template #default="scope">
          {{ formatDate(scope.row.recordTime) }}
        </template>
      </el-table-column>
      <el-table-column prop="weight" label="体重（kg）" align="center" />
    </el-table>
  </div>
</template>

<script>
import * as echarts from 'echarts'
import * as XLSX from 'xlsx'

export default {
  props: ['openid'],
  data() {
    return {
      patient: {},
      urineRecords: [],
      intakeRecords: [],
      weightRecords: [],
      todayTotalUrine: 0,
      todayCount: 0,
      avgUrine: 0,
      currentPeriodUrine: 0
    }
  },
  async mounted() {
    const cloudbase = this.$cloudbase
    const db = cloudbase.database()

    // 获取患者信息
    const userRes = await db.collection('users').where({ _openid: this.openid }).get()
    this.patient = userRes.data[0] || {}

    // 获取尿量记录
    const urineRes = await db.collection('urine_records')
      .where({ patient_openid: this.openid })
      .orderBy('recordTime', 'asc')
      .get()
    this.urineRecords = urineRes.data

    // 获取饮水量记录
    const intakeRes = await db.collection('intake_records')
      .where({ patient_openid: this.openid })
      .orderBy('recordTime', 'asc')
      .get()
    this.intakeRecords = intakeRes.data

    // 获取体重记录
    const weightRes = await db.collection('weight_records')
      .where({ patient_openid: this.openid })
      .orderBy('recordTime', 'asc')
      .get()
    this.weightRecords = weightRes.data

    // 今日尿量统计
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)

    const todayRecords = this.urineRecords.filter(item => {
      const recordDate = new Date(item.recordTime)
      return recordDate >= today && recordDate < tomorrow
    })
    this.todayTotalUrine = todayRecords.reduce((sum, item) => sum + item.volume, 0)
    this.todayCount = todayRecords.length
    this.avgUrine = this.todayCount > 0 ? Math.round(this.todayTotalUrine / this.todayCount) : 0

    // 当前4小时尿量
    const now = new Date()
    const fourHoursAgo = new Date(now.getTime() - 4 * 60 * 60 * 1000)
    const currentPeriodRecords = this.urineRecords.filter(item => {
      const recordDate = new Date(item.recordTime)
      return recordDate >= fourHoursAgo && recordDate <= now
    })
    this.currentPeriodUrine = currentPeriodRecords.reduce((sum, item) => sum + item.volume, 0)

    this.$nextTick(() => {
      this.drawChart()
    })
  },
  computed: {
    urineRecordsSorted() {
      return [...this.urineRecords].sort((a, b) => new Date(b.recordTime) - new Date(a.recordTime))
    },
    intakeRecordsSorted() {
      return [...this.intakeRecords].sort((a, b) => new Date(b.recordTime) - new Date(a.recordTime))
    },
    weightRecordsSorted() {
      return [...this.weightRecords].sort((a, b) => new Date(b.recordTime) - new Date(a.recordTime))
    }
  },
  methods: {
    drawChart() {
      const chart = echarts.init(this.$refs.urineChart)
      const times = this.urineRecords.map(item => {
        const d = new Date(item.recordTime)
        return `${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`
      })
      const volumes = this.urineRecords.map(item => item.volume)
      chart.setOption({
        title: { text: '尿量趋势图', left: 'center', textStyle: { color: '#1976d2' } },
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: times, name: '时间', axisLabel: { color: '#1976d2' } },
        yAxis: { type: 'value', name: '尿量（ml）', axisLabel: { color: '#1976d2' } },
        series: [{
          data: volumes,
          type: 'line',
          smooth: true,
          lineStyle: { color: '#1976d2', width: 3 },
          itemStyle: { color: '#1976d2' }
        }]
      })
    },
    exportExcel() {
      // 合并三类记录导出
      const sheet1 = XLSX.utils.json_to_sheet(this.urineRecordsSorted)
      const sheet2 = XLSX.utils.json_to_sheet(this.intakeRecordsSorted)
      const sheet3 = XLSX.utils.json_to_sheet(this.weightRecordsSorted)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, sheet1, '尿量记录')
      XLSX.utils.book_append_sheet(workbook, sheet2, '饮水量记录')
      XLSX.utils.book_append_sheet(workbook, sheet3, '体重记录')
      const now = new Date()
      const pad = n => n.toString().padStart(2, '0')
      const filename = `患者详情_${this.patient.name || '未知'}_${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.xlsx`
      XLSX.writeFile(workbook, filename)
    },
    printDetail() {
      window.print()
    },
    formatDate(date) {
      if (!date) return ''
      const d = new Date(date)
      const y = d.getFullYear()
      const m = (d.getMonth() + 1).toString().padStart(2, '0')
      const day = d.getDate().toString().padStart(2, '0')
      const hh = d.getHours().toString().padStart(2, '0')
      const mm = d.getMinutes().toString().padStart(2, '0')
      const ss = d.getSeconds().toString().padStart(2, '0')
      return `${y}-${m}-${day} ${hh}:${mm}:${ss}`
    }
  }
}
</script>

<style scoped>
.medical-container {
  max-width: 900px;
  margin: 40px auto;
  background: #e3f2fd;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(25, 118, 210, 0.12);
  padding: 32px 24px;
  font-family: 'Segoe UI', 'PingFang SC', 'Arial', sans-serif;
}
.header {
  display: flex;
  align-items: center;
  margin-bottom: 24px;
}
.header h2 {
  color: #1976d2;
  font-weight: 600;
  font-size: 1.3rem;
  margin: 0;
}
.stats-cards {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
}
.stat-card {
  flex: 1;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 1px 6px rgba(25, 118, 210, 0.08);
  text-align: center;
  padding: 18px 0;
}
.stat-title {
  color: #1976d2;
  font-size: 1rem;
  font-weight: 500;
  margin-bottom: 8px;
}
.stat-value {
  color: #1565c0;
  font-size: 1.5rem;
  font-weight: bold;
}
.chart-container {
  background: #fff;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 1px 6px rgba(25, 118, 210, 0.08);
}
.el-table {
  margin-top: 32px;
  font-size: 16px;
}
.el-table th {
  background: #bbdefb !important;
  color: #1976d2;
  font-weight: bold;
}
</style>