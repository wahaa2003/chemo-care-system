<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type {
  SymptomKey,
  SymptomDetailEntry
} from '~/composables/useSymptoms'
definePageMeta({
  middleware: 'auth',
})
import type { CareRecordStatus } from '~/composables/useCareRecords'
const { profile, logout } = useAuth()

const {
  patients,
  reports,
  isLoading,
  errorMessage,
  loadDashboard,
  updateReportStatus,
} = useNurseDashboard()

// ==============================
// 護理師照護處置紀錄
// ==============================

const {
  records: careRecords,
  loading: careRecordsLoading,
  error: careRecordsError,
  loadCareRecords,
  createCareRecord,
  updateCareRecord,
} = useCareRecords()

// 照護紀錄表單
const careAssessment = ref('')
const careIntervention = ref('')
const careFollowUpPlan = ref('')

// 照護紀錄處理狀態
const careStatus = ref<CareRecordStatus>('pending')

// 正在編輯的紀錄 ID
const editingCareRecordId = ref<string | null>(null)

// 儲存狀態
const isSavingCareRecord = ref(false)

// 操作訊息
const careRecordMessage = ref('')
const careRecordErrorMessage = ref('')

// 清空表單
function resetCareRecordForm() {
  careAssessment.value = ''
  careIntervention.value = ''
  careFollowUpPlan.value = ''
  careStatus.value = 'pending'
  editingCareRecordId.value = null
  careRecordMessage.value = ''
  careRecordErrorMessage.value = ''
}

// 將 Firestore 時間轉換成 Date
function formatCareRecordDate(value: any): string {
  if (!value) return '時間尚未取得'

  const date = value instanceof Date
    ? value
    : typeof value.toDate === 'function'
      ? value.toDate()
      : null

  if (!date) return '時間尚未取得'

  return formatDate(date)
}

// 取得照護紀錄狀態中文
function careStatusText(status: CareRecordStatus) {
  const map: Record<CareRecordStatus, string> = {
    pending: '待處理',
    in_progress: '處理中',
    completed: '已完成',
  }

  return map[status] || '未知'
}

// 開始編輯照護紀錄
function editCareRecord(record: {
  id: string
  assessment: string
  intervention: string
  followUpPlan: string
  status: CareRecordStatus
}) {
  editingCareRecordId.value = record.id
  careAssessment.value = record.assessment
  careIntervention.value = record.intervention
  careFollowUpPlan.value = record.followUpPlan
  careStatus.value = record.status

  careRecordMessage.value = ''
  careRecordErrorMessage.value = ''
}

// 儲存照護紀錄
async function saveCareRecord() {
  const item = selectedItem.value

  if (!item) {
    careRecordErrorMessage.value = '找不到目前選取的病人回報。'
    return
  }

  if (
    !careAssessment.value.trim() &&
    !careIntervention.value.trim() &&
    !careFollowUpPlan.value.trim()
  ) {
    careRecordErrorMessage.value = '請至少填寫一項照護內容。'
    return
  }

  isSavingCareRecord.value = true
  careRecordErrorMessage.value = ''
  careRecordMessage.value = ''

  try {
    if (editingCareRecordId.value) {
      // 更新既有紀錄
      await updateCareRecord(
        editingCareRecordId.value,
        {
          assessment: careAssessment.value,
          intervention: careIntervention.value,
          followUpPlan: careFollowUpPlan.value,
          status: careStatus.value,
        }
      )

      careRecordMessage.value = '照護紀錄已更新。'
    } else {
      // 新增紀錄
      await createCareRecord({
        patientId: item.patientId,
        reportId: item.id,
        assessment: careAssessment.value,
        intervention: careIntervention.value,
        followUpPlan: careFollowUpPlan.value,
      })

      careRecordMessage.value = '照護紀錄已新增。'
    }

    // 重新載入目前病人的照護紀錄
    await loadCareRecords(item.patientId)

    // 清空表單
    careAssessment.value = ''
    careIntervention.value = ''
    careFollowUpPlan.value = ''
    careStatus.value = 'pending'
    editingCareRecordId.value = null

  } catch (error) {
    console.error('儲存照護紀錄失敗：', error)

    careRecordErrorMessage.value =
      error instanceof Error
        ? error.message
        : '儲存失敗，請稍後再試。'
  } finally {
    isSavingCareRecord.value = false
  }
}

// 取消編輯
function cancelCareRecordEdit() {
  resetCareRecordForm()
}

// 目前選取的回報
const selectedReport = ref<string | null>(null)

// 篩選類型
const filterRisk = ref('all')
const filterStatus = ref('all')

// 取得選取的回報
const selectedItem = computed(() => {
  return reports.value.find(
    item => item.id === selectedReport.value
  ) || null
})

// 目前症狀回報所對應的照護紀錄
const selectedCareRecords = computed(() => {
  const item = selectedItem.value

  if (!item) return []

  return careRecords.value
    .filter(record => record.reportId === item.id)
    .sort((a, b) => {
      const timeA = a.createdAt?.toDate
        ? a.createdAt.toDate().getTime()
        : a.createdAt instanceof Date
          ? a.createdAt.getTime()
          : 0

      const timeB = b.createdAt?.toDate
        ? b.createdAt.toDate().getTime()
        : b.createdAt instanceof Date
          ? b.createdAt.getTime()
          : 0

      return timeB - timeA
    })
})

// ==============================
// 症狀結構化詳細紀錄
// ==============================

// 症狀分類的中文名稱
const symptomCategoryLabels: Record<string, string> = {
  location: '發生位置',
  feeling: '症狀感受',
  timing: '發生時間',
  impact: '生活影響',
  rest: '休息情況',
  eating: '飲食情況',
  vomiting: '嘔吐情況',
}

// 將一筆結構化紀錄轉換成容易閱讀的文字
function formatSymptomEntry(
  entry: SymptomDetailEntry
): string[] {
  const result: string[] = []

  for (const [category, values] of Object.entries(
    entry.selections || {}
  )) {
    if (!Array.isArray(values) || values.length === 0) {
      continue
    }

    result.push(
      `${symptomCategoryLabels[category] || category}：${values.join('、')}`
    )
  }

  if (entry.otherDescription?.trim()) {
    result.push(
      `其他補充：${entry.otherDescription.trim()}`
    )
  }

  return result
}

// 整理四種症狀的顯示內容
const symptomDetailSections = computed(() => {
  const item = selectedItem.value

  if (!item) {
    return []
  }

  return [
    {
      key: 'pain' as SymptomKey,
      label: '疼痛',
      entries: item.symptomDetails.pain,
    },
    {
      key: 'fatigue' as SymptomKey,
      label: '疲倦',
      entries: item.symptomDetails.fatigue,
    },
    {
      key: 'nausea' as SymptomKey,
      label: '噁心',
      entries: item.symptomDetails.nausea,
    },
    {
      key: 'numbness' as SymptomKey,
      label: '周邊神經麻木',
      entries: item.symptomDetails.numbness,
    },
  ]
})

// 今日回報數
const todayReports = computed(() => {
  const now = new Date()

  return reports.value.filter(item => {
    if (!item.createdAt) return false

    return (
      item.createdAt.getFullYear() === now.getFullYear() &&
      item.createdAt.getMonth() === now.getMonth() &&
      item.createdAt.getDate() === now.getDate()
    )
  })
})

// 紅色警示數
const redCount = computed(() => {
  return reports.value.filter(
    item => item.riskLevel === 'red'
  ).length
})

// 黃色注意數
const yellowCount = computed(() => {
  return reports.value.filter(
    item => item.riskLevel === 'yellow'
  ).length
})

// 未處理數
const unreadCount = computed(() => {
  return reports.value.filter(
    item => item.status === 'unread'
  ).length
})
// ==============================
// 近 7 天症狀趨勢
// ==============================

// 選取要查看趨勢的病人
const trendPatientId = ref('')

// 症狀項目設定
const symptomSeries = [
  {
    key: 'pain',
    label: '疼痛',
    color: '#e47770',
  },
  {
    key: 'fatigue',
    label: '疲倦',
    color: '#d8a64c',
  },
  {
    key: 'nausea',
    label: '噁心',
    color: '#719bc4',
  },
  {
    key: 'numbness',
    label: '手腳麻木',
    color: '#8c80bd',
  },
] as const

