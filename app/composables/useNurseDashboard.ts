
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  doc,
  updateDoc,
} from 'firebase/firestore'

import type {
  RiskLevel,
  ReportStatus,
  SymptomKey,
  SymptomDetailEntry,
} from '~/composables/useSymptoms'

export interface PatientInfo {
  uid: string
  displayName: string
  email: string
  phone: string
  assignedNurseId: string | null
}

export interface SymptomReportItem {
  id: string
  patientId: string
  patientName: string
  pain: number
  fatigue: number
  nausea: number
  numbness: number
  temperature: number
  bleeding: boolean

  details: {
    pain: string
    fatigue: string
    nausea: string
    numbness: string
  }

  // 新增：每種症狀可以有多筆結構化紀錄
  symptomDetails: Record<SymptomKey, SymptomDetailEntry[]>

  riskLevel: RiskLevel
  status: ReportStatus
  createdAt: Date | null
}

export function useNurseDashboard() {
  const { $db, $auth } = useNuxtApp()

  const patients = useState<PatientInfo[]>(
    'nurse-patients',
    () => []
  )

  const reports = useState<SymptomReportItem[]>(
    'nurse-reports',
    () => []
  )

  const isLoading = useState<boolean>(
    'nurse-dashboard-loading',
    () => false
  )

  const errorMessage = useState<string>(
    'nurse-dashboard-error',
    () => ''
  )

  // 讀取指派給目前護理師的病人
  async function loadPatients() {
    const user = $auth.currentUser

    if (!user) {
      throw new Error('請先登入。')
    }

    const patientsQuery = query(
      collection($db, 'patients'),
      where('assignedNurseId', '==', user.uid)
    )

    const snapshot = await getDocs(patientsQuery)

    patients.value = snapshot.docs.map(item => {
      const data = item.data()

      return {
        uid: item.id,
        displayName: data.displayName || '未提供姓名',
        email: data.email || '',
        phone: data.phone || '',
        assignedNurseId: data.assignedNurseId || null,
      }
    })

    return patients.value
  }

  // 將 Firestore 的症狀細節轉換成安全的陣列
  function normalizeSymptomEntries(
    value: unknown
  ): SymptomDetailEntry[] {
    if (!Array.isArray(value)) {
      return []
    }

    return value
      .filter(
        (entry): entry is Record<string, unknown> =>
          typeof entry === 'object' &&
          entry !== null &&
          !Array.isArray(entry)
      )
      .map(entry => {
        const rawSelections = entry.selections

        const selections: Record<string, string[]> = {}

        if (
          typeof rawSelections === 'object' &&
          rawSelections !== null &&
          !Array.isArray(rawSelections)
        ) {
          for (const [key, values] of Object.entries(rawSelections)) {
            if (Array.isArray(values)) {
              selections[key] = values.filter(
                (value): value is string =>
                  typeof value === 'string'
              )
            }
          }
        }

        return {
          selections,
          otherDescription:
            typeof entry.otherDescription === 'string'
              ? entry.otherDescription
              : '',
        }
      })
  }

  // 讀取某位病人的症狀回報
  async function loadPatientReports(patientId: string) {
    const reportQuery = query(
      collection($db, 'symptomReports'),
      where('patientId', '==', patientId),
      orderBy('createdAt', 'desc')
    )

    const snapshot = await getDocs(reportQuery)

    return snapshot.docs.map(item => {
      const data = item.data()

      const rawSymptomDetails = data.symptomDetails || {}

      return {
        id: item.id,
        patientId: data.patientId || patientId,
        patientName: data.patientName || '未提供姓名',

        pain: Number(data.pain ?? 1),
        fatigue: Number(data.fatigue ?? 1),
        nausea: Number(data.nausea ?? 1),
        numbness: Number(data.numbness ?? 1),

        temperature: Number(data.temperature ?? 0),
        bleeding: data.bleeding === true,

        // 舊資料也能正常讀取
        details: {
          pain: data.details?.pain || '',
          fatigue: data.details?.fatigue || '',
          nausea: data.details?.nausea || '',
          numbness: data.details?.numbness || '',
        },

        // 新資料讀取結構化症狀紀錄
        // 舊資料沒有 symptomDetails 時，預設為空陣列
        symptomDetails: {
          pain: normalizeSymptomEntries(
            rawSymptomDetails.pain
          ),
          fatigue: normalizeSymptomEntries(
            rawSymptomDetails.fatigue
          ),
          nausea: normalizeSymptomEntries(
            rawSymptomDetails.nausea
          ),
          numbness: normalizeSymptomEntries(
            rawSymptomDetails.numbness
          ),
        },

        riskLevel: data.riskLevel as RiskLevel,
        status: data.status as ReportStatus,
        createdAt: data.createdAt?.toDate?.() || null,
      } satisfies SymptomReportItem
    })
  }

  // 載入整個護理師 Dashboard
  async function loadDashboard() {
    isLoading.value = true
    errorMessage.value = ''

    try {
      await loadPatients()

      const allReports: SymptomReportItem[] = []

      // 逐一讀取指派病人的回報
      for (const patient of patients.value) {
        const patientReports = await loadPatientReports(
          patient.uid
        )

        allReports.push(...patientReports)
      }

      // 依風險等級排序：紅 → 黃 → 綠
      const riskOrder: Record<RiskLevel, number> = {
        red: 0,
        yellow: 1,
        green: 2,
      }

      allReports.sort((a, b) => {
        const riskDifference =
          riskOrder[a.riskLevel] - riskOrder[b.riskLevel]

        if (riskDifference !== 0) {
          return riskDifference
        }

        const timeA = a.createdAt?.getTime() || 0
        const timeB = b.createdAt?.getTime() || 0

        return timeB - timeA
      })

      reports.value = allReports

    } catch (error) {
      console.error('護理師 Dashboard 載入失敗：', error)

      errorMessage.value =
        error instanceof Error
          ? error.message
          : '資料載入失敗，請稍後再試。'

    } finally {
      isLoading.value = false
    }
  }

  // 更新回報狀態
  async function updateReportStatus(
    reportId: string,
    status: ReportStatus
  ) {
    const reportRef = doc(
      $db,
      'symptomReports',
      reportId
    )

    await updateDoc(reportRef, {
      status,
    })

    // 更新前端畫面
    const report = reports.value.find(
      item => item.id === reportId
    )

    if (report) {
      report.status = status
    }
  }

  // 重新載入某位病人的回報
  async function refreshPatientReports(patientId: string) {
    const patientReports = await loadPatientReports(patientId)

    reports.value = [
      ...reports.value.filter(
        item => item.patientId !== patientId
      ),
      ...patientReports,
    ]

    const riskOrder: Record<RiskLevel, number> = {
      red: 0,
      yellow: 1,
      green: 2,
    }

    reports.value.sort((a, b) => {
      const riskDifference =
        riskOrder[a.riskLevel] - riskOrder[b.riskLevel]

      if (riskDifference !== 0) {
        return riskDifference
      }

      return (
        (b.createdAt?.getTime() || 0) -
        (a.createdAt?.getTime() || 0)
      )
    })
  }

  return {
    patients,
    reports,
    isLoading,
    errorMessage,
    loadPatients,
    loadPatientReports,
    loadDashboard,
    updateReportStatus,
    refreshPatientReports,
  }
}
