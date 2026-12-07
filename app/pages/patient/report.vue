<script setup lang="ts">
import { computed, ref } from 'vue'
import type {
  SymptomKey,
  SymptomDetailEntry,
  ClinicalObservation,
  StoolConsistency,
  AntiemeticEffect,
  DailyActivityImpact,
} from '~/composables/useSymptoms'

definePageMeta({ middleware: 'auth' })

const { profile } = useAuth()
const { submitReport, isSubmitting } = useSymptoms()

const scores = ref<Record<SymptomKey, number>>({
  pain: 1,
  fatigue: 1,
  nausea: 1,
  numbness: 1,
})

const temperature = ref(36.5)
const bleeding = ref(false)

// 維持現有 Firestore Rules 所使用的 13 個 additionalSymptoms 欄位。
const additionalSymptoms = ref({
  vomitingCount: 0,
  diarrheaCount: 0,
  constipation: false,
  mouthSores: false,
  swallowingDifficulty: false,
  chills: false,
  shortnessOfBreath: false,
  appetite: 'normal' as 'normal' | 'reduced' | 'poor',
  foodIntake: 'normal' as 'normal' | 'half' | 'little' | 'none',
  fluidIntakeMl: 1500,
  urineReduced: false,
  bruising: false,
  notes: '',
})

// 新增的細節觀察會由 useSymptoms 整理為 additionalSymptoms.notes，
// 不會新增 Firestore 欄位，因此不會改變目前資料庫文件結構。
const clinicalObservations = ref<ClinicalObservation>({
  hasVomiting: false,
  hasDiarrhea: false,
  stoolConsistency: 'normal',
  abdominalPain: false,
  abdominalPainSeverity: 0,
  bloodyStool: false,
  bloodInUrine: false,
  dizziness: false,
  darkUrine: false,
  antiemeticTaken: false,
  antiemeticEffect: 'notUsed',
  dryMouth: false,
  tasteChange: false,
  cough: false,
  soreThroat: false,
  painfulUrination: false,
  catheterSiteRedness: false,
  skinRash: false,
  chestPain: false,
  unintentionalWeightLoss: false,
  weightKg: null,
  dailyActivityImpact: 'normal',
  notes: '',
})

const symptomTypes: SymptomKey[] = ['pain', 'fatigue', 'nausea', 'numbness']

const symptomConfigs: Record<SymptomKey, {
  title: string
  question: string
  categories: { key: string; title: string; options: string[] }[]
}> = {
  pain: {
    title: '疼痛',
    question: '今天身體疼痛或不舒服的程度。',
    categories: [
      { key: 'location', title: '疼痛部位', options: ['頭部', '胸部', '腹部', '背部', '腰部', '左手', '右手', '左腳', '右腳', '關節', '其他部位'] },
      { key: 'feeling', title: '疼痛感覺', options: ['痠痛', '刺痛', '脹痛', '抽痛', '灼熱感', '悶痛'] },
      { key: 'timing', title: '什麼時候比較明顯？', options: ['持續疼痛', '偶爾疼痛', '活動時疼痛', '休息時疼痛', '晚上比較痛'] },
      { key: 'impact', title: '對生活的影響', options: ['影響睡眠', '走路不舒服', '吃飯不舒服', '影響日常活動'] },
    ],
  },
  fatigue: {
    title: '疲倦',
    question: '今天是否感到疲累、無力或精神不佳？',
    categories: [
      { key: 'feeling', title: '身體感覺', options: ['很累', '沒有精神', '身體沉重', '容易疲倦', '全身無力'] },
      { key: 'impact', title: '對活動的影響', options: ['走一小段就累', '上下樓梯困難', '洗澡很累', '做家事困難', '無法久站', '需要他人協助'] },
      { key: 'rest', title: '休息後的情況', options: ['休息後有改善', '休息後仍然很累', '睡覺也沒有恢復'] },
      { key: 'timing', title: '發生情況', options: ['早上比較累', '下午比較累', '晚上比較累', '整天都很累'] },
    ],
  },
  nausea: {
    title: '噁心',
    question: '今天是否有噁心、反胃或想吐的感覺？',
    categories: [
      { key: 'feeling', title: '不舒服的感覺', options: ['一直想吐', '胃悶悶的', '胃不舒服', '反胃', '聞到味道想吐'] },
      { key: 'timing', title: '什麼時候容易發生？', options: ['吃飯時', '吃完飯後', '早上', '晚上', '聞到食物時', '突然發生'] },
      { key: 'eating', title: '對飲食的影響', options: ['吃不下', '喝水也不舒服', '食量變少', '只能吃少量'] },
      { key: 'vomiting', title: '嘔吐情況', options: ['有吐出來', '只有乾嘔', '沒有嘔吐'] },
    ],
  },
  numbness: {
    title: '手腳麻木',
    question: '今天手部或腳部是否有麻木、刺痛或感覺遲鈍？',
    categories: [
      { key: 'location', title: '麻木部位', options: ['左手', '右手', '左腳', '右腳', '雙手', '雙腳', '手指', '腳趾'] },
      { key: 'feeling', title: '感覺如何？', options: ['麻麻的', '刺刺的', '像電流', '感覺遲鈍', '灼熱感', '沒有感覺'] },
      { key: 'impact', title: '對活動的影響', options: ['難以出力', '走路不穩', '拿東西容易掉', '扣鈕扣困難', '影響走路', '沒有影響活動'] },
      { key: 'timing', title: '發生情況', options: ['持續存在', '偶爾出現', '晚上比較明顯', '活動時較明顯'] },
    ],
  },
}

const scoreOptions = [
  { value: 1, emoji: '😊', label: '幾乎沒有' },
  { value: 2, emoji: '🙂', label: '輕微' },
  { value: 3, emoji: '😐', label: '中等' },
  { value: 4, emoji: '😣', label: '嚴重' },
  { value: 5, emoji: '😭', label: '非常嚴重' },
]

const symptomEntries = ref<Record<SymptomKey, SymptomDetailEntry[]>>({
  pain: [],
  fatigue: [],
  nausea: [],
  numbness: [],
})
const errorMessage = ref('')
const successMessage = ref('')
const submitted = ref(false)