// 目前要查看的病人
// 尚未選擇時，預設使用第一位指派病人
const activeTrendPatientId = computed(() => {
  return (
    trendPatientId.value ||
    patients.value[0]?.uid ||
    ''
  )
})

// 將日期轉換成 YYYY-MM-DD
function getDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// 建立最近 7 天的日期
const trendDays = computed(() => {
  const today = new Date()

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - (6 - index)
    )

    return {
      key: getDateKey(date),
      label: `${date.getMonth() + 1}/${date.getDate()}`,
    }
  })
})

// 目前選取病人的 7 天回報
const trendReports = computed(() => {
  return reports.value.filter(item => {
    return (
      item.patientId === activeTrendPatientId.value &&
      item.createdAt !== null &&
      trendDays.value.some(
        day => day.key === getDateKey(item.createdAt!)
      )
    )
  })
})

// 判斷是否有趨勢資料
const hasTrendData = computed(() => {
  return trendReports.value.length > 0
})

// 計算每天的症狀平均分數，並轉換成圖表座標
const trendChartSeries = computed(() => {
  return symptomSeries.map(series => {
    const values = trendDays.value.map((day, index) => {
      const dailyReports = trendReports.value.filter(item => {
        return (
          item.createdAt !== null &&
          getDateKey(item.createdAt) === day.key
        )
      })

      if (dailyReports.length === 0) {
        return {
          date: day.label,
          value: null as number | null,
          x: 50 + index * 70,
          y: 164,
        }
      }

      const total = dailyReports.reduce((sum, item) => {
        return sum + item[series.key]
      }, 0)

      const average = Number(
        (total / dailyReports.length).toFixed(1)
      )

      return {
        date: day.label,
        value: average,
        x: 50 + index * 70,
        y: 164 - (average - 1) * 32,
      }
    })

    const validPoints = values.filter(
      point => point.value !== null
    )

    return {
      ...series,
      values,
      points: validPoints
        .map(point => `${point.x},${point.y}`)
        .join(' '),
    }
  })
})

// 取得目前選取病人的姓名
const trendPatientName = computed(() => {
  return (
    patients.value.find(
      item => item.uid === activeTrendPatientId.value
    )?.displayName || '尚未選擇病人'
  )
})

// ==============================
// 近 7 天病人整體照護摘要
// ==============================

// 最近 7 天總回報數
const weeklyReportCount = computed(() => {
  return trendReports.value.length
})

// 最近一次回報
const latestWeeklyReport = computed(() => {
  if (trendReports.value.length === 0) {
    return null
  }

  return [...trendReports.value].sort((a, b) => {
    const timeA = a.createdAt?.getTime() || 0
    const timeB = b.createdAt?.getTime() || 0

    return timeB - timeA
  })[0] ?? null
})

// 最近 7 天平均症狀分數
const weeklySymptomAverages = computed(() => {
  return symptomSeries.map(series => {
    const validReports = trendReports.value

    if (validReports.length === 0) {
      return {
        ...series,
        average: 0,
      }
    }

    const total = validReports.reduce((sum, item) => {
      return sum + item[series.key]
    }, 0)

    return {
      ...series,
      average: Number(
        (total / validReports.length).toFixed(1)
      ),
    }
  })
})

// 平均分數最高的症狀
const highestAverageSymptom = computed(() => {
  if (trendReports.value.length === 0) {
    return null
  }

  return [...weeklySymptomAverages.value].sort(
    (a, b) => b.average - a.average
  )[0] ?? null
})

// 最近 7 天最高風險
const weeklyHighestRisk = computed(() => {
  if (trendReports.value.some(item => item.riskLevel === 'red')) {
    return 'red'
  }

  if (trendReports.value.some(item => item.riskLevel === 'yellow')) {
    return 'yellow'
  }

  if (trendReports.value.length > 0) {
    return 'green'
  }

  return 'none'
})

// 最近 7 天體溫警示次數
const weeklyFeverCount = computed(() => {
  return trendReports.value.filter(
    item => item.temperature >= 38
  ).length
})

// 最近 7 天出血回報次數
const weeklyBleedingCount = computed(() => {
  return trendReports.value.filter(
    item => item.bleeding
  ).length
})

// 最近 7 天尚未處理的回報
const weeklyUnreadCount = computed(() => {
  return trendReports.value.filter(
    item => item.status === 'unread'
  ).length
})

// 最近 7 天症狀變化
// 比較前 3 天與後 3 天平均值
const weeklyTrendComparison = computed(() => {
  const firstDays = trendDays.value.slice(0, 3)
  const lastDays = trendDays.value.slice(4, 7)

  return symptomSeries.map(series => {
    function getAverageForDays(days: typeof trendDays.value) {
      const dayReports = trendReports.value.filter(item => {
        return (
          item.createdAt !== null &&
          days.some(
            day => day.key === getDateKey(item.createdAt!)
          )
        )
      })

      if (dayReports.length === 0) {
        return null
      }

      const total = dayReports.reduce((sum, item) => {
        return sum + item[series.key]
      }, 0)

      return total / dayReports.length
    }

    const earlyAverage = getAverageForDays(firstDays)
    const recentAverage = getAverageForDays(lastDays)

    let trend = '資料不足'
    let difference = 0

    if (
      earlyAverage !== null &&
      recentAverage !== null
    ) {
      difference = Number(
        (recentAverage - earlyAverage).toFixed(1)
      )

      if (difference >= 0.5) {
        trend = '上升'
      } else if (difference <= -0.5) {
        trend = '下降'
      } else {
        trend = '持平'
      }
    }

    return {
      ...series,
      earlyAverage,
      recentAverage,
      difference,
      trend,
    }
  })
})

// 自動產生文字照護摘要
const weeklyClinicalSummary = computed(() => {
  const count = weeklyReportCount.value

  if (count === 0) {
    return '該病人最近 7 天尚無症狀回報紀錄，無法產生趨勢摘要。建議確認病人是否能正常使用系統並完成每日健康回報。'
  }

  const sentences: string[] = []

  sentences.push(
    `病人 ${trendPatientName.value} 最近 7 天共提交 ${count} 筆症狀回報。`
  )

  // 整體風險
  if (weeklyHighestRisk.value === 'red') {
    sentences.push(
      '期間曾出現高風險回報，應優先查閱相關紀錄並確認後續處置情形。'
    )
  } else if (weeklyHighestRisk.value === 'yellow') {
    sentences.push(
      '期間曾出現需注意的症狀回報，建議持續追蹤症狀變化。'
    )
  } else {
    sentences.push(
      '期間回報皆屬系統一般風險分級，仍應依實際臨床情況評估。'
    )
  }

  // 平均症狀
  if (highestAverageSymptom.value) {
    sentences.push(
      `平均分數最高的症狀為${highestAverageSymptom.value.label}，平均 ${highestAverageSymptom.value.average} 分。`
    )
  }

  // 症狀變化
  const worseningSymptoms = weeklyTrendComparison.value.filter(
    item => item.trend === '上升'
  )

  const improvingSymptoms = weeklyTrendComparison.value.filter(
    item => item.trend === '下降'
  )

  if (worseningSymptoms.length > 0) {
    sentences.push(
      `近期分數上升的症狀包括：${worseningSymptoms.map(item => item.label).join('、')}，建議優先確認。`
    )
  }

  if (improvingSymptoms.length > 0) {
    sentences.push(
      `近期分數下降的症狀包括：${improvingSymptoms.map(item => item.label).join('、')}。`
    )
  }

  // 體溫
  if (weeklyFeverCount.value > 0) {
    sentences.push(
      `期間曾有 ${weeklyFeverCount.value} 筆體溫達 38°C 或以上的紀錄，請確認相關處置。`
    )
  }

  // 出血
  if (weeklyBleedingCount.value > 0) {
    sentences.push(
      `期間曾有 ${weeklyBleedingCount.value} 筆出血回報，應確認病人狀況及照護處置。`
    )
  }

  // 未處理
  if (weeklyUnreadCount.value > 0) {
    sentences.push(
      `目前仍有 ${weeklyUnreadCount.value} 筆回報尚未處理。`
    )
  } else {
    sentences.push(
      '目前近 7 天回報皆已標記處理狀態。'
    )
  }

  return sentences.join('')
})

