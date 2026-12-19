<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { onAuthStateChanged } from 'firebase/auth'
import type {
  SymptomKey,
  SymptomDetailEntry
} from '~/composables/useSymptoms'
definePageMeta({
  middleware: 'auth',
})
import type { CareRecordStatus } from '~/composables/useCareRecords'
const { profile, logout } = useAuth()
const { $db, $auth } = useNuxtApp()

// 病人尚未讀取的訊息數量
const unreadMessageCount = ref(0)
let stopUnreadMessageListener: (() => void) | null = null
let stopAuthStateListener: (() => void) | null = null

function listenForUnreadMessages(nurseId: string) {
  // 避免重複建立監聽
  stopUnreadMessageListener?.()
  stopUnreadMessageListener = null

  // 只監聽目前登入護理師收到的訊息
  const messagesQuery = query(
    collection($db, 'messages'),
    where('nurseId', '==', nurseId)
  )

  stopUnreadMessageListener = onSnapshot(
    messagesQuery,
    (snapshot) => {
      // 只計算病人傳來且尚未讀取的訊息，不受其他病人對話影響
      unreadMessageCount.value = snapshot.docs.filter((messageDoc) => {
        const message = messageDoc.data()
        return (
          message.nurseId === nurseId &&
          message.senderRole === 'patient' &&
          message.isRead === false
        )
      }).length
    },
    (error) => {
      console.error('讀取未讀訊息數量失敗：', error)
    }
  )
}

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
      '照護紀錄儲存失敗，請稍後再試；若問題持續，請聯絡院內資訊人員。'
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
    return '近 7 天尚無症狀回報紀錄。請聯繫病人，了解近期身體狀況，並確認是否需要協助。'
  }

  const sentences: string[] = []

  sentences.push(
    `${trendPatientName.value} 近 7 天共收到 ${count} 筆症狀回報。`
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
      '這段期間的回報均列為一般風險，仍須依病人當下狀況及臨床評估判斷。'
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
      '近 7 天目前沒有標示為未處理的回報。'
    )
  }

  return sentences.join('')
})

// 病人補充觀察欄位沿用目前 Firestore 的結構，不在護理頁新增或寫入欄位。
interface AdditionalSymptomsView {
  vomitingCount?: number
  diarrheaCount?: number
  constipation?: boolean
  mouthSores?: boolean
  swallowingDifficulty?: boolean
  chills?: boolean
  shortnessOfBreath?: boolean
  appetite?: 'normal' | 'reduced' | 'poor'
  foodIntake?: 'normal' | 'half' | 'little' | 'none'
  fluidIntakeMl?: number
  urineReduced?: boolean
  bruising?: boolean
  notes?: string
}

const selectedAdditionalSymptoms = computed<AdditionalSymptomsView | null>(() => {
  const item = selectedItem.value as unknown as {
    additionalSymptoms?: AdditionalSymptomsView
  } | null
  return item?.additionalSymptoms ?? null
})

const additionalNotes = computed(() => {
  const value = selectedAdditionalSymptoms.value?.notes
  return typeof value === 'string' ? value.trim() : ''
})

function hasNote(note: string, keyword: string): boolean {
  return note.includes(keyword)
}

function getNoteSegment(note: string, keyword: string): string {
  return note
    .split(/[；\n]/)
    .map(part => part.trim())
    .find(part => part.includes(keyword)) || ''
}

// 卡片上的補充觀察提示，讓護理師不用逐張開啟也能先看到重要線索。
function getReportAttentionHints(report: typeof reports.value[number]): string[] {
  const extra = (report as unknown as {
    additionalSymptoms?: AdditionalSymptomsView
  }).additionalSymptoms
  const note = typeof extra?.notes === 'string' ? extra.notes : ''
  const hints: string[] = []

  if (Number(extra?.vomitingCount) >= 3) hints.push(`嘔吐 ${extra?.vomitingCount} 次`)
  else if (Number(extra?.vomitingCount) > 0) hints.push('有嘔吐')
  if (Number(extra?.diarrheaCount) >= 3) hints.push(`腹瀉 ${extra?.diarrheaCount} 次`)
  else if (Number(extra?.diarrheaCount) > 0) hints.push('有腹瀉')
  if (extra?.shortnessOfBreath) hints.push('呼吸困難')
  if (extra?.chills) hints.push('畏寒／發冷')
  if (extra?.swallowingDifficulty) hints.push('吞嚥困難')
  if (extra?.foodIntake === 'none') hints.push('幾乎無法進食')
  if (extra?.urineReduced) hints.push('尿量減少')
  if (extra?.bruising) hints.push('不明瘀青')
  if (extra?.mouthSores) hints.push('口腔潰瘍')
  if (hasNote(note, '咳嗽：有')) hints.push('咳嗽')
  if (hasNote(note, '喉嚨痛：有')) hints.push('喉嚨痛')
  if (hasNote(note, '排尿疼痛：有')) hints.push('排尿疼痛')
  if (hasNote(note, '導管／注射部位紅腫：有')) hints.push('導管部位紅腫')
  if (hasNote(note, '胸痛：有')) hints.push('胸痛')
  if (hasNote(note, '非預期體重下降：病人自述有')) hints.push('自述體重下降')

  return [...new Set(hints)].slice(0, 5)
}