// 只有成功送出且護理師端判定為紅燈時，才顯示緊急警報
const submittedRiskLevel = ref<'red' | 'yellow' | 'green' | null>(null)
const showCriticalAlert = ref(false)

// 出血證據：一般出血、血便、血尿，以及不明原因瘀青或紫斑
const hasBleedingEvidence = computed(() => {
  return (
    bleeding.value ||
    clinicalObservations.value.bloodyStool ||
    clinicalObservations.value.bloodInUrine ||
    additionalSymptoms.value.bruising
  )
})

// 紅色緊急警示：體溫達 38°C 或以上，或有出血傾向
const hasCriticalWarning = computed(() => {
  return temperature.value >= 38 || hasBleedingEvidence.value
})

// 呼吸困難或胸痛：另外顯示緊急警示
const hasBreathingWarning = computed(() => {
  return (
    additionalSymptoms.value.shortnessOfBreath ||
    clinicalObservations.value.chestPain
  )
})

// 感染相關症狀
const hasInfectionWarning = computed(() => {
  return (
    temperature.value >= 38 ||
    additionalSymptoms.value.chills ||
    additionalSymptoms.value.mouthSores ||
    clinicalObservations.value.cough ||
    clinicalObservations.value.soreThroat ||
    clinicalObservations.value.painfulUrination ||
    clinicalObservations.value.catheterSiteRedness ||
    clinicalObservations.value.skinRash
  )
})

// 脫水相關症狀
const hasDehydrationWarning = computed(() => {
  return (
    additionalSymptoms.value.urineReduced ||
    additionalSymptoms.value.vomitingCount >= 3 ||
    additionalSymptoms.value.diarrheaCount >= 3 ||
    clinicalObservations.value.darkUrine ||
    clinicalObservations.value.dizziness ||
    clinicalObservations.value.dryMouth
  )
})

// 嚴重腹痛：腹痛程度達 7/10
const hasSevereAbdominalWarning = computed(() => {
  return (
    clinicalObservations.value.abdominalPain &&
    clinicalObservations.value.abdominalPainSeverity >= 7
  )
})

// 營養攝取或體重變化
const hasNutritionWarning = computed(() => {
  return (
    additionalSymptoms.value.appetite === 'poor' ||
    additionalSymptoms.value.foodIntake === 'little' ||
    additionalSymptoms.value.foodIntake === 'none' ||
    clinicalObservations.value.unintentionalWeightLoss
  )
})

// 止吐藥使用後仍未改善
const hasTreatmentFailureWarning = computed(() => {
  return (
    clinicalObservations.value.antiemeticTaken &&
    clinicalObservations.value.antiemeticEffect === 'notHelped'
  )
})

// 日常活動能力明顯下降
const hasActivityDeclineWarning = computed(() => {
  return (
    clinicalObservations.value.dailyActivityImpact === 'needsHelp' ||
    clinicalObservations.value.dailyActivityImpact === 'bedbound'
  )
})

// 一般需要進一步關注的症狀
const hasClinicalAttentionWarning = computed(() => {
  return (
    hasInfectionWarning.value ||
    hasDehydrationWarning.value ||
    hasSevereAbdominalWarning.value ||
    hasNutritionWarning.value ||
    hasTreatmentFailureWarning.value ||
    hasActivityDeclineWarning.value
  )
})

function createEmptyEntry(): SymptomDetailEntry {
  return { selections: {}, otherDescription: '' }
}

function setScore(type: SymptomKey, score: number) {
  scores.value[type] = score
}

function showSymptomDetail(type: SymptomKey) {
  return scores.value[type] >= 2
}

function addEntry(type: SymptomKey) {
  symptomEntries.value[type].push(createEmptyEntry())
}

function removeEntry(type: SymptomKey, index: number) {
  symptomEntries.value[type].splice(index, 1)
}

function toggleOption(type: SymptomKey, index: number, categoryKey: string, option: string) {
  const entry = symptomEntries.value[type][index]
  if (!entry) return

  const selected = entry.selections[categoryKey] ?? []
  if (!entry.selections[categoryKey]) entry.selections[categoryKey] = selected

  const optionIndex = selected.indexOf(option)
  if (optionIndex >= 0) selected.splice(optionIndex, 1)
  else selected.push(option)
}

function isSelected(type: SymptomKey, index: number, categoryKey: string, option: string) {
  return symptomEntries.value[type][index]?.selections[categoryKey]?.includes(option) ?? false
}

function buildDescription(type: SymptomKey): string {
  return symptomEntries.value[type]
    .map((entry, index) => {
      const parts: string[] = []
      for (const category of symptomConfigs[type].categories) {
        const selected = entry.selections[category.key] || []
        if (selected.length > 0) parts.push(...selected)
      }
      const other = entry.otherDescription.trim()
      if (other) parts.push(`其他：${other}`)
      return parts.length > 0 ? `情況 ${index + 1}：${parts.join('、')}` : ''
    })
    .filter(Boolean)
    .join('；')
}

function hasEntryContent(entry: SymptomDetailEntry) {
  const hasSelected = Object.values(entry.selections).some(options => options.length > 0)
  return hasSelected || entry.otherDescription.trim().length > 0
}

function handleVomitingToggle() {
  if (!clinicalObservations.value.hasVomiting) {
    additionalSymptoms.value.vomitingCount = 0
    additionalSymptoms.value.notes = additionalSymptoms.value.notes.trim()
    clinicalObservations.value.antiemeticTaken = false
    clinicalObservations.value.antiemeticEffect = 'notUsed'
  }
}

function handleAntiemeticToggle() {
  if (clinicalObservations.value.antiemeticTaken && clinicalObservations.value.antiemeticEffect === 'notUsed') {
    clinicalObservations.value.antiemeticEffect = 'unknown'
  } else if (!clinicalObservations.value.antiemeticTaken) {
    clinicalObservations.value.antiemeticEffect = 'notUsed'
  }
}