// 篩選後的回報
// 篩選後的回報：高風險優先、未處理優先、最新回報優先
const filteredReports = computed(() => {
  const riskPriority: Record<string, number> = {
    red: 1,
    yellow: 2,
    green: 3,
  }

  const statusPriority: Record<string, number> = {
    unread: 1,
    read: 2,
    replied: 3,
  }

  return reports.value
    .filter(item => {
      const riskMatch =
        filterRisk.value === 'all' ||
        item.riskLevel === filterRisk.value

      const statusMatch =
        filterStatus.value === 'all' ||
        item.status === filterStatus.value

      return riskMatch && statusMatch
    })
    .sort((a, b) => {
      // 第一順位：風險等級
      const riskDifference =
        (riskPriority[a.riskLevel] ?? 99) -
        (riskPriority[b.riskLevel] ?? 99)

      if (riskDifference !== 0) {
        return riskDifference
      }

      // 第二順位：處理狀態
      const statusDifference =
        (statusPriority[a.status] ?? 99) -
        (statusPriority[b.status] ?? 99)

      if (statusDifference !== 0) {
        return statusDifference
      }

      // 第三順位：最新回報優先
      const aTime = a.createdAt instanceof Date
        ? a.createdAt.getTime()
        : 0

      const bTime = b.createdAt instanceof Date
        ? b.createdAt.getTime()
        : 0

      return bTime - aTime
    })
})
// 自動整理護理師需要優先注意的資訊
const clinicalSummary = computed(() => {
  const item = selectedItem.value

  if (!item) return ''

  const findings: string[] = []

  if (item.temperature >= 38) {
    findings.push(`體溫 ${item.temperature}°C，已達系統設定的警示門檻`)
  }

  if (item.bleeding) {
    findings.push('病人回報有出血情形')
  }

  if (item.pain >= 4) {
    findings.push(`疼痛程度偏高（${item.pain}/5）`)
  }

  if (item.fatigue >= 4) {
    findings.push(`疲倦程度偏高（${item.fatigue}/5）`)
  }

  if (item.nausea >= 4) {
    findings.push(`噁心程度偏高（${item.nausea}/5）`)
  }

  if (item.numbness >= 4) {
    findings.push(`手腳麻木程度偏高（${item.numbness}/5）`)
  }

  if (findings.length === 0) {
    return '目前沒有符合此系統警示條件的症狀項目，仍請護理師依病人整體狀況進行評估。'
  }

  return findings.join('；') + '。請護理師優先確認病人狀況。'
})
// 取得風險中文
function riskText(risk: string) {
  const map: Record<string, string> = {
    red: '高風險',
    yellow: '需注意',
    green: '一般',
  }

  return map[risk] || '未知'
}

// 取得處理狀態中文
function statusText(status: string) {
  const map: Record<string, string> = {
    unread: '未處理',
    read: '已讀',
    replied: '已回覆',
  }

  return map[status] || '未知'
}

