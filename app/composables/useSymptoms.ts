import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  query,
  where,
  orderBy,
  type Timestamp,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'

export type SymptomKey = 'pain' | 'fatigue' | 'nausea' | 'numbness'

export interface SymptomDetailEntry {
  selections: Record<string, string[]>
  otherDescription: string
}

export type AppetiteLevel = 'normal' | 'reduced' | 'poor'
export type FoodIntakeLevel = 'normal' | 'half' | 'little' | 'none'
export type StoolConsistency = 'normal' | 'soft' | 'watery' | 'hard'
export type AntiemeticEffect = 'notUsed' | 'helped' | 'notHelped' | 'unknown'
export type DailyActivityImpact = 'normal' | 'reduced' | 'needsHelp' | 'bedbound'

/**
 * 表單用的補充觀察資料。
 * 注意：為了相容目前 Firestore Rules，這些新項目會整理成文字，
 * 存入既有 additionalSymptoms.notes，不會新增 Firestore 欄位。
 */
export interface ClinicalObservation {
  hasVomiting: boolean
  hasDiarrhea: boolean
  stoolConsistency: StoolConsistency
  abdominalPain: boolean
  abdominalPainSeverity: number
  bloodyStool: boolean
  bloodInUrine: boolean
  dizziness: boolean
  darkUrine: boolean
  antiemeticTaken: boolean
  antiemeticEffect: AntiemeticEffect
  dryMouth: boolean
  tasteChange: boolean
  cough: boolean
  soreThroat: boolean
  painfulUrination: boolean
  catheterSiteRedness: boolean
  skinRash: boolean
  chestPain: boolean
  unintentionalWeightLoss: boolean
  weightKg: number | null
  dailyActivityImpact: DailyActivityImpact
  notes: string
}

/**
 * 以下 13 個欄位維持目前 Firestore symptomReports 規則使用的結構。
 * 不要直接在這個物件新增欄位，否則必須同步調整 Firestore Rules。
 */
export interface AdditionalSymptoms {
  vomitingCount: number
  diarrheaCount: number
  constipation: boolean
  mouthSores: boolean
  swallowingDifficulty: boolean
  chills: boolean
  shortnessOfBreath: boolean
  appetite: AppetiteLevel
  foodIntake: FoodIntakeLevel
  fluidIntakeMl: number
  urineReduced: boolean
  bruising: boolean
  notes: string
}

export interface SymptomReport {
  pain: number
  fatigue: number
  nausea: number
  numbness: number
  temperature: number
  bleeding: boolean
  details: {
    pain?: string
    fatigue?: string
    nausea?: string
    numbness?: string
  }
  symptomDetails?: Record<SymptomKey, SymptomDetailEntry[]>
  additionalSymptoms: AdditionalSymptoms
  /** 僅供提交時風險評估與組成備註，不會作為新欄位寫入 Firestore。 */
  clinicalObservations?: ClinicalObservation
}

export type RiskLevel = 'red' | 'yellow' | 'green'
export type ReportStatus =
  | 'unread'
  | 'read'
  | 'replied'
  | 'processed'

export interface SymptomReportRecord extends Omit<SymptomReport, 'clinicalObservations'> {
  id: string
  patientId: string
  patientName: string
  riskLevel: RiskLevel
  status: ReportStatus
  createdAt: Timestamp | null
}