function handleDiarrheaToggle() {
  if (!clinicalObservations.value.hasDiarrhea) {
    additionalSymptoms.value.diarrheaCount = 0
    clinicalObservations.value.stoolConsistency = 'normal'
    clinicalObservations.value.abdominalPain = false
    clinicalObservations.value.abdominalPainSeverity = 0
    clinicalObservations.value.bloodyStool = false
  }
}

function handleMouthSoresToggle() {
  if (!additionalSymptoms.value.mouthSores) {
    clinicalObservations.value.dryMouth = false
    clinicalObservations.value.tasteChange = false
  }
}

function handleSubmit() {
  errorMessage.value = ''
  successMessage.value = ''

  void submitForm()
}

async function submitForm() {
  try {
    if (!Number.isFinite(temperature.value) || temperature.value < 30 || temperature.value > 45) {
      throw new Error('請輸入正確的體溫，例如 36.5。')
    }

    if (!Number.isInteger(additionalSymptoms.value.vomitingCount) || additionalSymptoms.value.vomitingCount < 0 || additionalSymptoms.value.vomitingCount > 20) {
      throw new Error('嘔吐次數請輸入 0～20 之間的整數。')
    }

    if (!Number.isInteger(additionalSymptoms.value.diarrheaCount) || additionalSymptoms.value.diarrheaCount < 0 || additionalSymptoms.value.diarrheaCount > 20) {
      throw new Error('腹瀉次數請輸入 0～20 之間的整數。')
    }

    if (!Number.isInteger(additionalSymptoms.value.fluidIntakeMl) || additionalSymptoms.value.fluidIntakeMl < 0 || additionalSymptoms.value.fluidIntakeMl > 10000) {
      throw new Error('飲水量請輸入 0～10000 毫升之間的整數。')
    }

    if (clinicalObservations.value.hasVomiting && additionalSymptoms.value.vomitingCount < 1) {
      throw new Error('您勾選了今天有嘔吐，請填寫嘔吐次數。')
    }

    if (clinicalObservations.value.hasDiarrhea && additionalSymptoms.value.diarrheaCount < 1) {
      throw new Error('您勾選了今天有腹瀉，請填寫腹瀉次數。')
    }

    // v-model.number 在清空數字欄位時可能產生空字串，將空值正規化為 null。
    if ((clinicalObservations.value.weightKg as unknown) === '') {
      clinicalObservations.value.weightKg = null
    }

    if (clinicalObservations.value.weightKg !== null && (!Number.isFinite(clinicalObservations.value.weightKg) || clinicalObservations.value.weightKg <= 0 || clinicalObservations.value.weightKg > 500)) {
      throw new Error('體重請輸入合理的公斤數，或留空。')
    }

    if (clinicalObservations.value.notes.length > 500) {
      throw new Error('其他補充最多 500 個字。')
    }

    for (const type of symptomTypes) {
      const hasEmptyEntry = symptomEntries.value[type].some(entry => !hasEntryContent(entry))
      if (hasEmptyEntry) {
        throw new Error(`請完成${symptomConfigs[type].title}的補充描述，或刪除空白項目。`)
      }
    }

    // 血便或血尿也併入既有「出血」欄位，讓原有紅色警示與規則可以辨識。
    const bleedingValue = hasBleedingEvidence.value

    const result = await submitReport({
      pain: scores.value.pain,
      fatigue: scores.value.fatigue,
      nausea: scores.value.nausea,
      numbness: scores.value.numbness,
      temperature: temperature.value,
      bleeding: bleedingValue,
      details: {
        pain: buildDescription('pain'),
        fatigue: buildDescription('fatigue'),
        nausea: buildDescription('nausea'),
        numbness: buildDescription('numbness'),
      },
      symptomDetails: {
        pain: symptomEntries.value.pain,
        fatigue: symptomEntries.value.fatigue,
        nausea: symptomEntries.value.nausea,
        numbness: symptomEntries.value.numbness,
      },
      additionalSymptoms: { ...additionalSymptoms.value },
      clinicalObservations: { ...clinicalObservations.value },
    })
    // 儲存成功後，才取得護理師端相同的風險判斷結果
    submitted.value = true
    submittedRiskLevel.value = result.riskLevel

    // 只有紅燈才跳出全螢幕緊急警報
    showCriticalAlert.value = result.riskLevel === 'red'
    if (result.riskLevel === 'red') {
      successMessage.value =
        '您的健康回報已成功送出，但您填寫的發燒或出血傾向需要立即處理。請立即聯絡治療團隊，並依照個人緊急照護指示就醫。若無法聯絡治療團隊，請前往急診。請勿等待 App 或護理師訊息回覆。'

    } else if (hasBreathingWarning.value) {
      successMessage.value =
        '您的健康回報已送出。您回報的呼吸困難或胸痛屬於緊急警訊，請立即尋求緊急醫療協助，不要等待 App 或護理師回覆。'

    } else if (result.riskLevel === 'yellow' || hasClinicalAttentionWarning.value) {
      successMessage.value =
        '辛苦了，您的健康紀錄已成功送出。照護團隊可以查看您提供的症狀、飲食及身體變化資料。請持續留意不適情形，並依照治療團隊指示適時聯絡。'

    } else {
      successMessage.value =
        '辛苦了，今天的健康回報已完成。謝謝您花時間照顧自己，請繼續依照醫療團隊的建議休息、飲食與補充水分。'
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '提交失敗，請稍後再試。'
  }
}

function goHome() {
  navigateTo('/patient')
}
</script>

<template>

  <main class="report-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">PATIENT HEALTH DIARY</p>
        <h1>今日健康回報</h1>
        <p class="subtitle">每天花幾分鐘告訴我們您的身體狀況，讓照護團隊更了解您。</p>
      </div>
      <NuxtLink to="/patient" class="back-link">返回首頁</NuxtLink>
    </header>
    <section v-if="!submitted" class="report-container">
      <div class="welcome-card">
        <div class="welcome-icon">♡</div>
        <div>
          <h2>{{ profile?.displayName || '親愛的病人' }}，您好</h2>
          <p>不用寫很多文字，依照今天的實際感受選擇即可。</p>
        </div>
      </div>

      <section class="form-section">
        <div class="section-heading">
          <span class="section-number">01</span>
          <div>
            <h2>先確認安全狀況</h2>
            <p>這幾項請優先確認；若出現警示，請依醫療團隊指示處理。</p>
          </div>
        </div>

        <div class="safety-card">
          <label for="temperature" class="field-label">今天測量的體溫</label>
          <div class="temperature-input">
            <input id="temperature" v-model.number="temperature" type="number" min="30" max="45" step="0.1"
              inputmode="decimal" />
            <span>°C</span>
          </div>
          <p class="hint">請使用體溫計測量並填入數值。若治療團隊提供不同的發燒門檻，請遵照個人指示。</p>

          <label class="check-row important-check">
            <input v-model="bleeding" type="checkbox" />
            <span>今天有出血情況（如鼻血、牙齦出血或其他不明出血）</span>
          </label>

          <div class="quick-symptom-grid">
            <label class="check-row"><input v-model="additionalSymptoms.chills"
                type="checkbox" /><span>畏寒或發抖</span></label>
            <label class="check-row"><input v-model="clinicalObservations.cough"
                type="checkbox" /><span>咳嗽</span></label>
            <label class="check-row"><input v-model="clinicalObservations.soreThroat"
                type="checkbox" /><span>喉嚨痛</span></label>
            <label class="check-row"><input v-model="clinicalObservations.painfulUrination"
                type="checkbox" /><span>排尿疼痛</span></label>
            <label class="check-row"><input v-model="clinicalObservations.catheterSiteRedness"
                type="checkbox" /><span>導管或注射部位紅腫</span></label>
            <label class="check-row"><input v-model="clinicalObservations.skinRash"
                type="checkbox" /><span>新出現皮膚紅疹</span></label>
            <label class="check-row"><input v-model="additionalSymptoms.bruising"
                type="checkbox" /><span>不明原因瘀青或紫斑</span></label>
          </div>
        </div>


        <div v-if="hasBreathingWarning" class="warning-card critical-warning" role="alert" aria-live="assertive">
          <strong>⛔ 緊急症狀警示：呼吸或胸部異常</strong>

          <p v-if="additionalSymptoms.shortnessOfBreath">
            您回報有呼吸困難或喘不過氣的情形。
            請立即尋求緊急醫療協助。
          </p>

          <p v-if="clinicalObservations.chestPain">
            您回報有胸痛或胸口壓迫感。
            請立即尋求緊急醫療協助。
          </p>

          <p>
            請勿等待 App 或護理師訊息回覆。
            若症狀嚴重或正在惡化，請立即前往急診或尋求緊急救援。
          </p>
        </div>

        <div v-if="hasInfectionWarning && !hasCriticalWarning" class="warning-card attention-warning" role="alert">
          <strong>感染相關症狀提醒</strong>
          <p>您勾選了畏寒或其他感染相關症狀。化療期間感染可能快速惡化，請依照治療團隊提供的聯絡指示儘速聯絡，不要只等待 App 回覆。</p>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <span class="section-number">02</span>
          <div>
            <h2>今天的主要症狀</h2>
            <p>選擇最接近今天的感受；分數較高時才會出現補充問題。</p>
          </div>
        </div>

        <div v-for="type in symptomTypes" :key="type" class="symptom-card">
          <div class="symptom-title">
            <strong>{{ symptomConfigs[type].title }}程度</strong>
            <span class="score-value">{{ scores[type] }} / 5</span>
          </div>
          <p class="symptom-description">{{ symptomConfigs[type].question }}</p>

          <div class="score-list" role="group" :aria-label="`${symptomConfigs[type].title}程度`">
            <button v-for="option in scoreOptions" :key="option.value" type="button" class="score-button"
              :class="{ active: scores[type] === option.value }" :aria-pressed="scores[type] === option.value"
              :aria-label="`${option.value}分，${option.label}`" @click="setScore(type, option.value)">
              <span class="score-emoji">{{ option.emoji }}</span>
              <strong>{{ option.value }}</strong>
              <small>{{ option.label }}</small>
            </button>
          </div>

          <div v-if="showSymptomDetail(type)" class="detail-box">
            <div class="detail-heading">
              <strong>想再了解一點點</strong>
              <p>點選符合的選項即可複選，不需要寫完整句子。</p>
            </div>

            <div v-if="symptomEntries[type].length === 0" class="empty-entry-hint">
              尚未新增補充內容。若想讓護理師更了解，可以新增一筆描述。
            </div>

            <div v-for="(entry, index) in symptomEntries[type]" :key="index" class="entry-card">
              <div class="entry-title">
                <strong>補充 {{ index + 1 }}</strong>
                <button type="button" class="delete-entry" @click="removeEntry(type, index)">刪除</button>
              </div>

              <div v-for="category in symptomConfigs[type].categories" :key="category.key" class="option-group">
                <p class="option-title">{{ category.title }}</p>
                <div class="option-list">
                  <button v-for="option in category.options" :key="option" type="button" class="option-button"
                    :class="{ selected: isSelected(type, index, category.key, option) }"
                    :aria-pressed="isSelected(type, index, category.key, option)"
                    @click="toggleOption(type, index, category.key, option)">
                    {{ isSelected(type, index, category.key, option) ? '✓ ' : '' }}{{ option }}
                  </button>
                </div>
              </div>

              <label class="field-label">其他補充（選填）</label>
              <textarea v-model="entry.otherDescription" class="small-textarea" maxlength="200"
                placeholder="沒有符合的選項再簡單補充即可。" />
            </div>

            <button type="button" class="add-entry-button" @click="addEntry(type)">＋ 新增補充描述</button>
          </div>
        </div>

        <div class="score-guide">
          <strong>分數怎麼選？</strong>
          <p>1 幾乎沒有・2 輕微・3 中等・4 嚴重・5 非常嚴重。這是日常自我記錄，不是醫療診斷量表。</p>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <span class="section-number">03</span>
          <div>
            <h2>有需要再展開其他問題</h2>
            <p>先勾選今天有的狀況，系統才會顯示相關追蹤欄位。</p>
          </div>
        </div>

        <div class="symptom-card">
          <h3>腸胃與排便</h3>
          <div class="quick-symptom-grid">
            <label class="check-row"><input v-model="clinicalObservations.hasVomiting" type="checkbox"
                @change="handleVomitingToggle" /><span>今天有嘔吐</span></label>
            <label class="check-row"><input v-model="clinicalObservations.hasDiarrhea" type="checkbox"
                @change="handleDiarrheaToggle" /><span>今天有腹瀉</span></label>
            <label class="check-row"><input v-model="additionalSymptoms.constipation"
                type="checkbox" /><span>今天有便祕或排便困難</span></label>
            <label class="check-row"><input v-model="clinicalObservations.abdominalPain"
                type="checkbox" /><span>今天有腹痛或腹部絞痛</span></label>
          </div>

          <div v-if="clinicalObservations.hasVomiting || scores.nausea >= 3" class="conditional-detail">
            <h4>嘔吐追蹤</h4>
            <label class="field-label">今天嘔吐幾次？</label>
            <input v-model.number="additionalSymptoms.vomitingCount" class="number-input" type="number" min="0" max="20"
              inputmode="numeric" />
            <label class="check-row"><input v-model="clinicalObservations.antiemeticTaken" type="checkbox"
                @change="handleAntiemeticToggle" /><span>今天有使用醫師開立的止吐藥</span></label>
            <div v-if="clinicalObservations.antiemeticTaken">
              <label class="field-label">使用後的感覺</label>
              <select v-model="clinicalObservations.antiemeticEffect" class="select-input">
                <option value="helped">有改善</option>
                <option value="notHelped">沒有改善</option>
                <option value="unknown">不確定</option>
              </select>
            </div>
          </div>

          <div v-if="clinicalObservations.hasDiarrhea" class="conditional-detail">
            <h4>腹瀉追蹤</h4>
            <label class="field-label">今天腹瀉幾次？</label>
            <input v-model.number="additionalSymptoms.diarrheaCount" class="number-input" type="number" min="0" max="20"
              inputmode="numeric" />
            <label class="field-label">糞便狀態</label>
            <select v-model="clinicalObservations.stoolConsistency" class="select-input">
              <option value="soft">偏軟</option>
              <option value="watery">水樣／稀水狀</option>
              <option value="hard">偏硬</option>
              <option value="normal">其他／不確定</option>
            </select>
            <label class="check-row"><input v-model="clinicalObservations.bloodyStool"
                type="checkbox" /><span>糞便中有血或黏液</span></label>
          </div>

          <div v-if="clinicalObservations.abdominalPain" class="conditional-detail">
            <h4>腹痛程度</h4>
            <label class="field-label">腹痛程度（0～10）</label>
            <input v-model.number="clinicalObservations.abdominalPainSeverity" class="number-input" type="number"
              min="0" max="10" />
          </div>
        </div>

        <div class="symptom-card">
          <h3>口腔、飲食與水分</h3>
          <div class="quick-symptom-grid">
            <label class="check-row"><input v-model="additionalSymptoms.mouthSores" type="checkbox"
                @change="handleMouthSoresToggle" /><span>口腔破皮、潰瘍或疼痛</span></label>
            <label class="check-row"><input v-model="additionalSymptoms.swallowingDifficulty"
                type="checkbox" /><span>吞嚥困難或吞嚥疼痛</span></label>
            <label class="check-row"><input v-model="clinicalObservations.dryMouth"
                type="checkbox" /><span>口乾</span></label>
            <label class="check-row"><input v-model="clinicalObservations.tasteChange"
                type="checkbox" /><span>味覺或食物味道改變</span></label>
          </div>

          <div class="conditional-detail">
            <h4>每日飲食與水分簡記</h4>
            <label class="field-label">今天的食慾</label>
            <select v-model="additionalSymptoms.appetite" class="select-input">
              <option value="normal">正常</option>
              <option value="reduced">比平常差</option>
              <option value="poor">幾乎沒有食慾</option>
            </select>

            <label class="field-label">今天的進食量</label>
            <select v-model="additionalSymptoms.foodIntake" class="select-input">
              <option value="normal">和平常差不多</option>
              <option value="half">約平常的一半</option>
              <option value="little">只能吃少量</option>
              <option value="none">幾乎無法進食</option>
            </select>

            <label class="field-label">今天飲水量（毫升）</label>
            <input v-model.number="additionalSymptoms.fluidIntakeMl" class="number-input" type="number" min="0"
              max="10000" step="50" />
            <p class="hint">請填寫估計值；若治療團隊限制飲水量，請遵照個人指示，不要為了達到表單數字而勉強喝水。</p>
          </div>
        </div>

        <div class="symptom-card">
          <h3>尿量、脫水與其他警訊</h3>
          <div class="quick-symptom-grid">
            <label class="check-row"><input v-model="additionalSymptoms.urineReduced"
                type="checkbox" /><span>尿量比平常明顯減少</span></label>
            <label class="check-row"><input v-model="clinicalObservations.darkUrine"
                type="checkbox" /><span>尿液顏色明顯變深</span></label>
            <label class="check-row"><input v-model="clinicalObservations.dizziness"
                type="checkbox" /><span>站起來時頭暈或快昏倒</span></label>
            <label class="check-row"><input v-model="clinicalObservations.bloodInUrine"
                type="checkbox" /><span>尿液有血色或血尿</span></label>
            <label class="check-row"><input v-model="clinicalObservations.chestPain"
                type="checkbox" /><span>胸痛或胸口壓迫感</span></label>
            <label class="check-row"><input v-model="additionalSymptoms.shortnessOfBreath"
                type="checkbox" /><span>呼吸困難或喘不過氣</span></label>
          </div>
          <div v-if="hasDehydrationWarning" class="inline-warning">
            您勾選了可能與脫水相關的症狀。若無法喝水、持續嘔吐腹瀉、明顯頭暈或快昏倒，請立即聯絡醫療團隊或尋求緊急評估。
          </div>
        </div>

        <div class="symptom-card">
          <h3>體重與日常活動</h3>
          <label class="field-label">今天體重（公斤，選填）</label>
          <input v-model.number="clinicalObservations.weightKg" class="number-input" type="number" min="1" max="500"
            step="0.1" placeholder="例如 55.5" />
          <label class="check-row"><input v-model="clinicalObservations.unintentionalWeightLoss"
              type="checkbox" /><span>最近有非預期的體重下降</span></label>
          <label class="field-label">今天的日常活動情況</label>
          <select v-model="clinicalObservations.dailyActivityImpact" class="select-input">
            <option value="normal">大致和平常一樣</option>
            <option value="reduced">活動量比平常少</option>
            <option value="needsHelp">部分活動需要他人協助</option>
            <option value="bedbound">大多時間需要臥床</option>
          </select>
          <p class="hint">體重請盡量使用相近時間與相同方式測量；若沒有測量設備，可以留空。</p>
        </div>

        <div class="symptom-card">
          <h3>其他想告訴護理師的事</h3>
          <label class="field-label" for="additionalNotes">其他補充（選填）</label>
          <textarea id="additionalNotes" v-model="clinicalObservations.notes" class="notes-input" maxlength="500"
            placeholder="例如：症狀開始的時間、藥物使用後的變化，或其他想讓護理師知道的事情。" />
          <p class="hint">最多 500 個字。沒有其他事項可以留白。</p>
        </div>

        <div v-if="hasClinicalAttentionWarning && !hasCriticalWarning && !hasBreathingWarning"
          class="warning-card attention-warning" role="alert">
          <strong>請留意健康變化，適時聯絡照護團隊</strong>

          <p v-if="hasInfectionWarning">
            您回報了畏寒、咳嗽、喉嚨痛、排尿疼痛、導管部位紅腫、皮膚紅疹或口腔潰瘍等感染相關症狀。
            請依照治療團隊提供的感染警示指示儘速聯絡。
          </p>

          <p v-if="hasDehydrationWarning">
            您回報了尿量減少、反覆嘔吐或腹瀉、尿液顏色變深、頭暈或口乾等情況。
            請留意水分及排尿變化，必要時儘速聯絡治療團隊。
          </p>

          <p v-if="hasNutritionWarning">
            您回報了食慾明顯下降、進食量減少或非預期體重下降。
            建議讓照護團隊了解近期飲食與體重變化。
          </p>

          <p v-if="hasSevereAbdominalWarning">
            您回報腹痛程度達 7 分或以上。
            請儘速聯絡治療團隊，確認疼痛狀況及是否需要進一步評估。
          </p>

          <p v-if="hasTreatmentFailureWarning">
            您回報止吐藥使用後仍未改善。
            請聯絡治療團隊討論後續處理，不要自行增加藥物劑量。
          </p>

          <p v-if="hasActivityDeclineWarning">
            您回報部分日常活動需要他人協助，或大多時間需要臥床。
            請讓照護團隊了解目前活動能力及生活上的困難。
          </p>

          <p>
            若症狀突然惡化、無法維持飲水或進食，或感覺非常不舒服，
            請立即尋求醫療協助，不要只等待 App 回覆。
          </p>
        </div>
      </section>

      <div v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</div>

      <div class="submit-area">
        <p>送出後，照護團隊即可查看您的健康回報。若出現緊急警訊，請勿等待系統回覆。</p>
        <button type="button" class="submit-button" :disabled="isSubmitting" @click="handleSubmit">
          {{ isSubmitting ? '正在送出，請稍候…' : '送出今日健康回報' }}
        </button>
      </div>
    </section>

    <section v-else class="success-card">
      <div class="success-icon">♡</div>
      <p class="success-eyebrow">THANK YOU FOR CHECKING IN</p>
      <h2>今天的回報完成了</h2>
      <p>{{ successMessage }}</p>
      <button type="button" class="submit-button" @click="goHome">返回病人首頁</button>
    </section>
    <!-- 只有成功送出且判定紅燈時，才顯示全螢幕警報 -->
    <div v-if="showCriticalAlert && submittedRiskLevel === 'red'" class="critical-alert-overlay" role="alertdialog"
      aria-modal="true" aria-labelledby="critical-alert-title">
      <section class="critical-alert-dialog">
        <div class="critical-alert-icon">!</div>

        <p class="critical-alert-eyebrow">CHEMO CARE · CRITICAL ALERT</p>

        <h2 id="critical-alert-title">
          紅色緊急警報
        </h2>

        <p class="critical-alert-message">
          您本次健康回報已達到紅色高風險標準。
          目前回報的體溫或出血情況可能需要立即醫療評估。
        </p>

        <div class="critical-alert-details">
          <p>
            <strong>體溫：</strong>
            {{ temperature }} °C
          </p>

          <p>
            <strong>出血情況：</strong>
            {{ hasBleedingEvidence ? '有出血傾向' : '未回報出血' }}
          </p>
        </div>

        <div class="critical-alert-instruction">
          <strong>請立即採取行動</strong>
          <p>
            請立即聯絡您的治療團隊，並依照個人緊急照護指示就醫。
            若無法聯絡治療團隊，請前往急診。
          </p>
          <p>
            請勿等待 App 通知或護理師訊息回覆。
            若有大量或無法停止的出血、昏厥或其他危急情況，
            請立即尋求緊急醫療協助。
          </p>
        </div>

        <button type="button" class="critical-alert-button" @click="showCriticalAlert = false">
          我已了解，查看回報結果
        </button>
      </section>
    </div>
  </main>
</template>

<style scoped>
.report-page {
  min-height: 100vh;
  padding: 38px 20px 70px;
  background: #fbf5ed;
  color: #493d35;
  font-size: 17px;
}

.page-header,
.report-container,
.success-card {
  max-width: 880px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  margin-bottom: 28px;
}

.eyebrow,
.success-eyebrow {
  color: #b47d63;
  font-size: 14px;
  letter-spacing: 1.8px;
  font-weight: 700;
  margin: 0 0 9px;
}

h1 {
  color: #493d35;
  font-size: 34px;
  margin: 8px 0;
}

.subtitle {
  color: #88776b;
  font-size: 17px;
  line-height: 1.8;
  margin: 0;
}

.back-link {
  color: #95664f;
  text-decoration: none;
  white-space: nowrap;
  padding: 12px 18px;
  border: 1px solid #ead9ca;
  border-radius: 11px;
  background: #fffdf9;
  font-size: 16px;
}

.welcome-card {
  display: flex;
  align-items: center;
  gap: 17px;
  padding: 23px;
  margin-bottom: 28px;
  border: 1px solid #eee1d4;
  border-radius: 16px;
  background: #fffdf9;
  box-shadow: 0 5px 18px rgba(119, 82, 56, .05);
}

.welcome-icon {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  flex-shrink: 0;
  border-radius: 16px;
  background: #f8e8df;
  color: #b97861;
  font-size: 31px;
}

.welcome-card h2 {
  margin: 0 0 6px;
  color: #594439;
  font-size: 21px;
}

.welcome-card p {
  margin: 0;
  color: #88776b;
  font-size: 16px;
  line-height: 1.7;
}

.form-section {
  margin-bottom: 32px;
}

.section-heading {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 17px;
}

.section-number {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 13px;
  background: #f4e4d8;
  color: #a66e55;
  font-size: 17px;
  font-weight: 700;
}

.section-heading h2 {
  margin: 0 0 5px;
  color: #493d35;
  font-size: 23px;
}

.section-heading p {
  margin: 0;
  color: #8c7b70;
  font-size: 15px;
  line-height: 1.7;
}

.safety-card,
.symptom-card {
  display: block;
  margin-bottom: 14px;
  padding: 22px;
  border: 1px solid #eee1d4;
  border-radius: 15px;
  background: #fffdf9;
  box-shadow: 0 4px 14px rgba(119, 82, 56, .035);
}

.field-label {
  display: block;
  margin: 13px 0 8px;
  color: #59483e;
  font-size: 16px;
  font-weight: 700;
}

.temperature-input {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
}

.temperature-input input {
  width: 190px;
  padding: 13px 14px;
  border: 1px solid #e7d5c6;
  border-radius: 10px;
  background: #fffaf5;
  color: #493d35;
  font: inherit;
  font-size: 19px;
}

.temperature-input span {
  color: #95664f;
  font-weight: 700;
  font-size: 18px;
}

.hint {
  color: #8d7c70;
  font-size: 14px;
  line-height: 1.8;
  margin: 9px 0 0;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 11px;
  margin: 10px 0;
  color: #665448;
  font-size: 16px;
  line-height: 1.65;
  cursor: pointer;
}

.check-row input {
  width: 21px;
  height: 21px;
  flex-shrink: 0;
  accent-color: #b97861;
}

.important-check {
  margin: 20px 0 12px;
  padding: 14px;
  border-radius: 11px;
  background: #fff4ed;
  color: #83543f;
  font-weight: 700;
}

.quick-symptom-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 22px;
  row-gap: 4px;
  margin-top: 12px;
}