// 護理檢視優先序：紅色警示置頂，其次為嚴重嘔吐、呼吸困難、胸痛、體重下降等補充警訊。
// 此排序只影響清單呈現，不會改寫 Firestore 已儲存的紅黃綠 riskLevel。
function getReportTriagePriority(report: typeof reports.value[number]): number {
  const extra = (report as unknown as {
    additionalSymptoms?: AdditionalSymptomsView
  }).additionalSymptoms
  const note = typeof extra?.notes === 'string' ? extra.notes : ''

  if (report.riskLevel === 'red' || Number(report.temperature) >= 38 || report.bleeding) return 0
  if (extra?.shortnessOfBreath || hasNote(note, '胸痛：有')) return 1
  if (
    Number(extra?.vomitingCount) >= 3 ||
    hasNote(note, '非預期體重下降：病人自述有') ||
    extra?.foodIntake === 'none'
  ) return 1
  if (report.riskLevel === 'yellow') return 2
  if (getReportAttentionHints(report).length > 0) return 3
  return 4
}

// 先依護理檢視優先序，再依未處理狀態，最後依最新回報時間排列。
const filteredReports = computed(() => {
  return reports.value
    .filter(item => {

      // 風險等級篩選
      const riskMatch =
        filterRisk.value === 'all' ||
        item.riskLevel === filterRisk.value

      // 處理狀態篩選
      let statusMatch = false

      if (filterStatus.value === 'all') {
        // 預設清單排除已處理回報
        statusMatch = item.status !== 'processed'
      } else if (filterStatus.value === 'processed') {
        // 已處理只能透過專屬篩選查看
        statusMatch = item.status === 'processed'
      } else {
        // 其他三種狀態各自獨立顯示
        statusMatch = item.status === filterStatus.value
      }

      return riskMatch && statusMatch
    })
    .sort((a, b) => {

      // 高風險優先
      const riskPriority: Record<string, number> = {
        red: 1,
        yellow: 2,
        green: 3,
      }

      const riskDifference =
        (riskPriority[a.riskLevel] ?? 99) -
        (riskPriority[b.riskLevel] ?? 99)

      if (riskDifference !== 0) return riskDifference

      // 未處理優先，其次已讀、已回覆
      const statusPriority: Record<string, number> = {
        unread: 1,
        read: 2,
        replied: 3,
        processed: 4,
      }

      const statusDifference =
        (statusPriority[a.status] ?? 99) -
        (statusPriority[b.status] ?? 99)

      if (statusDifference !== 0) return statusDifference

      // 最新回報優先
      const timeA = a.createdAt instanceof Date
        ? a.createdAt.getTime()
        : 0

      const timeB = b.createdAt instanceof Date
        ? b.createdAt.getTime()
        : 0

      return timeB - timeA
    })
})

