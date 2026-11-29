
import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore'

// 症狀類型
export type SymptomKey =
  | 'pain'
  | 'fatigue'
  | 'nausea'
  | 'numbness'

// 單筆症狀補充描述
export interface SymptomDetailEntry {
  selections: Record<string, string[]>
  otherDescription: string
}

// 病人提交的症狀資料
export interface SymptomReport {
  pain: number
  fatigue: number
  nausea: number
  numbness: number
  temperature: number
  bleeding: boolean

  // 原本的文字描述，保留給護理師端使用
  details: {
    pain?: string
    fatigue?: string
    nausea?: string
    numbness?: string
  }

  // 新增的結構化多筆症狀資料
  symptomDetails?: Record<SymptomKey, SymptomDetailEntry[]>
}

export type RiskLevel = 'red' | 'yellow' | 'green'

export type ReportStatus = 'unread' | 'read' | 'replied'

// Firestore 已經儲存的完整紀錄格式
export interface SymptomReportRecord extends SymptomReport {
  id: string
  patientId: string
  patientName: string
  riskLevel: RiskLevel
  status: ReportStatus
  createdAt: Timestamp | null
}

export function useSymptoms() {
  const { $auth, $db } = useNuxtApp()
  const { loadProfile } = useAuth()

  const isSubmitting = useState<boolean>(
    'symptom-submitting',
    () => false
  )

  const reports = useState<SymptomReportRecord[]>(
    'symptom-reports',
    () => []
  )

  const isLoadingReports = useState<boolean>(
    'symptom-reports-loading',
    () => false
  )

  const reportsError = useState<string>(
    'symptom-reports-error',
    () => ''
  )

  // 計算回報風險等級
  // 此規則為專題展示用原型，不代表臨床驗證結果。
  function calculateRisk(report: SymptomReport): RiskLevel {
    if (
      report.temperature >= 38 ||
      report.bleeding
    ) {
      return 'red'
    }

    if (
      report.pain >= 4 ||
      report.fatigue >= 4 ||
      report.nausea >= 4 ||
      report.numbness >= 4
    ) {
      return 'yellow'
    }

    return 'green'
  }

  // 驗證病人輸入資料
  function validateReport(report: SymptomReport) {
    const scores = [
      report.pain,
      report.fatigue,
      report.nausea,
      report.numbness,
    ]

    if (
      scores.some(
        score =>
          !Number.isInteger(score) ||
          score < 1 ||
          score > 5
      )
    ) {
      throw new Error('症狀分數必須介於 1 到 5。')
    }

    if (
      !Number.isFinite(report.temperature) ||
      report.temperature < 30 ||
      report.temperature > 45
    ) {
      throw new Error('請輸入合理的體溫數值。')
    }

    if (typeof report.bleeding !== 'boolean') {
      throw new Error('請完成出血狀況確認。')
    }

    if (!report.details) {
      throw new Error('症狀描述資料不完整。')
    }
  }

  // 提交症狀回報至 Firestore
  async function submitReport(report: SymptomReport) {
    if (isSubmitting.value) {
      throw new Error('資料正在提交，請稍候。')
    }

    isSubmitting.value = true

    try {
      validateReport(report)

      const user = await loadProfile()

      if (
        !$auth.currentUser ||
        !user ||
        user.role !== 'patient'
      ) {
        throw new Error('請先使用病人帳號登入。')
      }

      const riskLevel = calculateRisk(report)

      const reportData = {
        patientId: user.uid,
        patientName: user.displayName,

        pain: report.pain,
        fatigue: report.fatigue,
        nausea: report.nausea,
        numbness: report.numbness,

        temperature: report.temperature,
        bleeding: report.bleeding,

        // 舊版文字描述
        details: report.details,

        // 新版結構化症狀描述
        symptomDetails: report.symptomDetails ?? {
          pain: [],
          fatigue: [],
          nausea: [],
          numbness: [],
        },

        riskLevel,
        status: 'unread',

        createdAt: serverTimestamp(),
      }

      const docRef = await addDoc(
        collection($db, 'symptomReports'),
        reportData
      )

      await loadMyReports()

      return {
        id: docRef.id,
        riskLevel,
      }

    } finally {
      isSubmitting.value = false
    }
  }

  // 讀取目前登入病人的歷史症狀紀錄
  async function loadMyReports() {
    reportsError.value = ''

    try {
      const user = await loadProfile()

      if (
        !$auth.currentUser ||
        !user ||
        user.role !== 'patient'
      ) {
        throw new Error('請先使用病人帳號登入。')
      }

      isLoadingReports.value = true

      const reportsRef = collection($db, 'symptomReports')

      const q = query(
        reportsRef,
        where('patientId', '==', $auth.currentUser.uid),
        orderBy('createdAt', 'desc')
      )

      const snapshot = await getDocs(q)

      reports.value = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data(),
      })) as SymptomReportRecord[]

    } catch (error) {
      console.error('讀取症狀紀錄失敗：', error)

      reportsError.value =
        error instanceof Error
          ? error.message
          : '讀取健康紀錄失敗。'

    } finally {
      isLoadingReports.value = false
    }
  }

  return {
    isSubmitting,
    calculateRisk,
    submitReport,

    reports,
    isLoadingReports,
    reportsError,
    loadMyReports,
  }
}