// 格式化時間
function formatDate(date: Date | null) {
  if (!date) return '時間未知'

  return date.toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

// 點擊回報
async function openReport(id: string) {
  selectedReport.value = id

  // 切換回報時，先清空表單
  resetCareRecordForm()

  const item = reports.value.find(report => report.id === id)

  if (!item) return

  try {
    // 載入該病人的護理師照護紀錄
    await loadCareRecords(item.patientId)
  } catch (error) {
    console.error('載入照護紀錄失敗：', error)

    careRecordErrorMessage.value =
      error instanceof Error
        ? error.message
        : '無法載入照護紀錄。'
  }
}

// 關閉詳細資料
function closeReport() {
  selectedReport.value = null
}

// 更新狀態
async function changeStatus(
  reportId: string,
  status: 'read' | 'replied'
) {
  try {
    await updateReportStatus(reportId, status)
  } catch (error) {
    console.error('狀態更新失敗：', error)

    alert(
      error instanceof Error
        ? error.message
        : '更新失敗，請稍後再試。'
    )
  }
}

// 重新整理
async function refresh() {
  selectedReport.value = null
  await loadDashboard()
}

// 登出
async function handleLogout() {
  await logout()
  await navigateTo('/login')
}

onMounted(async () => {
  await loadDashboard()

  // 載入完成後，預設選取第一位病人
  if (!trendPatientId.value) {
    const firstPatient = patients.value[0]

    if (firstPatient) {
      trendPatientId.value = firstPatient.uid
    }
  }
})
</script>

<template>
  <main class="dashboard">

    <!-- 頂部 -->
    <header class="topbar">
      <div class="brand">
        <div class="brand-icon">✚</div>

        <div>
          <h1>化療居家照護系統</h1>
          <p>CHEMO CARE DASHBOARD</p>
        </div>
      </div>

      <div class="user-area">
        <div class="user-info">
          <strong>{{ profile?.displayName || '護理師' }}</strong>
          <span>護理師</span>
        </div>
        <NuxtLink to="/nurse/messages" class="message-link">
          病人訊息
        </NuxtLink>
        <button class="logout-button" @click="handleLogout">
          登出
        </button>
      </div>
    </header>

    <!-- 主要內容 -->
    <div class="dashboard-content">

      <section class="welcome">
        <div>
          <p class="eyebrow">CARE OVERVIEW</p>
          <h2>照護管理 Dashboard</h2>
          <p>
            查看病人居家症狀回報，優先處理需要關注的個案。
          </p>
        </div>

        <button class="refresh-button" :disabled="isLoading" @click="refresh">
          {{ isLoading ? '載入中...' : '↻ 重新整理' }}
        </button>
      </section>

      <!-- 數據卡片 -->
      <section class="stats-grid">

        <div class="stat-card">
          <div class="stat-label">指派病人</div>
          <div class="stat-value">
            {{ patients.length }}
          </div>
          <div class="stat-description">
            目前負責的病人
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-label">今日回報</div>
          <div class="stat-value">
            {{ todayReports.length }}
          </div>
          <div class="stat-description">
            今日提交的症狀紀錄
          </div>
        </div>

        <div class="stat-card red-stat">
          <div class="stat-label">高風險警示</div>
          <div class="stat-value">
            {{ redCount }}
          </div>
          <div class="stat-description">
            需優先確認
          </div>
        </div>

        <div class="stat-card yellow-stat">
          <div class="stat-label">需注意個案</div>
          <div class="stat-value">
            {{ yellowCount }}
          </div>
          <div class="stat-description">
            症狀程度較高
          </div>
        </div>

      </section>
      <!-- 近 7 天症狀趨勢 -->
      <section class="trend-section">

        <div class="trend-header">
          <div>
            <p class="eyebrow">SYMPTOM TREND</p>
            <h2>近 7 天症狀趨勢</h2>
            <p>
              查看病人近期症狀變化，協助掌握居家照護狀況。
            </p>
          </div>

          <select v-model="trendPatientId" class="trend-select" :disabled="patients.length === 0">
            <option value="">選擇病人</option>

            <option v-for="patient in patients" :key="patient.uid" :value="patient.uid">
              {{ patient.displayName }}
            </option>
          </select>
        </div>

        <div v-if="patients.length === 0 && !isLoading" class="trend-empty">
          目前沒有指派給您的病人。
        </div>

        <div v-else-if="!hasTrendData && !isLoading" class="trend-empty">
          <div class="trend-empty-icon">♡</div>
          <strong>{{ trendPatientName }}</strong>
          <p>最近 7 天尚無症狀回報資料。</p>
        </div>

        <div v-else-if="hasTrendData" class="trend-chart-container">

          <div class="trend-legend">
            <div v-for="series in trendChartSeries" :key="series.key" class="legend-item">
              <span class="legend-dot" :style="{ background: series.color }"></span>

              <span>{{ series.label }}</span>
            </div>
          </div>

          <div class="trend-chart">

            <svg viewBox="0 0 520 210" class="trend-svg" role="img" :aria-label="`${trendPatientName}近七天症狀趨勢圖`">

              <!-- 水平參考線 -->
              <g v-for="score in [5, 4, 3, 2, 1]" :key="score">

                <line x1="40" :y1="164 - (score - 1) * 32" x2="490" :y2="164 - (score - 1) * 32" stroke="#e9edf3"
                  stroke-width="1" stroke-dasharray="4 4" />

                <text x="25" :y="168 - (score - 1) * 32" text-anchor="middle" font-size="11" fill="#91a0b2">
                  {{ score }}
                </text>

              </g>

              <!-- 症狀折線 -->
              <g v-for="series in trendChartSeries" :key="series.key">

                <polyline v-if="series.values.filter(point => point.value !== null).length >= 2" :points="series.points"
                  fill="none" :stroke="series.color" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

                <!-- 每日資料點 -->
                <circle v-for="point in series.values.filter(point => point.value !== null)"
                  :key="`${series.key}-${point.date}`" :cx="point.x" :cy="point.y" r="4" :fill="series.color"
                  stroke="white" stroke-width="2">
                  <title>
                    {{ series.label }}：{{ point.value }} 分（{{ point.date }}）
                  </title>
                </circle>

              </g>

              <!-- 日期 -->
              <g v-for="(day, index) in trendDays" :key="day.key">

                <text :x="50 + index * 70" y="190" text-anchor="middle" font-size="11" fill="#8291a4">
                  {{ day.label }}
                </text>

              </g>

            </svg>

          </div>

          <div class="trend-description">
            <span>目前查看：{{ trendPatientName }}</span>
            <span>分數範圍：1～5 分</span>
          </div>

          <p class="trend-note">
            ※ 同一天有多筆回報時，圖表顯示當日平均分數。
            此圖為症狀紀錄的視覺化呈現，不能取代醫療專業評估。
          </p>

        </div>

      </section>

      <!-- 近 7 天整體照護摘要 -->
      <section class="weekly-summary-section">

        <div class="weekly-summary-header">

          <div>
            <p class="eyebrow">WEEKLY CARE SUMMARY</p>
            <h2>病人整體照護摘要</h2>
            <p>
              依據最近 7 天症狀回報自動整理
            </p>
          </div>

          <div class="weekly-risk-badge" :class="'weekly-risk-' + weeklyHighestRisk">
            <span class="risk-indicator"></span>

            {{
              weeklyHighestRisk === 'red'
                ? '期間曾有高風險'
                : weeklyHighestRisk === 'yellow'
                  ? '期間曾需注意'
                  : weeklyHighestRisk === 'green'
                    ? '一般風險'
                    : '無回報資料'
            }}
          </div>

        </div>

        <!-- 摘要統計 -->
        <div class="weekly-summary-stats">

          <div class="weekly-summary-stat">
            <span>回報次數</span>
            <strong>{{ weeklyReportCount }}</strong>
            <small>最近 7 天</small>
          </div>

          <div class="weekly-summary-stat">
            <span>最高平均症狀</span>

            <strong>
              {{ highestAverageSymptom?.label || '--' }}
            </strong>

            <small>
              {{
                highestAverageSymptom
                  ? `${highestAverageSymptom.average} / 5 分`
                  : '尚無資料'
              }}
            </small>
          </div>

          <div class="weekly-summary-stat">
            <span>體溫警示</span>
            <strong :class="{ 'danger-text': weeklyFeverCount > 0 }">
              {{ weeklyFeverCount }}
            </strong>
            <small>達 38°C 或以上</small>
          </div>

          <div class="weekly-summary-stat">
            <span>出血回報</span>
            <strong :class="{ 'danger-text': weeklyBleedingCount > 0 }">
              {{ weeklyBleedingCount }}
            </strong>
            <small>最近 7 天</small>
          </div>

        </div>

        <!-- 症狀平均 -->
        <div class="weekly-average-section">

          <h3>各症狀平均分數</h3>

          <div class="weekly-average-list">

            <div v-for="symptom in weeklySymptomAverages" :key="symptom.key" class="weekly-average-item">

              <div class="weekly-average-label">
                <span>{{ symptom.label }}</span>

                <strong>
                  {{ weeklyReportCount > 0 ? symptom.average : '--' }}
                  <small>/ 5</small>
                </strong>
              </div>

              <div class="weekly-average-track">
                <div class="weekly-average-fill" :style="{
                  width: `${symptom.average * 20}%`,
                  background: symptom.color
                }"></div>
              </div>

            </div>

          </div>

        </div>

        <!-- 症狀變化 -->
        <div class="weekly-trend-section">

          <h3>症狀變化分析</h3>

          <div class="weekly-trend-grid">

            <div v-for="symptom in weeklyTrendComparison" :key="symptom.key" class="weekly-trend-item">

              <span class="weekly-trend-name">
                {{ symptom.label }}
              </span>

              <strong class="weekly-trend-result" :class="{
                'trend-up': symptom.trend === '上升',
                'trend-down': symptom.trend === '下降',
                'trend-flat': symptom.trend === '持平',
                'trend-none': symptom.trend === '資料不足'
              }">

                {{
                  symptom.trend === '上升'
                    ? '↑ 分數上升'
                    : symptom.trend === '下降'
                      ? '↓ 分數下降'
                      : symptom.trend === '持平'
                        ? '→ 大致持平'
                        : '資料不足'
                }}

              </strong>

              <p>
                {{
                  symptom.earlyAverage !== null &&
                    symptom.recentAverage !== null
                    ? `前期 ${symptom.earlyAverage.toFixed(1)} → 後期 ${symptom.recentAverage.toFixed(1)}`
                    : '回報資料不足以比較'
                }}
              </p>

            </div>

          </div>

          <p class="trend-comparison-note">
            比較最近 7 天的前 3 天與後 3 天平均分數。
            分數上升表示症狀分數增加，不代表臨床診斷。
          </p>

        </div>

        <!-- 系統文字摘要 -->
        <div class="weekly-text-summary">

          <div class="weekly-text-summary-title">
            <span>✦</span>
            <strong>自動整理摘要</strong>
          </div>

          <p>{{ weeklyClinicalSummary }}</p>

        </div>

        <!-- 最近回報時間 -->
        <div class="weekly-summary-footer">

          <span>病人：{{ trendPatientName }}</span>

          <span>
            最近回報：
            {{
              latestWeeklyReport
                ? formatDate(latestWeeklyReport.createdAt)
                : '尚無紀錄'
            }}
          </span>

        </div>

      </section>

      <!-- 未處理提示 -->
      <section v-if="unreadCount > 0" class="unread-banner">
        <span class="unread-icon">!</span>

        <div>
          <strong>目前有 {{ unreadCount }} 筆尚未處理的回報</strong>
          <p>請依照風險等級優先確認病人狀況。</p>
        </div>
      </section>

      <!-- 載入 -->
      <div v-if="isLoading" class="loading">
        正在載入病人資料...
      </div>

      <!-- 錯誤 -->
      <div v-if="errorMessage" class="error-card">
        {{ errorMessage }}
      </div>

      <!-- 回報列表 -->
      <section class="report-section">

        <div class="section-header">
          <div>
            <h2>病人症狀回報</h2>
            <p>依風險等級排列，優先顯示高風險回報。</p>
          </div>
        </div>

        <!-- 篩選 -->
        <div class="filters">

          <select v-model="filterRisk">
            <option value="all">所有風險</option>
            <option value="red">高風險</option>
            <option value="yellow">需注意</option>
            <option value="green">一般</option>
          </select>

          <select v-model="filterStatus">
            <option value="all">所有處理狀態</option>
            <option value="unread">未處理</option>
            <option value="read">已讀</option>
            <option value="replied">已回覆</option>
          </select>

        </div>

        <!-- 沒有資料 -->
        <div v-if="!isLoading && filteredReports.length === 0" class="empty-state">
          <div class="empty-icon">♡</div>
          <h3>目前沒有符合條件的回報</h3>
          <p>
            病人提交症狀回報後，資料會顯示在這裡。
          </p>
        </div>

        <!-- 回報卡片 -->
        <div class="report-list">

          <article v-for="item in filteredReports" :key="item.id" class="report-card" :class="[
            'risk-' + item.riskLevel,
            { selected: selectedReport === item.id }
          ]" @click="openReport(item.id)">

            <div class="report-card-header">

              <div class="patient-name">
                <strong>{{ item.patientName }}</strong>

                <span class="risk-badge" :class="'badge-' + item.riskLevel">
                  {{ riskText(item.riskLevel) }}
                </span>
              </div>

              <span class="status-badge" :class="'status-' + item.status">
                {{ statusText(item.status) }}
              </span>

            </div>

            <div class="report-time">
              {{ formatDate(item.createdAt) }}
            </div>

            <div class="quick-info">

              <div>
                <span>疼痛</span>
                <strong>{{ item.pain }}/5</strong>
              </div>

              <div>
                <span>疲倦</span>
                <strong>{{ item.fatigue }}/5</strong>
              </div>

              <div>
                <span>噁心</span>
                <strong>{{ item.nausea }}/5</strong>
              </div>

              <div>
                <span>麻木</span>
                <strong>{{ item.numbness }}/5</strong>
              </div>

              <div>
                <span>體溫</span>
                <strong>{{ item.temperature }}°C</strong>
              </div>

            </div>

            <div v-if="item.bleeding || item.temperature >= 38" class="report-warning">
              <span v-if="item.bleeding">
                ⚠ 病人回報出血
              </span>

              <span v-if="item.temperature >= 38">
                ⚠ 體溫達 38°C 或以上
              </span>
            </div>

            <div class="card-footer">
              <span>點擊查看詳細內容</span>
              <span>→</span>
            </div>

          </article>

        </div>
      </section>

    </div>

    <!-- 詳細資料視窗 -->
    <div v-if="selectedItem" class="modal-overlay" @click.self="closeReport">

      <section class="modal">

        <header class="modal-header">
          <div>
            <p class="eyebrow">PATIENT REPORT</p>
            <h2>{{ selectedItem.patientName }}</h2>
          </div>

          <button class="close-button" @click="closeReport">
            ×
          </button>
        </header>

        <div class="modal-content">

          <div class="detail-status">
            <span class="risk-badge" :class="'badge-' + selectedItem.riskLevel">
              {{ riskText(selectedItem.riskLevel) }}
            </span>

            <span class="status-badge" :class="'status-' + selectedItem.status">
              {{ statusText(selectedItem.status) }}
            </span>
          </div>

          <p class="detail-time">
            回報時間：{{ formatDate(selectedItem.createdAt) }}
          </p>
          <!-- 自動照護摘要 -->
          <section class="clinical-summary">
            <div class="summary-heading">
              <span>✦</span>
              <strong>系統照護摘要</strong>
            </div>

            <p>{{ clinicalSummary }}</p>
          </section>
          <h3>症狀評估</h3>

          <div class="detail-grid">

            <div class="detail-item">
              <span>疼痛程度</span>
              <strong>{{ selectedItem.pain }}/5</strong>
              <p>{{ selectedItem.details.pain || '無補充說明' }}</p>
            </div>

            <div class="detail-item">
              <span>疲倦程度</span>
              <strong>{{ selectedItem.fatigue }}/5</strong>
              <p>{{ selectedItem.details.fatigue || '無補充說明' }}</p>
            </div>

            <div class="detail-item">
              <span>噁心程度</span>
              <strong>{{ selectedItem.nausea }}/5</strong>
              <p>{{ selectedItem.details.nausea || '無補充說明' }}</p>
            </div>

            <div class="detail-item">
              <span>手腳麻木</span>
              <strong>{{ selectedItem.numbness }}/5</strong>
              <p>{{ selectedItem.details.numbness || '無補充說明' }}</p>
            </div>

          </div>

          <!-- 結構化症狀詳細紀錄 -->
          <section class="structured-details">

            <h3>症狀詳細紀錄</h3>

            <div v-for="section in symptomDetailSections" :key="section.key" class="structured-symptom">

              <h4>{{ section.label }}</h4>

              <template v-if="section.entries.length > 0">

                <div v-for="(entry, index) in section.entries" :key="`${section.key}-${index}`"
                  class="structured-entry">

                  <p class="entry-title">
                    紀錄 {{ index + 1 }}
                  </p>

                  <ul>
                    <li v-for="(line, lineIndex) in formatSymptomEntry(entry)" :key="lineIndex">
                      {{ line }}
                    </li>
                  </ul>

                </div>

              </template>

              <p v-else class="no-entry">
                沒有額外的結構化紀錄
              </p>

            </div>

          </section>

          <h3>安全狀況</h3>

          <div class="safety-details">

            <div>
              <span>體溫</span>
              <strong>{{ selectedItem.temperature }}°C</strong>
            </div>

            <div>
              <span>出血</span>
              <strong :class="selectedItem.bleeding ? 'danger-text' : ''">
                {{ selectedItem.bleeding ? '有' : '無' }}
              </strong>
            </div>

          </div>

          <div v-if="selectedItem.bleeding || selectedItem.temperature >= 38" class="modal-warning">
            <strong>⚠️ 重要安全警示</strong>

            <p v-if="selectedItem.temperature >= 38">
              病人體溫達 38°C 或以上，請立即依照醫療團隊的照護指示處理。
            </p>

            <p v-if="selectedItem.bleeding">
              病人回報有出血情形，請立即確認狀況並依照醫療團隊指示處理。
            </p>

            <p>
              不應只透過訊息等待回覆，請依照院方緊急聯絡及就醫流程處理。
            </p>
          </div>

          <!-- ============================== -->
          <!-- 護理師照護處置紀錄 -->
          <!-- ============================== -->

          <section class="care-record-section">

            <div class="care-record-heading">
              <div>
                <h3>護理師照護處置紀錄</h3>
                <p>
                  記錄本次症狀回報的評估、處置及後續追蹤計畫。
                </p>
              </div>

              <span class="care-record-count">
                {{ selectedCareRecords.length }} 筆紀錄
              </span>
            </div>

            <!-- 新增 / 編輯表單 -->

            <div class="care-record-form">

              <div class="care-form-title">
                {{ editingCareRecordId ? '編輯照護紀錄' : '新增照護紀錄' }}
              </div>

              <div class="care-form-field">
                <label for="care-assessment">
                  一、護理評估
                </label>

                <textarea id="care-assessment" v-model="careAssessment" rows="3"
                  placeholder="例如：病人回報雙手持續麻木，程度 5/5，行走時有不穩情形。"></textarea>
              </div>

              <div class="care-form-field">
                <label for="care-intervention">
                  二、護理處置
                </label>

                <textarea id="care-intervention" v-model="careIntervention" rows="3"
                  placeholder="例如：已透過電話聯繫病人，確認症狀發生時間及目前活動情形。"></textarea>
              </div>

              <div class="care-form-field">
                <label for="care-follow-up">
                  三、後續追蹤計畫
                </label>

                <textarea id="care-follow-up" v-model="careFollowUpPlan" rows="3"
                  placeholder="例如：請病人持續觀察麻木變化，並依醫療團隊指示安排後續評估。"></textarea>
              </div>

              <!-- 編輯時才顯示狀態選擇 -->

              <div v-if="editingCareRecordId" class="care-form-field">
                <label for="care-status">
                  處理進度
                </label>

                <select id="care-status" v-model="careStatus">
                  <option value="pending">待處理</option>
                  <option value="in_progress">處理中</option>
                  <option value="completed">已完成</option>
                </select>
              </div>

              <p v-if="careRecordErrorMessage" class="care-form-error">
                {{ careRecordErrorMessage }}
              </p>

              <p v-if="careRecordMessage" class="care-form-success">
                {{ careRecordMessage }}
              </p>

              <div class="care-form-actions">

                <button type="button" class="care-save-button" :disabled="isSavingCareRecord" @click="saveCareRecord">
                  {{
                    isSavingCareRecord
                      ? '儲存中...'
                      : editingCareRecordId
                        ? '儲存修改'
                        : '新增照護紀錄'
                  }}
                </button>

                <button v-if="editingCareRecordId" type="button" class="care-cancel-button"
                  @click="cancelCareRecordEdit">
                  取消編輯
                </button>

              </div>

            </div>

            <!-- 歷史照護紀錄 -->

            <div class="care-history">

              <h4>本次回報的照護紀錄</h4>

              <div v-if="careRecordsLoading" class="care-empty">
                正在載入照護紀錄...
              </div>

              <div v-else-if="selectedCareRecords.length === 0" class="care-empty">
                目前尚無照護處置紀錄。
              </div>

              <article v-for="record in selectedCareRecords" :key="record.id" class="care-record-card">

                <div class="care-record-card-header">

                  <span class="care-status-badge" :class="'care-status-' + record.status">
                    {{ careStatusText(record.status) }}
                  </span>

                  <span class="care-record-time">
                    {{ formatCareRecordDate(record.createdAt) }}
                  </span>

                </div>

                <div v-if="record.assessment" class="care-record-content">
                  <strong>護理評估</strong>
                  <p>{{ record.assessment }}</p>
                </div>

                <div v-if="record.intervention" class="care-record-content">
                  <strong>護理處置</strong>
                  <p>{{ record.intervention }}</p>
                </div>

                <div v-if="record.followUpPlan" class="care-record-content">
                  <strong>後續追蹤計畫</strong>
                  <p>{{ record.followUpPlan }}</p>
                </div>

                <div class="care-record-card-footer">
                  <button type="button" class="care-edit-button" @click="editCareRecord(record)">
                    編輯此紀錄
                  </button>
                </div>

              </article>

            </div>

          </section>


          <h3>處理狀態</h3>
          <!-- 前往訊息頁面 -->
          <NuxtLink :to="{
            path: '/nurse/messages',
            query: {
              patientId: selectedItem.patientId,
              reportId: selectedItem.id
            }
          }" class="open-message-link">
            前往病人訊息頁面 →
          </NuxtLink>
          <div class="status-actions">

            <button class="action-button read-button" :disabled="selectedItem.status === 'read'"
              @click="changeStatus(selectedItem.id, 'read')">
              標記已讀
            </button>

            <button class="action-button replied-button" :disabled="selectedItem.status === 'replied'"
              @click="changeStatus(selectedItem.id, 'replied')">
              標記已回覆
            </button>

          </div>

        </div>

      </section>

    </div>

  </main>