.symptom-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.symptom-title strong {
  color: #594439;
  font-size: 19px;
}

.score-value {
  color: #a66e55;
  font-size: 19px;
  font-weight: 800;
}

.symptom-description {
  margin: 8px 0 17px;
  color: #88776b;
  font-size: 15px;
  line-height: 1.7;
}

.score-list {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 9px;
}

.score-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 88px;
  padding: 8px 3px;
  border: 1px solid #ead9ca;
  border-radius: 12px;
  background: #fffaf5;
  color: #806b5d;
  cursor: pointer;
  transition: .15s ease;
}

.score-button .score-emoji {
  font-size: 25px;
  line-height: 1.2;
}

.score-button strong {
  font-size: 17px;
}

.score-button small {
  color: #927f72;
  font-size: 11px;
}

.score-button.active {
  border: 2px solid #bd8068;
  background: #f7e5da;
  color: #8f5845;
}

.score-button.active small {
  color: #8f5845;
}

.detail-box {
  margin-top: 19px;
  padding: 17px;
  border-radius: 12px;
  background: #fbf1e8;
}

.detail-heading strong {
  color: #8f604b;
  font-size: 16px;
}

.detail-heading p,
.empty-entry-hint {
  margin: 5px 0 13px;
  color: #8b786b;
  font-size: 14px;
  line-height: 1.7;
}