const DEFAULT_ADDITIONAL_SYMPTOMS: AdditionalSymptoms = {
  vomitingCount: 0,
  diarrheaCount: 0,
  constipation: false,
  mouthSores: false,
  swallowingDifficulty: false,
  chills: false,
  shortnessOfBreath: false,
  appetite: 'normal',
  foodIntake: 'normal',
  fluidIntakeMl: 0,
  urineReduced: false,
  bruising: false,
  notes: '',
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function buildClinicalSummary(
  observation: ClinicalObservation | undefined,
  existingNotes: string,
  additional?: Pick<
    AdditionalSymptoms,
    'vomitingCount' | 'diarrheaCount' | 'bruising'
  >,
): string {
  if (!observation) return existingNotes.trim()

  const items: string[] = []
  if (additional?.bruising) {
    items.push('不明原因瘀青或紫斑：有')
  }

  if (observation.hasVomiting) {
    items.push(`嘔吐：${additional?.vomitingCount ?? 0} 次`)
    if (observation.antiemeticTaken) {
      const effectLabels: Record<AntiemeticEffect, string> = {
        notUsed: '未使用',
        helped: '有改善',
        notHelped: '未改善',
        unknown: '不確定',
      }
      items.push(`止吐藥：已使用，${effectLabels[observation.antiemeticEffect]}`)
    } else {
      items.push('止吐藥：未使用')
    }
  }

  if (observation.hasDiarrhea) {
    const stoolLabels: Record<StoolConsistency, string> = {
      normal: '一般',
      soft: '偏軟',
      watery: '水樣',
      hard: '偏硬',
    }
    items.push(`腹瀉：${additional?.diarrheaCount ?? 0} 次，糞便${stoolLabels[observation.stoolConsistency]}`)
  }
  if (observation.abdominalPain) {
    items.push(`腹痛：有，程度 ${observation.abdominalPainSeverity}/10`)
  }
  if (observation.bloodyStool) items.push('血便：有')
  if (observation.bloodInUrine) items.push('血尿：有')
  if (observation.dizziness) items.push('頭暈：有')
  if (observation.darkUrine) items.push('尿液顏色較深：有')
  if (observation.dryMouth) items.push('口乾：有')
  if (observation.tasteChange) items.push('味覺改變：有')
  if (observation.cough) items.push('咳嗽：有')
  if (observation.soreThroat) items.push('喉嚨痛：有')
  if (observation.painfulUrination) items.push('排尿疼痛：有')
  if (observation.catheterSiteRedness) items.push('導管／注射部位紅腫：有')
  if (observation.skinRash) items.push('皮膚紅疹：有')
  if (observation.chestPain) items.push('胸痛：有')
  if (observation.unintentionalWeightLoss) items.push('非預期體重下降：病人自述有')
  if (observation.weightKg !== null) items.push(`今日體重：${observation.weightKg} kg`)

  const activityLabels: Record<DailyActivityImpact, string> = {
    normal: '日常活動大致正常',
    reduced: '活動量減少',
    needsHelp: '部分日常活動需要協助',
    bedbound: '大多時間臥床',
  }
  if (observation.dailyActivityImpact !== 'normal') {
    items.push(`日常活動：${activityLabels[observation.dailyActivityImpact]}`)
  }

  const priorityItems: string[] = []
  if (additional?.bruising) {
    priorityItems.push('不明原因瘀青或紫斑（出血傾向）')
  }
  if (observation.unintentionalWeightLoss) priorityItems.push('非預期體重下降')
  if (observation.chestPain) priorityItems.push('胸痛')
  if (observation.cough || observation.soreThroat || observation.painfulUrination || observation.catheterSiteRedness || observation.skinRash) priorityItems.push('感染相關症狀')
  if (observation.dizziness || observation.darkUrine) priorityItems.push('可能脫水相關症狀')
  if (observation.antiemeticTaken && observation.antiemeticEffect === 'notHelped') priorityItems.push('止吐藥使用後仍未改善')
  if (observation.dailyActivityImpact === 'needsHelp' || observation.dailyActivityImpact === 'bedbound') priorityItems.push('日常活動能力明顯下降')

  const parts: string[] = []
  if (priorityItems.length > 0) parts.push(`【護理師請優先檢視】${priorityItems.join('、')}`)
  if (items.length > 0) parts.push(`【其他症狀觀察】${items.join('；')}`)
  if (observation.notes.trim()) parts.push(`【病人補充】${observation.notes.trim()}`)
  if (existingNotes.trim()) parts.push(existingNotes.trim())

  return parts.join('\n')
}

export function useSymptoms() {
  const { $auth, $db } = useNuxtApp()
  const { loadProfile } = useAuth()

  const isSubmitting = useState<boolean>('symptom-submitting', () => false)
  const reports = useState<SymptomReportRecord[]>('symptom-reports', () => [])
  const isLoadingReports = useState<boolean>('symptom-reports-loading', () => false)
  const reportsError = useState<string>('symptom-reports-error', () => '')

  /**
   * 風險條件維持與目前 Firestore Rules 一致：
   * red：體溫 >= 38°C 或出血；yellow：原有症狀分數／症狀欄位達提醒條件。
   * 新增的觀察內容會存入備註供護理人員閱讀；若要讓它們也自動改變紅黃綠，
   * 必須同步調整 Firestore Rules 與護理端風險邏輯，不能只改前端。
   */

  /**
   * 紅燈：所有會觸發緊急警報的條件。
   * 黃燈：需要進一步關注的症狀。
   * 綠燈：未符合紅燈或黃燈條件。
   *
   * 呼吸困難與胸痛也納入紅燈，確保病人端警報、
   * Firestore 儲存的 riskLevel，以及護理師端風險顯示一致。
   */
  function calculateRisk(report: SymptomReport): RiskLevel {
    const extra = report.additionalSymptoms
    const observation = report.clinicalObservations

    // 紅色：任何緊急警報條件都判定為紅燈
    if (
      report.temperature >= 38 ||
      report.bleeding ||
      extra.bruising ||
      extra.shortnessOfBreath ||
      observation?.chestPain === true
    ) {
      return 'red'
    }

    // 黃色：需要進一步關注的症狀
    if (
      report.pain >= 4 ||
      report.fatigue >= 4 ||
      report.nausea >= 4 ||
      report.numbness >= 4 ||
      extra.vomitingCount >= 3 ||
      extra.diarrheaCount >= 3 ||
      extra.swallowingDifficulty ||
      extra.chills ||
      extra.urineReduced ||
      extra.foodIntake === 'none'
    ) {
      return 'yellow'
    }

    return 'green'
  }


  function validateReport(report: SymptomReport) {
    const scores = [report.pain, report.fatigue, report.nausea, report.numbness]

    if (scores.some(score => !Number.isInteger(score) || score < 1 || score > 5)) {
      throw new Error('症狀分數必須介於 1 到 5。')
    }

    if (
      !Number.isFinite(report.temperature) ||
      report.temperature < 30 ||
      report.temperature > 45
    ) {
      throw new Error('請輸入合理的體溫數值。')
    }

    if (!isBoolean(report.bleeding)) {
      throw new Error('請完成出血狀況確認。')
    }

    if (!report.details || !report.additionalSymptoms) {
      throw new Error('健康回報資料不完整，請重新確認。')
    }

    const extra = report.additionalSymptoms
    const counts = [extra.vomitingCount, extra.diarrheaCount]

    if (counts.some(count => !Number.isInteger(count) || count < 0 || count > 20)) {
      throw new Error('嘔吐及腹瀉次數請輸入 0 至 20 的整數。')
    }

    if (
      !Number.isInteger(extra.fluidIntakeMl) ||
      extra.fluidIntakeMl < 0 ||
      extra.fluidIntakeMl > 10000
    ) {
      throw new Error('飲水量請輸入 0 至 10000 毫升。')
    }

    if (
      !['normal', 'reduced', 'poor'].includes(extra.appetite) ||
      !['normal', 'half', 'little', 'none'].includes(extra.foodIntake)
    ) {
      throw new Error('請確認食慾及進食量選項。')
    }

    const booleanFields = [
      extra.constipation,
      extra.mouthSores,
      extra.swallowingDifficulty,
      extra.chills,
      extra.shortnessOfBreath,
      extra.urineReduced,
      extra.bruising,
    ]

    if (booleanFields.some(value => !isBoolean(value))) {
      throw new Error('請確認所有健康狀況選項。')
    }

    if (typeof extra.notes !== 'string') {
      throw new Error('其他補充資料格式不正確。')
    }

    const observation = report.clinicalObservations
    if (observation) {
      const observationBooleans = [
        observation.hasVomiting,
        observation.hasDiarrhea,
        observation.abdominalPain,
        observation.bloodyStool,
        observation.bloodInUrine,
        observation.dizziness,
        observation.darkUrine,
        observation.antiemeticTaken,
        observation.dryMouth,
        observation.tasteChange,
        observation.cough,
        observation.soreThroat,
        observation.painfulUrination,
        observation.catheterSiteRedness,
        observation.skinRash,
        observation.chestPain,
        observation.unintentionalWeightLoss,
      ]

      if (observationBooleans.some(value => !isBoolean(value))) {
        throw new Error('請重新確認其他身體狀況的勾選項目。')
      }

      if (
        !Number.isInteger(observation.abdominalPainSeverity) ||
        observation.abdominalPainSeverity < 0 ||
        observation.abdominalPainSeverity > 10
      ) {
        throw new Error('腹痛程度請輸入 0 到 10。')
      }

      if (
        !['normal', 'soft', 'watery', 'hard'].includes(observation.stoolConsistency) ||
        !['notUsed', 'helped', 'notHelped', 'unknown'].includes(observation.antiemeticEffect) ||
        !['normal', 'reduced', 'needsHelp', 'bedbound'].includes(observation.dailyActivityImpact)
      ) {
        throw new Error('請確認排便、止吐藥及日常活動選項。')
      }

      if (
        observation.weightKg !== null &&
        (!Number.isFinite(observation.weightKg) || observation.weightKg <= 0 || observation.weightKg > 500)
      ) {
        throw new Error('體重請輸入合理的公斤數，或留空。')
      }

      if (typeof observation.notes !== 'string' || observation.notes.length > 500) {
        throw new Error('其他補充最多 500 個字。')
      }

      if (observation.hasVomiting && extra.vomitingCount < 1) {
        throw new Error('請填寫今天的嘔吐次數。')
      }

      if (observation.hasDiarrhea && extra.diarrheaCount < 1) {
        throw new Error('請填寫今天的腹瀉次數。')
      }
    }

    const storedNotes = buildClinicalSummary(observation, extra.notes, extra)
    if (storedNotes.length > 1000) {
      throw new Error('自動整理的症狀摘要與補充文字過長，請縮短其他補充內容。')
    }
  }

  async function submitReport(report: SymptomReport) {
    if (isSubmitting.value) {
      throw new Error('資料正在提交，請稍候。')
    }

    isSubmitting.value = true

    try {
      // 不明原因瘀青也併入既有出血欄位，
      // 確保風險計算與 Firestore 儲存使用相同結果。
      const reportToSave: SymptomReport = {
        ...report,
        bleeding: report.bleeding || report.additionalSymptoms.bruising,
      }

      validateReport(reportToSave)

      const user = await loadProfile()

      if (!$auth.currentUser || !user || user.role !== 'patient') {
        throw new Error('請先使用病人帳號登入。')
      }

      const riskLevel = calculateRisk(reportToSave)

      const storedNotes = buildClinicalSummary(
        reportToSave.clinicalObservations,
        reportToSave.additionalSymptoms.notes,
        reportToSave.additionalSymptoms,
      )

      // 沿用原本 Firestore 欄位，不新增 clinicalObservations 欄位。
      const reportData = {
        patientId: user.uid,
        patientName: user.displayName,

        pain: reportToSave.pain,
        fatigue: reportToSave.fatigue,
        nausea: reportToSave.nausea,
        numbness: reportToSave.numbness,

        temperature: reportToSave.temperature,
        bleeding: reportToSave.bleeding,

        details: reportToSave.details,

        symptomDetails: reportToSave.symptomDetails ?? {
          pain: [],
          fatigue: [],
          nausea: [],
          numbness: [],
        },

        additionalSymptoms: {
          ...reportToSave.additionalSymptoms,
          notes: storedNotes,
        },

        riskLevel,
        status: 'unread',
        createdAt: serverTimestamp(),
      }

      const docRef = await addDoc(
        collection($db, 'symptomReports'),
        reportData,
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

  async function loadMyReports() {
    reportsError.value = ''

    try {
      const user = await loadProfile()
      if (!$auth.currentUser || !user || user.role !== 'patient') {
        throw new Error('請先使用病人帳號登入。')
      }

      isLoadingReports.value = true

      const q = query(
        collection($db, 'symptomReports'),
        where('patientId', '==', $auth.currentUser.uid),
        orderBy('createdAt', 'desc'),
      )

      const snapshot = await getDocs(q)
      reports.value = snapshot.docs.map((item: QueryDocumentSnapshot) => {
        const data = item.data()
        const oldAdditional = data.additionalSymptoms ?? {}

        return {
          id: item.id,
          ...data,
          details: data.details ?? {},
          symptomDetails: data.symptomDetails ?? {
            pain: [],
            fatigue: [],
            nausea: [],
            numbness: [],
          },
          additionalSymptoms: {
            ...DEFAULT_ADDITIONAL_SYMPTOMS,
            ...oldAdditional,
          },
        }
      }) as SymptomReportRecord[]
    } catch (error) {
      console.error('讀取症狀紀錄失敗：', error)
      reportsError.value = error instanceof Error ? error.message : '讀取健康紀錄失敗。'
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