</template>

<style scoped>
* {
  box-sizing: border-box;
}

.dashboard {
  min-height: 100vh;
  background: #f5f7fb;
  color: #253247;
}

.topbar {
  height: 78px;
  background: white;
  border-bottom: 1px solid #e8edf3;
  padding: 0 5%;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brand {
  display: flex;
  align-items: center;
  gap: 13px;
}

.brand-icon {
  width: 43px;
  height: 43px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: #e8f0fa;
  color: #537eae;
  font-size: 24px;
  font-weight: 800;
}

.brand h1 {
  font-size: 17px;
  margin: 0;
}

.brand p {
  font-size: 10px;
  letter-spacing: 1.5px;
  color: #94a0b1;
  margin: 5px 0 0;
}

.user-area {
  display: flex;
  align-items: center;
  gap: 18px;
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: right;
}

.user-info strong {
  font-size: 14px;
}

.user-info span {
  font-size: 12px;
  color: #8b98a9;
}

.logout-button {
  padding: 9px 15px;
  border: 1px solid #e0e6ed;
  border-radius: 9px;
  background: white;
  cursor: pointer;
  color: #607086;
}

.dashboard-content {
  max-width: 1250px;
  margin: 0 auto;
  padding: 38px 25px 60px;
}

.welcome {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 28px;
}

.eyebrow {
  color: #7794b9;
  font-size: 11px;
  letter-spacing: 2px;
  font-weight: 700;
  margin: 0 0 8px;
}

.welcome h2 {
  font-size: 26px;
  margin: 0 0 9px;
}

.welcome p {
  color: #8a97a8;
  font-size: 14px;
  margin: 0;
}

.refresh-button {
  background: white;
  border: 1px solid #dce4ed;
  padding: 11px 16px;
  border-radius: 10px;
  cursor: pointer;
  color: #547ba7;
}

.refresh-button:disabled {
  opacity: 0.6;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 18px;
  margin-bottom: 25px;
}

.stat-card {
  padding: 23px;
  border-radius: 14px;
  background: white;
  border: 1px solid #e9edf3;
}

.stat-label {
  color: #8794a5;
  font-size: 13px;
}

.stat-value {
  font-size: 32px;
  font-weight: 750;
  margin: 12px 0;
}

.stat-description {
  color: #a0aab8;
  font-size: 12px;
}

.red-stat {
  border-top: 3px solid #e26961;
}

.red-stat .stat-value {
  color: #d4544c;
}

.yellow-stat {
  border-top: 3px solid #e7b54d;
}

.yellow-stat .stat-value {
  color: #bd8b25;
}

.unread-banner {
  display: flex;
  align-items: center;
  gap: 15px;
  background: #fff7e9;
  border: 1px solid #f1dfb9;
  padding: 17px;
  border-radius: 12px;
  margin-bottom: 25px;
}

.unread-icon {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #f1d79c;
  color: #87621c;
  font-weight: 800;
}

.unread-banner strong {
  color: #87621c;
  font-size: 14px;
}

.unread-banner p {
  color: #a88a53;
  font-size: 12px;
  margin: 5px 0 0;
}

.report-section {
  background: white;
  border-radius: 16px;
  padding: 25px;
  border: 1px solid #e9edf3;
}

.section-header {
  margin-bottom: 20px;
}

.section-header h2 {
  font-size: 19px;
  margin: 0 0 7px;
}

.section-header p {
  color: #8b98a9;
  font-size: 13px;
  margin: 0;
}

.filters {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}

.filters select {
  padding: 10px 13px;
  border: 1px solid #e0e7ef;
  border-radius: 9px;
  background: white;
  color: #52647b;
}

.report-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.report-card {
  padding: 20px;
  border: 1px solid #e7ebf1;
  border-left: 4px solid #65b486;
  border-radius: 12px;
  cursor: pointer;
  transition: 0.15s;
}

.report-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(30, 50, 80, 0.07);
}