.entry-card {
  margin: 12px 0;
  padding: 16px;
  border: 1px solid #efdfd1;
  border-radius: 12px;
  background: #fffdf9;
}

.entry-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 13px;
}

.entry-title strong {
  color: #a66e55;
}

.delete-entry {
  padding: 7px 11px;
  border: 0;
  border-radius: 8px;
  background: #fff0e9;
  color: #a34836;
  font-size: 14px;
  cursor: pointer;
}

.option-group {
  margin-bottom: 16px;
}

.option-title {
  margin: 0 0 9px;
  color: #59483e;
  font-size: 15px;
  font-weight: 700;
}

.option-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.option-button {
  min-height: 42px;
  padding: 9px 13px;
  border: 1px solid #ead9ca;
  border-radius: 9px;
  background: #fffaf5;
  color: #725e51;
  font-size: 14px;
  cursor: pointer;
}

.option-button.selected {
  border-color: #c78e76;
  background: #f5e1d6;
  color: #8f5845;
  font-weight: 700;
}

.small-textarea,
.notes-input,
.select-input,
.number-input {
  width: 100%;
  box-sizing: border-box;
  padding: 13px 14px;
  border: 1px solid #e7d5c6;
  border-radius: 10px;
  background: #fffdf9;
  color: #493d35;
  font: inherit;
  font-size: 16px;
}