// 系統照護摘要：將安全警訊、症狀分數、補充觀察及追蹤方向分開整理。
// 內容只根據病人已填寫並儲存的資料產生，不作診斷，也不變更原本的風險分級。
const clinicalSummary = computed(() => {
  const item = selectedItem.value
  if (!item) return null

  const extra = selectedAdditionalSymptoms.value
  const note = additionalNotes.value
  const redFlags: Array<{ title: string; detail: string }> = []
  const priorityFlags: string[] = []
  const followUpItems: string[] = []

  const temperature = Number(item.temperature)
  if (Number.isFinite(temperature) && temperature >= 38) {
    redFlags.push({
      title: `體溫 ${temperature.toFixed(1)}°C，達化療期間發燒警示門檻`,
      detail: '化療期間體溫達 38°C 或以上可能是感染警訊。請立即依院方提供的緊急聯絡與就醫流程處理，不要等待訊息回覆；未經治療團隊指示，不要自行服用退燒藥後觀察而延誤聯繫。',
    })
    followUpItems.push('確認病人是否已立即聯絡治療團隊或依院方指示就醫，記錄聯絡時間、回覆內容及後續處置；不可為了補問資料而延後緊急處理。')
  }

  if (item.bleeding) {
    redFlags.push({
      title: '出血情形',
      detail: '出血情形可能包括鼻血、牙齦出血、血便或血尿。請立即確認出血部位、出血量、是否持續，以及有無頭暈、虛弱或其他伴隨症狀，並依院方流程處理。',
    })
    followUpItems.push('確認出血位置、型態、顏色、量與持續時間；釐清是否為血便、血尿或其他出血，並核對已採取的處置。')
  }

  if (extra?.shortnessOfBreath) {
    redFlags.push({
      title: '呼吸困難（需立即評估）',
      detail: '請立即確認呼吸困難是否仍存在、是否惡化，以及是否伴隨胸痛、嘴唇發紫、意識改變或無法完整說話。若症狀明顯、急遽惡化或有其他急症表現，應依院內緊急流程啟動評估，不可只等待訊息回覆。',
    })
    followUpItems.push('立即確認呼吸困難目前是否持續、發作時間、活動或休息時是否發生，以及是否合併胸痛或意識改變；必要時依緊急流程處理。')
  }

  if (hasNote(note, '胸痛：有')) {
    redFlags.push({
      title: '病人補充資料提及胸痛',
      detail: '請確認胸痛目前是否持續、開始時間、程度及是否伴隨呼吸困難、冒冷汗、暈眩或昏厥；若正在發作、嚴重或合併上述症狀，依院內緊急流程處理。',
    })
    followUpItems.push('確認胸痛發生時間、目前是否仍痛、程度及伴隨症狀，並依院內流程決定是否需立即評估。')
  }

  const coreSymptoms = [
    { key: 'pain', label: '疼痛', value: Number(item.pain) },
    { key: 'fatigue', label: '疲倦', value: Number(item.fatigue) },
    { key: 'nausea', label: '噁心', value: Number(item.nausea) },
    { key: 'numbness', label: '周邊神經麻木', value: Number(item.numbness) },
  ]

  for (const symptom of coreSymptoms) {
    if (symptom.value >= 4) {
      priorityFlags.push(`${symptom.label}程度偏高（${symptom.value}/5），請確認開始時間、持續時間、變化及對睡眠、進食、行走或日常活動的影響。`)
      followUpItems.push(`進一步了解${symptom.label}的發生位置、頻率、持續時間、誘發或緩解因素，以及是否影響日常生活。`)
    } else if (symptom.value === 3) {
      priorityFlags.push(`${symptom.label}回報 3/5，屬中度自述分數；請與病人前次紀錄比較，確認是否持續或增加。`)
    }
  }

  if (extra) {
    const vomitingCount = Number(extra.vomitingCount)
    const diarrheaCount = Number(extra.diarrheaCount)

    if (vomitingCount >= 3) {
      priorityFlags.push(`今日嘔吐 ${vomitingCount} 次，請優先確認是否能保留水分、食物及藥物，以及止吐藥使用後的效果。`)
      followUpItems.push('確認嘔吐次數與時間、是否能喝水及保留藥物、尿量是否減少，以及止吐藥是否依醫囑使用和是否有效。')
    } else if (vomitingCount > 0) {
      priorityFlags.push(`今日嘔吐 ${vomitingCount} 次，請確認頻率是否增加及飲水、進食情況。`)
      followUpItems.push('追問嘔吐發生時間、次數、是否能保留水分與藥物，以及止吐藥使用情形。')
    }

    if (diarrheaCount >= 3) {
      priorityFlags.push(`今日腹瀉 ${diarrheaCount} 次，請確認糞便性狀、腹痛、血便、頭暈及尿量變化。`)
      followUpItems.push('確認腹瀉次數、糞便性狀、腹痛或血便，以及是否伴隨頭暈、口乾或尿量減少。')
    } else if (diarrheaCount > 0) {
      priorityFlags.push(`今日腹瀉 ${diarrheaCount} 次，請持續確認糞便性狀及水分狀況。`)
      followUpItems.push('追問腹瀉持續時間、糞便性狀、飲水及尿量是否有變化。')
    }

    if (extra.swallowingDifficulty) {
      priorityFlags.push('吞嚥困難可能影響喝水、進食或服藥，請進一步確認。')
      followUpItems.push('確認吞嚥困難的程度、是否能安全喝水與進食，以及是否因疼痛或吞嚥困難而減少服藥。')
    }
    if (extra.foodIntake === 'none') {
      priorityFlags.push('今日幾乎無法進食，請優先確認原因、持續時間與水分攝取。')
      followUpItems.push('確認無法進食的原因、持續多久、是否仍能喝水，以及是否需要依個別照護計畫進一步聯繫醫療團隊。')
    }
    if (extra.urineReduced) {
      priorityFlags.push('尿量減少，請結合飲水量、嘔吐、腹瀉及頭暈情形評估。')
      followUpItems.push('核對近期飲水量、尿量變化、尿液顏色，以及是否伴隨頭暈、口乾、嘔吐或腹瀉。')
    }
    if (extra.bruising) {
      priorityFlags.push('出現不明瘀青，請確認部位、數量、是否擴大及是否伴隨其他出血。')
      followUpItems.push('確認瘀青的部位、數量、大小、出現時間、是否增加，以及是否另有流鼻血、牙齦出血、血便或血尿。')
    }
    if (extra.chills) {
      priorityFlags.push('出現畏寒／發冷時，即使目前未達 38°C，也應確認體溫變化及其他感染相關症狀。')
      followUpItems.push('確認畏寒是否伴隨發燒、咳嗽、喉嚨痛、腹瀉、排尿疼痛或導管部位紅腫。')
    }
    if (extra.mouthSores) {
      priorityFlags.push('口腔潰瘍可能影響進食與飲水，請確認疼痛程度及日常影響。')
      followUpItems.push('確認口腔潰瘍位置、疼痛、是否影響吞嚥與水分攝取，以及目前口腔照護方式。')
    }
  }

  const infectionNotes = [
    ['咳嗽：有', '咳嗽'],
    ['喉嚨痛：有', '喉嚨痛'],
    ['排尿疼痛：有', '排尿疼痛'],
    ['導管／注射部位紅腫：有', '導管／注射部位紅腫'],
    ['皮膚紅疹：有', '皮膚紅疹'],
  ] as const
  const infectionFindings = infectionNotes
    .filter(([keyword]) => hasNote(note, keyword))
    .map(([, label]) => label)
  if (infectionFindings.length > 0) {
    priorityFlags.push(`出現${infectionFindings.join('、')}等感染相關症狀，請結合體溫、治療時程及其他症狀評估。`)
    followUpItems.push(`釐清${infectionFindings.join('、')}的開始時間、是否惡化、是否有發燒或畏寒，並依治療團隊的感染通報指示處理。`)
  }

  if (hasNote(note, '非預期體重下降：病人自述有')) {
    priorityFlags.push('近期有非預期體重下降，請核對實際體重紀錄、變化幅度及飲食攝取情況。')
    followUpItems.push('核對近期體重、測量日期及過去體重，確認變化幅度、食慾與進食量；不要只根據單次自述判定體重驟降。')
  }
  if (hasNote(note, '止吐藥使用後仍未改善')) {
    priorityFlags.push('病人補充資料顯示止吐藥使用後症狀仍未改善，請確認用藥方式、服用時間及後續處置。')
    followUpItems.push('核對止吐藥名稱、使用時間、是否依醫囑服用及效果；不可僅依摘要調整藥物或劑量。')
  }
  if (hasNote(note, '日常活動能力明顯下降')) {
    priorityFlags.push('病人日常活動能力可能明顯下降，建議確認行走安全、跌倒風險及是否需要他人協助。')
    followUpItems.push('確認病人是否能自行起身、行走、如廁及進食，是否近期跌倒或需要家人協助。')
  }
  if (hasNote(note, '腹痛：有')) {
    priorityFlags.push(`出現腹痛（${getNoteSegment(note, '腹痛：有')}），請確認疼痛位置、程度及是否伴隨腹瀉或血便。`)
    followUpItems.push('釐清腹痛位置、程度、開始時間、是否持續，以及是否合併腹瀉、血便、嘔吐或發燒。')
  }

  const appetiteLabels: Record<string, string> = { normal: '正常', reduced: '下降', poor: '很差' }
  const foodLabels: Record<string, string> = { normal: '正常', half: '約平常一半', little: '少量', none: '幾乎無法進食' }
  const observationGroups: Array<{ title: string; items: string[] }> = [
    { title: '腸胃與口腔', items: [] },
    { title: '飲食、水分與排尿', items: [] },
    { title: '感染、出血與其他身體觀察', items: [] },
    { title: '活動與生活功能', items: [] },
  ]

  if (extra) {
    if (Number(extra.vomitingCount) > 0) observationGroups[0]!.items.push(`嘔吐 ${extra.vomitingCount} 次`)
    if (Number(extra.diarrheaCount) > 0) {
      observationGroups[0]!.items.push(`腹瀉 ${extra.diarrheaCount} 次`)
      const stoolLine = getNoteSegment(note, '糞便')
      if (stoolLine) observationGroups[0]!.items.push(stoolLine)
    }
    if (extra.constipation) observationGroups[0]!.items.push('有便祕')
    if (extra.mouthSores) observationGroups[0]!.items.push('有口腔潰瘍')
    if (extra.swallowingDifficulty) observationGroups[0]!.items.push('有吞嚥困難')
    const abdominalPainLine = getNoteSegment(note, '腹痛：有')
    if (abdominalPainLine) observationGroups[0]!.items.push(abdominalPainLine)
    if (hasNote(note, '口乾：有')) observationGroups[0]!.items.push('口乾')
    if (hasNote(note, '味覺改變：有')) observationGroups[0]!.items.push('補充資料提及味覺改變')

    if (extra.appetite) observationGroups[1]!.items.push(`食慾：${appetiteLabels[extra.appetite] || extra.appetite}`)
    if (extra.foodIntake) observationGroups[1]!.items.push(`進食量：${foodLabels[extra.foodIntake] || extra.foodIntake}`)
    if (typeof extra.fluidIntakeMl === 'number' && Number.isFinite(extra.fluidIntakeMl)) {
      observationGroups[1]!.items.push(
        extra.fluidIntakeMl === 0
          ? '飲水量：0 ml（請向病人確認是否為實際飲水量）'
          : `今日飲水量：${extra.fluidIntakeMl} ml（請依個別飲水限制評估）`,
      )
    }
    if (extra.urineReduced) observationGroups[1]!.items.push('尿量減少')
    if (hasNote(note, '頭暈：有')) observationGroups[1]!.items.push('頭暈')
    if (hasNote(note, '尿液顏色較深：有')) observationGroups[1]!.items.push('尿液顏色較深')
    if (hasNote(note, '今日體重：')) {
      const weightLine = getNoteSegment(note, '今日體重：')
      if (weightLine) observationGroups[1]!.items.push(weightLine)
    }

    if (extra.chills) observationGroups[2]!.items.push('畏寒／發冷')
    if (extra.bruising) observationGroups[2]!.items.push('不明瘀青')
    if (extra.shortnessOfBreath) observationGroups[2]!.items.push('呼吸困難')
    if (hasNote(note, '咳嗽：有')) observationGroups[2]!.items.push('咳嗽')
    if (hasNote(note, '喉嚨痛：有')) observationGroups[2]!.items.push('喉嚨痛')
    if (hasNote(note, '排尿疼痛：有')) observationGroups[2]!.items.push('排尿疼痛')
    if (hasNote(note, '導管／注射部位紅腫：有')) observationGroups[2]!.items.push('導管／注射部位紅腫')
    if (hasNote(note, '皮膚紅疹：有')) observationGroups[2]!.items.push('皮膚紅疹')
    if (hasNote(note, '血便：有')) observationGroups[2]!.items.push('血便')
    if (hasNote(note, '血尿：有')) observationGroups[2]!.items.push('血尿')
    if (hasNote(note, '胸痛：有')) observationGroups[2]!.items.push('胸痛')

    if (hasNote(note, '日常活動：活動量減少')) observationGroups[3]!.items.push('活動量減少')
    if (hasNote(note, '部分日常活動需要協助')) observationGroups[3]!.items.push('部分日常活動需要協助')
    if (hasNote(note, '大多時間臥床')) observationGroups[3]!.items.push('大多時間臥床')
  }

  if (followUpItems.length === 0) {
    followUpItems.push('與病人確認目前症狀是否已改善、是否有新增不適，以及是否與前次回報不同。')
    followUpItems.push('確認病人是否依個別照護計畫服藥、飲食與活動，必要時協助聯繫治療團隊。')
  }
  followUpItems.push('釐清症狀發生時間、持續時間及與最近一次化療日期的關係，並比較前次回報。')
  followUpItems.push('確認是否已與醫療團隊聯繫、是否已完成電話追蹤；將實際評估、處置與追蹤計畫寫入照護紀錄。')

  return {
    redFlags,
    priorityFlags: [...new Set(priorityFlags)],
    coreSymptoms,
    observationGroups: observationGroups
      .map(group => ({ ...group, items: [...new Set(group.items)] }))
      .filter(group => group.items.length > 0),
    followUpItems: [...new Set(followUpItems)],
    noteText: note,
    hasAdditionalData: Boolean(extra),
    riskLabel: riskText(item.riskLevel),
    statusLabel: statusText(item.status),
  }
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
    processed: '已處理',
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
      '目前無法載入照護紀錄，請稍後再試；若問題持續，請聯絡院內資訊人員。'
  }
}