.report-card.selected {
  box-shadow: 0 0 0 2px #7ea4ce;
}

.risk-red {
  border-left-color: #e46c65;
}

.risk-yellow {
  border-left-color: #e5b64e;
}

.risk-green {
  border-left-color: #65b486;
}

.report-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.patient-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px;
}

.patient-name strong {
  font-size: 16px;
}

.risk-badge,
.status-badge {
  display: inline-flex;
  padding: 5px 9px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.badge-red {
  background: #fff0ed;
  color: #c75248;
}

.badge-yellow {
  background: #fff7e5;
  color: #ad8125;
}

.badge-green {
  background: #edf8f1;
  color: #468b64;
}

.status-unread {
  background: #fff0ed;
  color: #c75248;
}

.status-read {
  background: #edf3fb;
  color: #5c7fa7;
}

.status-replied {
  background: #edf8f1;
  color: #468b64;
}

.report-time {
  font-size: 12px;
  color: #96a1b0;
  margin: 13px 0;
}

.quick-info {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
  padding: 14px 0;
  border-top: 1px solid #edf0f4;
  border-bottom: 1px solid #edf0f4;
}

.quick-info div {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.quick-info span {
  font-size: 11px;
  color: #9aa5b4;
}

.quick-info strong {
  font-size: 13px;
}

.report-warning {
  display: flex;
  flex-direction: column;
  gap: 5px;
  background: #fff3ee;
  color: #c15a45;
  padding: 11px;
  border-radius: 8px;
  margin-top: 12px;
  font-size: 12px;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 14px;
  color: #8ea2bb;
  font-size: 12px;
}

.empty-state {
  text-align: center;
  padding: 55px 15px;
  color: #8b98a9;
}

.empty-icon {
  font-size: 40px;
  color: #91b2d6;
}

.empty-state h3 {
  color: #607086;
  font-size: 17px;
}

.empty-state p {
  font-size: 13px;
}

.loading {
  text-align: center;
  padding: 30px;
  color: #8090a5;
}

.error-card {
  padding: 16px;
  background: #fff0ed;
  color: #c75248;
  border-radius: 10px;
  margin-bottom: 20px;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  background: rgba(25, 40, 60, 0.45);
  overflow-y: auto;
}

.modal {
  background: white;
  width: 100%;
  max-width: 680px;
  border-radius: 18px;
  overflow: hidden;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 23px;
  border-bottom: 1px solid #edf0f4;
}

.modal-header h2 {
  margin: 0;
}

.close-button {
  width: 36px;
  height: 36px;
  border: none;
  background: #f2f5f8;
  border-radius: 50%;
  font-size: 24px;
  cursor: pointer;
  color: #68788d;
}

.modal-content {
  padding: 23px;
  overflow-y: auto;
}

.detail-status {
  display: flex;
  gap: 9px;
}

.detail-time {
  color: #8b98a9;
  font-size: 13px;
  margin: 15px 0 25px;
}

.modal-content h3 {
  font-size: 16px;
  margin: 22px 0 14px;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.detail-item {
  padding: 16px;
  background: #f7f9fc;
  border-radius: 10px;
}

.detail-item span {
  display: block;
  color: #8b98a9;
  font-size: 12px;
}

.detail-item strong {
  display: block;
  margin: 9px 0;
  font-size: 22px;
}

.detail-item p {
  color: #68788d;
  font-size: 13px;
  line-height: 1.6;
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.safety-details {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.safety-details div {
  padding: 15px;
  background: #f7f9fc;
  border-radius: 10px;
}

.safety-details span {
  display: block;
  font-size: 12px;
  color: #8b98a9;
  margin-bottom: 8px;
}

.safety-details strong {
  font-size: 18px;
}

.danger-text {
  color: #c75248;
}

.modal-warning {
  padding: 15px;
  background: #fff1ec;
  color: #c75248;
  border-radius: 10px;
  margin-top: 15px;
  font-size: 13px;
  line-height: 1.7;
}

.status-actions {
  display: flex;
  gap: 12px;
}

.action-button {
  flex: 1;
  padding: 13px;
  border-radius: 10px;
  border: 1px solid #dce4ed;
  background: white;
  cursor: pointer;
}

.read-button {
  color: #527ba8;
}

.replied-button {
  background: #edf8f1;
  color: #468b64;
  border-color: #d3e9dc;
}

.action-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 900px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .report-list {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .topbar {
    padding: 0 15px;
  }

  .brand h1 {
    font-size: 14px;
  }

  .dashboard-content {
    padding: 25px 14px;
  }

  .welcome {
    flex-direction: column;
    align-items: flex-start;
  }

  .stats-grid {
    gap: 10px;
  }

  .stat-card {
    padding: 16px;
  }

  .stat-value {
    font-size: 26px;
  }

  .report-section {
    padding: 16px;
  }

  .quick-info {
    grid-template-columns: repeat(3, 1fr);
    row-gap: 12px;
  }

  .filters {
    flex-direction: column;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}

.message-link {
  padding: 9px 15px;
  border: 1px solid #e0e6ed;
  border-radius: 9px;
  background: white;
  color: #607086;
  text-decoration: none;
  font-size: 13px;
}

.message-link:hover {
  background: #edf1f3;
}

/* 自動照護摘要 */
.clinical-summary {
  margin-top: 20px;
  padding: 17px;
  border-radius: 11px;
  background: #f1f6fb;
  border: 1px solid #dce8f4;
}

.summary-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #527ba8;
  font-size: 14px;
  margin-bottom: 10px;
}

.summary-heading span {
  font-size: 18px;
}

.clinical-summary p {
  margin: 0;
  color: #53677f;
  font-size: 13px;
  line-height: 1.8;
}

/* 前往病人訊息頁面 */
.open-message-link {
  display: block;
  margin-top: 20px;
  padding: 13px;
  border: 1px solid #dce4ed;
  border-radius: 10px;
  color: #527ba8;
  text-decoration: none;
  text-align: center;
  font-size: 13px;
  transition: 0.15s;
}

.open-message-link:hover {
  background: #edf4fb;
}

/* ==============================
   近 7 天症狀趨勢
============================== */

.trend-section {
  background: white;
  border: 1px solid #e9edf3;
  border-radius: 16px;
  padding: 25px;
  margin-bottom: 25px;
}

.trend-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 20px;
}

.trend-header h2 {
  font-size: 19px;
  margin: 0 0 8px;
}

.trend-header p:not(.eyebrow) {
  color: #8b98a9;
  font-size: 13px;
  margin: 0;
}

.trend-select {
  min-width: 180px;
  padding: 11px 13px;
  border: 1px solid #e0e7ef;
  border-radius: 9px;
  background: white;
  color: #52647b;
  outline: none;
}

.trend-chart-container {
  margin-top: 15px;
}

.trend-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 15px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #68788d;
  font-size: 12px;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.trend-chart {
  width: 100%;
  overflow: hidden;
}

.trend-svg {
  width: 100%;
  height: auto;
  display: block;
  overflow: visible;
}

.trend-description {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  color: #718198;
  font-size: 12px;
  margin-top: 12px;
}

.trend-note {
  color: #9aa5b4;
  font-size: 11px;
  line-height: 1.7;
  margin: 13px 0 0;
}

.trend-empty {
  padding: 40px 15px;
  text-align: center;
  background: #f8fafc;
  border-radius: 12px;
  color: #7f8da1;
  font-size: 13px;
}

.trend-empty strong {
  display: block;
  margin-top: 8px;
  color: #52647b;
}

.trend-empty p {
  margin: 8px 0 0;
}

.trend-empty-icon {
  font-size: 32px;
  color: #91b2d6;
}

@media (max-width: 600px) {
  .trend-section {
    padding: 17px;
  }

  .trend-header {
    flex-direction: column;
    align-items: stretch;
  }

  .trend-select {
    width: 100%;
  }

  .trend-legend {
    gap: 12px;
  }

  .trend-description {
    flex-direction: column;
  }
}

/* ==============================
   近 7 天整體照護摘要
============================== */

.weekly-summary-section {
  background: white;
  border: 1px solid #e9edf3;
  border-radius: 16px;
  padding: 25px;
  margin-bottom: 25px;
}

.weekly-summary-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 18px;
  margin-bottom: 23px;
}

.weekly-summary-header h2 {
  font-size: 19px;
  margin: 0 0 8px;
}

.weekly-summary-header p:not(.eyebrow) {
  color: #8b98a9;
  font-size: 13px;
  margin: 0;
}

.weekly-risk-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.risk-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.weekly-risk-red {
  background: #fff0ed;
  color: #c75248;
}

.weekly-risk-red .risk-indicator {
  background: #e46c65;
}

.weekly-risk-yellow {
  background: #fff7e5;
  color: #ad8125;
}

.weekly-risk-yellow .risk-indicator {
  background: #e5b64e;
}

.weekly-risk-green {
  background: #edf8f1;
  color: #468b64;
}

.weekly-risk-green .risk-indicator {
  background: #65b486;
}

.weekly-risk-none {
  background: #f1f4f8;
  color: #7b899c;
}

.weekly-risk-none .risk-indicator {
  background: #a5b0bf;
}

/* 統計卡片 */

.weekly-summary-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 13px;
}

.weekly-summary-stat {
  padding: 17px;
  background: #f7f9fc;
  border: 1px solid #edf0f4;
  border-radius: 11px;
}

.weekly-summary-stat>span {
  display: block;
  color: #8b98a9;
  font-size: 12px;
}

.weekly-summary-stat>strong {
  display: block;
  font-size: 23px;
  margin: 10px 0 6px;
  color: #35465d;
}

.weekly-summary-stat>small {
  color: #a0aab8;
  font-size: 11px;
}

/* 平均症狀 */

.weekly-average-section {
  margin-top: 27px;
}

.weekly-average-section h3,
.weekly-trend-section h3 {
  font-size: 15px;
  margin: 0 0 17px;
  color: #43556c;
}

.weekly-average-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.weekly-average-item {
  min-width: 0;
}

.weekly-average-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 9px;
}

.weekly-average-label span {
  font-size: 13px;
  color: #718198;
}

.weekly-average-label strong {
  font-size: 14px;
  color: #43556c;
}

.weekly-average-label strong small {
  font-size: 11px;
  color: #9aa5b4;
}

.weekly-average-track {
  height: 8px;
  width: 100%;
  background: #edf0f4;
  border-radius: 20px;
  overflow: hidden;
}

.weekly-average-fill {
  height: 100%;
  border-radius: 20px;
  transition: width 0.3s ease;
}

/* 趨勢比較 */

.weekly-trend-section {
  margin-top: 28px;
  padding-top: 23px;
  border-top: 1px solid #edf0f4;
}

.weekly-trend-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.weekly-trend-item {
  padding: 15px;
  background: #f7f9fc;
  border: 1px solid #edf0f4;
  border-radius: 10px;
}

.weekly-trend-name {
  display: block;
  font-size: 12px;
  color: #8b98a9;
  margin-bottom: 8px;
}

.weekly-trend-result {
  font-size: 14px;
}

.trend-up {
  color: #c75248;
}

.trend-down {
  color: #468b64;
}

.trend-flat {
  color: #6885a7;
}

.trend-none {
  color: #9aa5b4;
}

.weekly-trend-item p {
  font-size: 11px;
  color: #98a4b4;
  margin: 8px 0 0;
}

.trend-comparison-note {
  color: #9aa5b4;
  font-size: 11px;
  line-height: 1.7;
  margin: 13px 0 0;
}

/* 自動文字摘要 */

.weekly-text-summary {
  margin-top: 25px;
  padding: 18px;
  background: #f1f6fb;
  border: 1px solid #dce8f4;
  border-radius: 11px;
}

.weekly-text-summary-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #527ba8;
  font-size: 14px;
  margin-bottom: 11px;
}