.small-textarea {
  min-height: 75px;
  resize: vertical;
}

.notes-input {
  min-height: 110px;
  resize: vertical;
}

.number-input {
  max-width: 240px;
}

.add-entry-button {
  width: 100%;
  padding: 12px;
  border: 1px dashed #c9977e;
  border-radius: 10px;
  background: #fffaf5;
  color: #95664f;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.score-guide {
  padding: 16px 18px;
  border-radius: 12px;
  background: #f5e9dc;
  color: #755f50;
  font-size: 14px;
  line-height: 1.8;
}

.score-guide p {
  margin: 5px 0 0;
}

.symptom-card h3 {
  margin: 0 0 12px;
  color: #594439;
  font-size: 18px;
}

.conditional-detail {
  margin-top: 16px;
  padding: 16px;
  border: 1px solid #f0dfd2;
  border-radius: 12px;
  background: #fff8f1;
}

.conditional-detail h4 {
  margin: 0 0 10px;
  color: #95664f;
  font-size: 16px;
}

.inline-warning {
  margin-top: 14px;
  padding: 13px;
  border-radius: 10px;
  background: #fff3e5;
  color: #8b5b2d;
  font-size: 14px;
  line-height: 1.8;
}

.warning-card {
  margin-top: 16px;
  padding: 18px;
  border: 1px solid #e8ad9c;
  border-radius: 13px;
  background: #fff0e9;
  color: #a34836;
  font-size: 15px;
  line-height: 1.8;
}