// 關閉詳細資料
function closeReport() {
  selectedReport.value = null
}

// 更新狀態
async function changeStatus(
  reportId: string,
  status: 'read' | 'replied' | 'processed'
) {
  try {
    // 更新 Firestore 中的回報狀態
    await updateReportStatus(reportId, status)

    // 重新載入回報，確保畫面與資料庫一致
    await loadDashboard()

    // 標記已處理後，關閉目前詳細視窗
    // 讓該筆回報從預設清單中消失
    if (status === 'processed') {
      selectedReport.value = null
      resetCareRecordForm()
    }

  } catch (error) {
    console.error('狀態更新失敗：', error)

    alert('更新回報狀態失敗，請稍後再試；若問題持續，請聯絡院內資訊人員。')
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

  // 等待 Firebase 確認登入狀態後再監聽，避免返回首頁時因 currentUser 尚未就緒而漏掉監聽。
  stopAuthStateListener = onAuthStateChanged($auth, (user) => {
    if (!user) {
      stopUnreadMessageListener?.()
      stopUnreadMessageListener = null
      unreadMessageCount.value = 0
      return
    }

    listenForUnreadMessages(user.uid)
  })

  // 載入完成後，預設選取第一位病人
  if (!trendPatientId.value) {
    const firstPatient = patients.value[0]

    if (firstPatient) {
      trendPatientId.value = firstPatient.uid
    }
  }
})