.weekly-text-summary-title span {
  font-size: 18px;
}

.weekly-text-summary p {
  color: #53677f;
  font-size: 13px;
  line-height: 1.9;
  margin: 0;
}

/* 底部資訊 */

.weekly-summary-footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-top: 18px;
  margin-top: 20px;
  border-top: 1px solid #edf0f4;
  color: #96a1b0;
  font-size: 11px;
}

/* 手機版 */

@media (max-width: 900px) {
  .weekly-summary-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .weekly-summary-section {
    padding: 17px;
  }

  .weekly-summary-header {
    flex-direction: column;
  }

  .weekly-summary-stats {
    gap: 10px;
  }

  .weekly-summary-stat {
    padding: 13px;
  }

  .weekly-summary-stat>strong {
    font-size: 20px;
  }

  .weekly-average-list {
    grid-template-columns: 1fr;
  }

  .weekly-trend-grid {
    grid-template-columns: 1fr;
  }

  .weekly-summary-footer {
    flex-direction: column;
  }
}

/* ==============================
   症狀結構化詳細紀錄
============================== */

.structured-details {
  margin-top: 24px;
}

.structured-details h3 {
  font-size: 16px;
  margin: 22px 0 14px;
}

.structured-symptom {
  margin-bottom: 18px;
}