.warning-card strong {
  display: block;
  margin-bottom: 5px;
  font-size: 17px;
}

.warning-card p {
  margin: 6px 0 0;
}

.critical-warning {
  border-width: 2px;
  background: #ffebe5;
}

.attention-warning {
  border-color: #e7c89a;
  background: #fff7e9;
  color: #805c2d;
}

.error-message {
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: 10px;
  background: #fff0e9;
  color: #a34836;
  font-size: 15px;
  line-height: 1.7;
}

.submit-area {
  margin-top: 29px;
  text-align: center;
}

.submit-area p {
  margin-bottom: 14px;
  color: #88776b;
  font-size: 14px;
  line-height: 1.8;
}

.submit-button {
  width: 100%;
  max-width: 430px;
  padding: 17px 20px;
  border: 0;
  border-radius: 13px;
  background: #b97861;
  color: #fff;
  font-size: 18px;
  font-weight: 750;
  cursor: pointer;
  box-shadow: 0 5px 12px rgba(151, 91, 67, .15);
}

.submit-button:hover {
  background: #a96751;
}

.submit-button:disabled {
  opacity: .6;
  cursor: not-allowed;
}

.success-card {
  margin-top: 60px;
  padding: 48px 25px;
  border: 1px solid #eee1d4;
  border-radius: 18px;
  background: #fffdf9;
  text-align: center;
  box-shadow: 0 5px 18px rgba(119, 82, 56, .05);
}