onUnmounted(() => {
  stopUnreadMessageListener?.()
  stopAuthStateListener?.()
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
          <span>病人訊息</span>
          <span
            v-if="unreadMessageCount > 0"
            class="unread-message-badge"
            :aria-label="`${unreadMessageCount} 則未讀訊息`"
          >
            {{ unreadMessageCount }}
          </span>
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
            圖表呈現病人自述分數的變化，請搭配實際症狀與臨床評估判讀。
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
              彙整最近 7 天的症狀變化與重要提醒。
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
            <span>平均程度較高的症狀</span>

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

        <!-- 近 7 天照護摘要 -->
        <div class="weekly-text-summary">

          <div class="weekly-text-summary-title">
            <span>✦</span>
            <strong>近期照護摘要</strong>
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
        目前無法載入病人回報，請稍後重新整理；若問題持續，請聯絡院內資訊人員。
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
            <option value="processed">已處理</option>
          </select>

        </div>

        <!-- 沒有資料 -->
        <div v-if="!isLoading && filteredReports.length === 0" class="empty-state">
          <div class="empty-icon">♡</div>
          <h3>目前沒有符合條件的回報</h3>
          <p>請調整上方篩選條件，或稍後再查看。</p>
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
                ⚠ 出血情形
              </span>

              <span v-if="item.temperature >= 38">
                ⚠ 體溫達 38°C 或以上
              </span>
            </div>

            <div v-if="getReportAttentionHints(item).length > 0" class="report-attention">
              <strong>補充觀察：</strong>
              <span v-for="hint in getReportAttentionHints(item)" :key="hint">{{ hint }}</span>
            </div>

            <div class="card-footer">
              <span>查看回報與照護紀錄</span>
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
          <!-- 病人回報重點 -->
          <section v-if="clinicalSummary" class="clinical-summary">
            <div class="summary-heading">
              <span>✦</span>
              <strong>照護重點摘要</strong>
              <span class="summary-subtitle">本次回報重點整理</span>
            </div>

            <div class="summary-context">
              <span>風險等級：<strong>{{ clinicalSummary.riskLabel }}</strong></span>
              <span>回報處理狀態：<strong>{{ clinicalSummary.statusLabel }}</strong></span>
              <span>回報時間：<strong>{{ formatDate(selectedItem.createdAt) }}</strong></span>
            </div>
            <p class="summary-context-note">紅、黃、綠燈號僅供掌握回報的處理優先順序。若補充觀察出現呼吸困難、胸痛等緊急警訊，請優先評估，不應只依燈號判斷。</p>
            <NuxtLink :to="{
              path: '/nurse/messages',
              query: { patientId: selectedItem.patientId, reportId: selectedItem.id }
            }" class="summary-message-link">
              前往訊息頁面，發送關懷訊息 →
            </NuxtLink>

            <div v-if="clinicalSummary.redFlags.length > 0" class="summary-alert summary-alert-critical">
              <strong>⚠ 立即確認的安全警訊</strong>
              <div v-for="(flag, index) in clinicalSummary.redFlags" :key="`red-${index}`" class="summary-flag">
                <b>{{ flag.title }}</b>
                <p>{{ flag.detail }}</p>
              </div>
            </div>
            <div v-else class="summary-alert summary-alert-neutral">
              <strong>這筆回報未記錄上述緊急警訊</strong>
              <p>未記錄不代表已排除感染、出血或其他急症；仍須結合病人主訴、臨床檢查及醫療團隊指示判斷。</p>
            </div>

            <div v-if="clinicalSummary.priorityFlags.length > 0" class="summary-priority">
              <h4>護理師建議優先確認</h4>
              <ul>
                <li v-for="(flag, index) in clinicalSummary.priorityFlags" :key="`priority-${index}`">{{ flag }}</li>
              </ul>
            </div>

            <div class="summary-core-section">
              <h4>本次主要症狀分數</h4>
              <div class="summary-score-grid">
                <div v-for="symptom in clinicalSummary.coreSymptoms" :key="symptom.key" class="summary-score-card"
                  :class="{ 'score-high': symptom.value >= 4 }">
                  <span>{{ symptom.label }}</span>
                  <strong>{{ symptom.value }}<small>/5</small></strong>
                  <div class="score-track"><i
                      :style="{ width: `${Math.max(0, Math.min(5, symptom.value)) * 20}%` }"></i></div>
                  <small>{{ symptom.value >= 4 ? '分數偏高，請確認生活影響' : symptom.value >= 3 ? '中度，持續追蹤' : '低分回報' }}</small>
                </div>
              </div>
            </div>

            <div class="summary-observations">
              <h4>其他身體狀況與生活觀察</h4>
              <div v-if="!clinicalSummary.hasAdditionalData" class="summary-missing">
                這筆紀錄沒有其他身體狀況資料；未填寫不代表沒有症狀，必要時請向病人確認。</div>
              <div v-else-if="clinicalSummary.observationGroups.length === 0" class="summary-missing">
                目前未見其他異常項目；仍請視病人狀況進一步確認。</div>
              <div v-for="group in clinicalSummary.observationGroups" :key="group.title"
                class="summary-observation-group">
                <strong>{{ group.title }}</strong>
                <div class="observation-tags">
                  <span v-for="entry in group.items" :key="entry">{{ entry }}</span>
                </div>
              </div>
            </div>

            <div v-if="clinicalSummary.noteText" class="summary-raw-notes">
              <h4>病人補充說明</h4>
              <pre>{{ clinicalSummary.noteText }}</pre>
            </div>

            <div class="summary-next-steps">
              <h4>建議護理師確認方向</h4>
              <ul>
                <li v-for="(step, index) in clinicalSummary.followUpItems" :key="`follow-${index}`">{{ step }}</li>
              </ul>
            </div>

            <p class="summary-disclaimer">以下摘要依病人自行填寫的內容整理，僅供照護參考，不能取代臨床評估。此頁未包含血球計數、ANC、血小板等檢驗結果，請合併病歷、檢驗資料與病人當下狀況評估感染及出血風險。</p>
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

              <h3>症狀補充紀錄</h3>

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
                沒有其他補充內容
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
                這筆回報尚無照護處置紀錄。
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

          <div class="status-actions">

            <button class="action-button read-button" :disabled="selectedItem.status === 'read' ||
              selectedItem.status === 'processed'
              " @click="changeStatus(selectedItem.id, 'read')">
              標記已讀
            </button>

            <button class="action-button replied-button" :disabled="selectedItem.status === 'replied' ||
              selectedItem.status === 'processed'
              " @click="changeStatus(selectedItem.id, 'replied')">
              標記已回覆
            </button>

            <button class="action-button processed-button" :disabled="selectedItem.status === 'processed'"
              @click="changeStatus(selectedItem.id, 'processed')">
              {{
                selectedItem.status === 'processed'
                  ? '已處理完成'
              : '標記已處理'
              }}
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

.report-attention {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  color: #806b42;
  font-size: 11px;
  line-height: 1.6;
}

.report-attention strong {
  color: #8b6d31;
}

.report-attention span {
  padding: 3px 7px;
  border-radius: 6px;
  background: #fff8e9;
  border: 1px solid #f0e3c8;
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
  .summary-context {
    flex-direction: column;
    gap: 4px;
  }

  .summary-score-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .report-attention {
    align-items: flex-start;
  }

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
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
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

/* 未讀訊息數量：固定顯示在按鈕右上角 */
.unread-message-badge {
  position: absolute;
  top: -9px;
  right: -9px;
  display: inline-flex;
  min-width: 23px;
  height: 23px;
  padding: 0 3px;
  align-items: center;
  justify-content: center;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background: #dc2626;
  color: #ffffff;
  font-size: 11px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 1px 4px rgb(0 0 0 / 18%);
  z-index: 2;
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

.summary-subtitle {
  margin-left: auto;
  color: #92a0b2;
  font-size: 11px;
  font-weight: 400;
}

.summary-context {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 15px;
  padding: 11px 12px;
  border-radius: 9px;
  background: #fff;
  border: 1px solid #e3eaf1;
  color: #7d8a9b;
  font-size: 11px;
  line-height: 1.6;
}

.summary-context strong {
  color: #455a72;
  font-weight: 700;
}

.summary-context-note {
  margin: 8px 0 0 !important;
  color: #8c98a8 !important;
  font-size: 10px !important;
  line-height: 1.7 !important;
}

.summary-message-link {
  display: inline-flex;
  align-items: center;
  margin-top: 10px;
  padding: 9px 12px;
  border: 1px solid #d5e2ef;
  border-radius: 8px;
  background: #fff;
  color: #527ba8;
  text-decoration: none;
  font-size: 12px;
  transition: 0.15s;
}

.summary-message-link:hover {
  background: #edf4fb;
}

.summary-alert {
  border-radius: 10px;
  padding: 14px;
  margin: 12px 0;
  font-size: 13px;
  line-height: 1.75;
}

.summary-alert-critical {
  color: #a83e37;
  background: #fff0ed;
  border: 1px solid #f0c8c2;
}

.summary-alert-neutral {
  color: #586b80;
  background: #fff;
  border: 1px solid #e2e9f0;
}

.summary-alert p {
  margin: 5px 0 0 !important;
  font-size: 12px !important;
}

.summary-flag {
  padding-top: 8px;
  margin-top: 8px;
  border-top: 1px solid rgba(190, 80, 70, 0.16);
}

.summary-flag p {
  margin: 3px 0 0 !important;
}

.summary-priority,
.summary-observations,
.summary-core-section,
.summary-next-steps,
.summary-raw-notes {
  margin-top: 17px;
  padding-top: 15px;
  border-top: 1px solid #e1e9f1;
}

.clinical-summary h4 {
  margin: 0 0 10px;
  color: #43556c;
  font-size: 13px;
}

.summary-priority ul,
.summary-next-steps ul {
  padding-left: 20px;
  margin: 0;
}

.summary-priority li,
.summary-next-steps li {
  color: #53677f;
  font-size: 12px;
  line-height: 1.8;
  margin: 3px 0;
}

.summary-score-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}

.summary-score-card {
  min-width: 0;
  padding: 11px;
  background: #fff;
  border: 1px solid #e5ebf2;
  border-radius: 9px;
}

.summary-score-card>span {
  display: block;
  font-size: 11px;
  color: #8794a5;
}

.summary-score-card>strong {
  display: block;
  font-size: 20px;
  color: #43556c;
  margin: 5px 0 8px;
}

.summary-score-card>strong small {
  color: #9aa5b4;
  font-size: 10px;
}

.summary-score-card>small {
  display: block;
  color: #9aa5b4;
  font-size: 10px;
  margin-top: 6px;
  line-height: 1.4;
}

.summary-score-card.score-high {
  border-color: #ebc3bd;
  background: #fff8f6;
}

.summary-score-card.score-high>strong {
  color: #c75248;
}

.score-track {
  height: 8px;
  width: 100%;
  background: #edf0f4;
  border-radius: 20px;
  overflow: hidden;
}

.score-track i {
  display: block;
  height: 100%;
  background: #85a8ce;
  border-radius: inherit;
}

.score-high .score-track i {
  background: #d96d63;
}

.summary-observation-group {
  margin-top: 10px;
}

.summary-observation-group>strong {
  display: block;
  color: #718198;
  font-size: 11px;
  margin-bottom: 7px;
}

.observation-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.observation-tags span {
  padding: 5px 9px;
  border-radius: 7px;
  background: #fff;
  border: 1px solid #e4eaf0;
  color: #53677f;
  font-size: 11px;
}

.summary-missing {
  padding: 11px;
  background: #fff;
  border-radius: 8px;
  color: #8996a6;
  font-size: 12px;
  line-height: 1.7;
}

.summary-raw-notes pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 0;
  padding: 12px;
  background: #fff;
  border: 1px solid #e5ebf2;
  border-radius: 8px;
  color: #53677f;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.7;
}

.summary-disclaimer {
  color: #8996a6 !important;
  font-size: 10px !important;
  line-height: 1.7 !important;
  margin: 16px 0 0 !important;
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
/* 已處理狀態標籤 */
.status-processed {
  background: #edf3f0;
  color: #477b65;
}

/* 標記已處理按鈕 */
.processed-button {
  border: 1px solid #cfe1d4;
  background: #edf8f1;
  color: #468b64;
}

.processed-button:hover:not(:disabled) {
  background: #dcefe2;
  border-color: #a9cfb5;
}

.processed-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

</style>