.structured-symptom h4 {
  font-size: 14px;
  font-weight: 700;
  color: #43556c;
  margin: 0 0 9px;
}

.structured-entry {
  padding: 13px 15px;
  margin-bottom: 9px;
  border: 1px solid #e5eaf0;
  border-radius: 10px;
  background: #f8fafc;
}

.entry-title {
  font-size: 13px;
  font-weight: 700;
  color: #527ba8;
  margin: 0 0 8px;
}

.structured-entry ul {
  padding-left: 20px;
  margin: 0;
}

.structured-entry li {
  color: #53677f;
  font-size: 13px;
  line-height: 1.8;
}

.no-entry {
  color: #a0aab8;
  font-size: 12px;
  margin: 0;
}

/* ==============================
   護理師照護處置紀錄
============================== */

.care-record-section {
  margin-top: 28px;
  padding-top: 23px;
  border-top: 1px solid #edf0f4;
}

.care-record-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 17px;
}

.care-record-heading h3 {
  margin: 0 0 7px;
  font-size: 16px;
  color: #35465d;
}

.care-record-heading p {
  margin: 0;
  color: #8b98a9;
  font-size: 12px;
  line-height: 1.7;
}

.care-record-count {
  flex-shrink: 0;
  padding: 6px 10px;
  background: #edf3fb;
  color: #527ba8;
  border-radius: 20px;
  font-size: 11px;
}

/* 表單 */

.care-record-form {
  padding: 18px;
  background: #f7f9fc;
  border: 1px solid #e5eaf0;
  border-radius: 12px;
}

.care-form-title {
  color: #43556c;
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 17px;
}

.care-form-field {
  margin-bottom: 16px;
}

.care-form-field label {
  display: block;
  color: #52647b;
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 8px;
}

.care-form-field textarea,
.care-form-field select {
  width: 100%;
  padding: 12px;
  border: 1px solid #dfe6ee;
  border-radius: 9px;
  background: white;
  color: #35465d;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.7;
  outline: none;
  resize: vertical;
}

.care-form-field textarea:focus,
.care-form-field select:focus {
  border-color: #86a9d0;
  box-shadow: 0 0 0 3px rgba(126, 164, 206, 0.12);
}

.care-form-field textarea::placeholder {
  color: #aab4c1;
}

.care-form-actions {
  display: flex;
  gap: 10px;
  margin-top: 17px;
}

.care-save-button,
.care-cancel-button {
  padding: 11px 17px;
  border-radius: 9px;
  font-size: 13px;
  cursor: pointer;
  transition: 0.15s;
}

.care-save-button {
  border: 1px solid #527ba8;
  background: #527ba8;
  color: white;
}

.care-save-button:hover {
  background: #416b98;
}

.care-save-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.care-cancel-button {
  border: 1px solid #dce4ed;
  background: white;
  color: #718198;
}

.care-form-error,
.care-form-success {
  font-size: 12px;
  line-height: 1.6;
  margin: 10px 0;
}

.care-form-error {
  color: #c75248;
}

.care-form-success {
  color: #468b64;
}

/* 歷史紀錄 */

.care-history {
  margin-top: 25px;
}

.care-history h4 {
  font-size: 14px;
  color: #43556c;
  margin: 0 0 14px;
}

.care-empty {
  padding: 22px 15px;
  text-align: center;
  background: #f8fafc;
  border: 1px dashed #dce4ed;
  border-radius: 10px;
  color: #9aa5b4;
  font-size: 12px;
}

.care-record-card {
  padding: 16px;
  margin-bottom: 12px;
  border: 1px solid #e5eaf0;
  border-radius: 11px;
  background: white;
}

.care-record-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 15px;
}

.care-status-badge {
  padding: 5px 10px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 700;
}

.care-status-pending {
  background: #fff7e5;
  color: #ad8125;
}

.care-status-in_progress {
  background: #edf3fb;
  color: #527ba8;
}

.care-status-completed {
  background: #edf8f1;
  color: #468b64;
}

.care-record-time {
  color: #9aa5b4;
  font-size: 11px;
}

.care-record-content {
  margin-bottom: 13px;
}

.care-record-content strong {
  display: block;
  color: #527ba8;
  font-size: 12px;
  margin-bottom: 6px;
}

.care-record-content p {
  margin: 0;
  color: #53677f;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.care-record-card-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
  border-top: 1px solid #edf0f4;
}

.care-edit-button {
  padding: 7px 12px;
  border: 1px solid #dce4ed;
  border-radius: 8px;
  background: white;
  color: #527ba8;
  font-size: 12px;
  cursor: pointer;
}

.care-edit-button:hover {
  background: #edf4fb;
}

/* 手機版 */

@media (max-width: 600px) {
  .care-record-heading {
    flex-direction: column;
  }

  .care-record-form {
    padding: 14px;
  }

  .care-form-actions {
    flex-direction: column;
  }

  .care-save-button,
  .care-cancel-button {
    width: 100%;
  }
}
</style>