.success-icon {
  display: grid;
  place-items: center;
  width: 70px;
  height: 70px;
  margin: 0 auto 18px;
  border-radius: 22px;
  background: #f7e8dc;
  color: #a66e55;
  font-size: 37px;
}

.success-card h2 {
  margin: 0 0 12px;
  color: #493d35;
  font-size: 27px;
}

.success-card>p:not(.success-eyebrow) {
  max-width: 620px;
  margin: 0 auto 26px;
  color: #806e62;
  font-size: 16px;
  line-height: 1.9;
}

@media (max-width: 600px) {
  .report-page {
    padding: 25px 14px 48px;
  }

  .page-header {
    flex-direction: column;
  }

  h1 {
    font-size: 29px;
  }

  .section-heading h2 {
    font-size: 20px;
  }

  .safety-card,
  .symptom-card {
    padding: 17px;
  }

  .quick-symptom-grid {
    grid-template-columns: 1fr;
  }

  .score-list {
    gap: 6px;
  }

  .score-button {
    min-height: 82px;
  }

  .score-button .score-emoji {
    font-size: 22px;
  }

  .score-button small {
    font-size: 10px;
  }

  .detail-box,
  .conditional-detail {
    padding: 13px;
  }
}

/* 送出成功後才顯示的全螢幕紅色警報 */
.critical-alert-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  background: rgba(65, 20, 16, 0.82);
  backdrop-filter: blur(5px);
}

.critical-alert-dialog {
  width: 100%;
  max-width: 540px;
  max-height: 90vh;
  overflow-y: auto;
  padding: 30px;
  border: 3px solid #bd3028;
  border-radius: 18px;
  background: #fffaf7;
  color: #6f2923;
  text-align: center;
  box-shadow: 0 15px 50px rgba(0, 0, 0, 0.3);
}

.critical-alert-icon {
  display: grid;
  place-items: center;
  width: 66px;
  height: 66px;
  margin: 0 auto 15px;
  border-radius: 50%;
  background: #bd3028;
  color: white;
  font-size: 42px;
  font-weight: 800;
}

.critical-alert-eyebrow {
  margin: 0 0 10px;
  color: #bd3028;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.critical-alert-dialog h2 {
  margin: 0 0 15px;
  color: #a5221c;
  font-size: 28px;
  font-weight: 800;
}

.critical-alert-message {
  color: #75433c;
  font-size: 16px;
  line-height: 1.9;
}

.critical-alert-details {
  margin: 20px 0;
  padding: 15px;
  border-radius: 10px;
  background: #fff0eb;
  text-align: left;
}

.critical-alert-details p {
  margin: 6px 0;
  color: #75433c;
  line-height: 1.8;
}

.critical-alert-instruction {
  margin-top: 18px;
  padding: 17px;
  border-left: 5px solid #bd3028;
  border-radius: 0 10px 10px 0;
  background: #fde7e2;
  color: #842b24;
  text-align: left;
  line-height: 1.9;
}

.critical-alert-instruction strong {
  font-size: 17px;
}

.critical-alert-instruction p {
  margin: 8px 0 0;
  font-size: 15px;
}

.critical-alert-button {
  width: 100%;
  margin-top: 22px;
  padding: 15px;
  border: none;
  border-radius: 11px;
  background: #b52c25;
  color: white;
  font-size: 16px;
  font-weight: 750;
  cursor: pointer;
}

.critical-alert-button:hover {
  background: #92221d;
}

@media (max-width: 600px) {
  .critical-alert-dialog {
    padding: 22px 18px;
  }

  .critical-alert-dialog h2 {
    font-size: 24px;
  }

  .critical-alert-message {
    font-size: 15px;
  }
}

</style>
