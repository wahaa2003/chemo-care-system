<script setup lang="ts">
import { computed, ref } from 'vue'
import type {
  SymptomKey,
  SymptomDetailEntry,
  ClinicalObservation,
} from '~/composables/useSymptoms'

definePageMeta({ middleware: 'auth' })

const { profile } = useAuth()
const { submitReport, isSubmitting } = useSymptoms()
// 模擬護理師聯絡電話，請替換成自己的手機號碼
const nursePhoneNumber = '0905151705'
// 畫面顯示用的示範號碼；實際撥號仍使用上方 nursePhoneNumber。
const nursePhoneDisplay = '0987654321'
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

// 成功送出後，依紅燈或呼吸／胸痛警訊決定是否顯示緊急警報
const submittedRiskLevel = ref<'red' | 'yellow' | 'green' | null>(null)
const showCriticalAlert = ref(false)

// 會併入原有紅燈判斷的出血警訊：活動性出血、血便或血尿。
// 不明原因瘀青另列個別提醒，不直接等同大量或持續出血。
const hasUrgentBleedingEvidence = computed(() => {
  return (
    bleeding.value ||
    clinicalObservations.value.bloodyStool ||
    clinicalObservations.value.bloodInUrine
  )
})


// 紅色緊急警示：體溫達 38°C 或以上，或有活動性出血／血便／血尿。
const hasCriticalWarning = computed(() => {
  return temperature.value >= 38 || hasUrgentBleedingEvidence.value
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

type AdvicePriority = 'urgent' | 'contact' | 'observe'

interface IndividualRecommendation {
  id: string
  title: string
  priority: AdvicePriority
  condition: string
  actions: string[]
}

// 避免處置卡片再次顯示與標題相同的描述，例如「疲倦自評 3/5」。
function shouldShowRecommendationCondition(item: IndividualRecommendation) {
  const condition = item.condition.trim().replace(/[。！!，,：:；;\s]/g, '')
  const title = item.title.trim().replace(/[。！!，,：:；;\s]/g, '')
  const titleBase: string = title.replace(/[｜|].*$/, '')

  if (!condition || condition === title || condition === titleBase) return false
  if (condition.startsWith(titleBase) && /自評\d+(\.\d+)?\/5$/.test(condition.slice(titleBase.length))) return false
  if (item.id === 'urine-reduced' && condition === '尿量比平常明顯減少') return false
  return true
}

// 根據每個已填寫的項目產生個別處置；沒有觸發條件的項目不會顯示。
const individualRecommendations = computed<IndividualRecommendation[]>(() => {
  const items: IndividualRecommendation[] = []

  function add(
    id: string,
    title: string,
    priority: AdvicePriority,
    condition: string,
    actions: string[],
  ) {
    items.push({ id, title, priority, condition, actions })
  }

  // 體溫：38°C 為目前系統紅燈門檻；37.5°C 僅作為接近提醒值，不代表發燒診斷。
  if (temperature.value >= 38) {
    add('fever', '體溫偏高／發燒警訊', 'urgent', `本次填寫體溫：${temperature.value.toFixed(1)}°C。`, [
      '立即依照治療團隊提供的發燒處理流程聯絡治療團隊，並接受其安排的醫療評估。',
      '不要自行服用退燒藥來掩蓋發燒；先詢問治療團隊。',
      '若合併意識改變、昏厥、呼吸困難或快速惡化，立即撥打 119，不要等待線上訊息回覆。',
    ])
  } else if (temperature.value >= 37.5) {
    add('temperature-near-threshold', '體溫稍高，請留意', 'observe', `目前測量體溫：${temperature.value.toFixed(1)}°C。`, [
      '先休息，並依照治療團隊提供的方式與時間再次測量體溫，記錄測量時間及變化。',
      '若體溫達到治療團隊交代的發燒標準，或同時出現畏寒、發抖等感染症狀，請立即聯絡治療團隊。',
      '若不確定目前體溫是否需要處理，請依照出院衛教單或聯絡治療團隊確認。',
    ])
  }

  if (bleeding.value) {
    add('active-bleeding', '出血情況', 'urgent', '鼻血、牙齦出血或其他出血', [
      '立即聯絡治療團隊，說明出血部位、開始時間、持續多久及是否已停止。',
      '若出血持續不止、出血量多，或伴隨頭暈、昏厥、意識改變，立即尋求急診或撥打 119。',
      '未經醫療團隊確認前，不要自行新增阿斯匹靈、布洛芬等可能影響出血的藥物。',
    ])
  }

  if (clinicalObservations.value.bloodyStool) {
    add('bloody-stool', '血便／糞便帶血', 'urgent', '血便或糞便帶血／黏液', [
      '請立即聯絡治療團隊，告知糞便顏色、出血量、發生次數及是否伴隨腹痛。',
      '若出血量多、糞便呈黑色且伴隨虛弱／頭暈，或出現昏厥，立即就醫或撥打 119。',
    ])
  }

  if (clinicalObservations.value.bloodInUrine) {
    add('blood-in-urine', '血尿', 'urgent', '血尿', [
      '請立即聯絡治療團隊，說明尿液顏色、出現時間及是否伴隨排尿疼痛。',
      '若同時有大量出血、血塊、無法排尿、劇烈疼痛或明顯頭暈，立即尋求急診評估。',
    ])
  }

  if (additionalSymptoms.value.bruising) {
    add('bruising', '不明原因瘀青或紫斑', 'contact', '不明原因瘀青或紫斑', [
      '儘快聯絡治療團隊，告知瘀青位置、大小、數量，以及是否持續增加。',
      '可記錄或拍照追蹤變化；避免碰撞及使用尖銳物品時受傷。',
      '若同時有鼻血、牙齦出血、血尿、血便或持續出血，請依出血警訊立即處理。',
    ])
  }

  if (additionalSymptoms.value.shortnessOfBreath) {
    add('shortness-of-breath', '呼吸困難／喘不過氣', 'urgent', '呼吸困難或喘不過氣', [
      '請立即尋求緊急醫療協助，不要等待線上訊息回覆。',
      '若目前正在呼吸困難、症狀突然發生或快速惡化，請立即撥打 119。',
    ])
  }

  if (clinicalObservations.value.chestPain) {
    add('chest-pain', '胸痛／胸口壓迫感', 'urgent', '胸痛或胸口壓迫感', [
      '請立即尋求緊急醫療評估，不要等待線上訊息回覆。',
      '若胸痛正在發生、突然加劇，或合併呼吸困難、冒冷汗、昏厥，立即撥打 119。',
    ])
  }

  // 感染相關項目分開列出，避免只顯示一段籠統的「感染提醒」。
  if (additionalSymptoms.value.chills) {
    add('chills', '畏寒／發抖', 'contact', '畏寒或發抖', [
      '化療期間畏寒可能是感染警訊；請依治療團隊交代的聯絡方式儘速聯絡，不要只等待體溫升高。',
      '測量並記錄體溫；若達到個人發燒門檻，依發燒流程立即處理。',
    ])
  }

  if (clinicalObservations.value.cough) {
    add('cough', '咳嗽', 'contact', '咳嗽', [
      '若為新出現或持續的咳嗽，請儘速告知治療團隊，並觀察是否合併發燒、畏寒或呼吸困難。',
      '若出現呼吸困難或胸痛，立即尋求緊急醫療協助。',
    ])
  }

  if (clinicalObservations.value.soreThroat) {
    add('sore-throat', '喉嚨痛', 'contact', '喉嚨痛', [
      '請儘速告知治療團隊，尤其是新出現、持續或逐漸加重時。',
      '若同時有發燒、畏寒或吞嚥困難，請立即依個人照護指示聯絡。',
    ])
  }

  if (clinicalObservations.value.painfulUrination) {
    add('painful-urination', '排尿疼痛', 'contact', '排尿疼痛', [
      '請儘速聯絡治療團隊，告知症狀開始時間及是否伴隨頻尿、血尿或發燒。',
      '若合併發燒、畏寒或血尿，請依治療團隊的感染／出血指示立即處理。',
    ])
  }

  if (clinicalObservations.value.catheterSiteRedness) {
    add('catheter-redness', '導管／注射部位紅腫', 'contact', '導管或注射部位紅腫', [
      '請儘速聯絡治療團隊，描述紅腫位置、範圍、是否疼痛、發熱或有分泌物。',
      '不要自行拔除、擠壓或塗抹未經醫療團隊指示的藥物。',
    ])
  }

  if (clinicalObservations.value.skinRash) {
    add('skin-rash', '新出現皮膚紅疹', 'contact', '新出現的皮膚紅疹', [
      '請記錄紅疹位置、範圍、開始時間及是否擴大，並儘速告知治療團隊。',
      '若合併呼吸困難、嘴唇／舌頭腫脹、暈厥或快速惡化，立即撥打 119。',
    ])
  }

  // 四項主要症狀依 2、3、4、5 分各自提供不同措施。
  // 1 分代表幾乎沒有症狀，因此不額外產生提醒卡，避免顯示不必要內容。
  const painScore = scores.value.pain
  if (painScore >= 2) {
    const description = buildDescription('pain')
    const actions = painScore === 2
      ? [
          '先觀察疼痛是否只在特定時間或活動時出現，並記錄位置與持續時間。',
          '可先休息、調整姿勢，避免已知會誘發疼痛的動作；依照原有照護計畫處理。',
          '若疼痛持續、逐漸加重或出現新的疼痛部位，請告知護理師。',
        ]
      : painScore === 3
        ? [
            '記錄疼痛出現的時間、持續多久，以及休息或活動後的變化。',
            '安排休息並調整容易引起疼痛的活動；若已影響睡眠、進食或日常活動，請聯絡護理師。',
            '依照醫療團隊原先提供的疼痛處理方式使用藥物，不要自行增加劑量。',
          ]
        : painScore === 4
          ? [
              '疼痛程度已高，請儘速聯絡治療團隊，說明疼痛位置、型態、持續時間及對生活的影響。',
              '依照既有醫囑使用止痛藥；若效果不佳或副作用明顯，告知治療團隊，不要自行加量或混用藥物。',
              '若疼痛突然劇烈、合併胸痛、呼吸困難或昏厥，立即尋求緊急醫療協助。',
            ]
          : [
              '疼痛非常嚴重，請立即聯絡治療團隊，說明疼痛程度、位置及是否快速惡化，並依指示接受評估。',
              '請家人協助聯絡及日常活動；依照原有醫囑用藥，不要自行增加劑量或混用止痛藥。',
              '若疼痛突然劇烈或合併胸痛、呼吸困難、昏厥、意識改變，立即撥打 119。',
            ]

    add(
      'pain-score',
      `疼痛｜${painScore}/5`,
      painScore >= 4 ? 'contact' : 'observe',
      description || `疼痛自評 ${painScore}/5`,
      actions,
    )
  }

  const fatigueScore = scores.value.fatigue
  if (fatigueScore >= 2) {
    const description = buildDescription('fatigue')
    const actions = fatigueScore === 2
      ? [
          '將一天中的事情分段完成，感到疲倦時安排短暫休息。',
          '優先安排重要活動，避免一次做太多事；在體力許可及醫療團隊允許下維持輕度活動。',
          '若疲倦持續增加或開始影響日常生活，請告知護理師。',
        ]
      : fatigueScore === 3
        ? [
            '把較重要的活動安排在精神較好的時段，活動中穿插休息，必要時請家人分擔工作。',
            '記錄疲倦在休息或睡眠後是否改善，以及是否影響洗澡、走路、吃飯等日常活動。',
            '若休息後仍未改善、持續加重或影響日常活動，請聯絡治療團隊評估原因。',
          ]
        : fatigueScore === 4
          ? [
              '疲倦程度已高，請儘速聯絡治療團隊，尤其是休息後仍很疲倦或已難以完成平常活動時。',
              '暫時減少非必要活動，請家人協助家務及外出；避免勉強運動或獨自進行容易跌倒的活動。',
              '若同時出現發燒、呼吸困難、胸痛、昏厥或突然明顯虛弱，立即尋求緊急醫療協助。',
            ]
          : [
              '疲倦非常嚴重，請立即聯絡治療團隊，說明何時開始、休息後是否改善，以及目前能否自行起身和照顧自己。',
              '請家人協助必要活動，避免獨自外出、上下樓梯或操作可能造成受傷的設備。',
              '若出現意識改變、昏厥、休息時呼吸困難或胸痛，立即撥打 119。',
            ]

    add(
      'fatigue-score',
      `疲倦｜${fatigueScore}/5`,
      fatigueScore >= 4 ? 'contact' : 'observe',
      description || `疲倦自評 ${fatigueScore}/5`,
      actions,
    )
  }

  const nauseaScore = scores.value.nausea
  if (nauseaScore >= 2) {
    const description = buildDescription('nausea')
    const actions = nauseaScore === 2
      ? [
          '少量多餐，選擇較清淡、容易入口的食物，避開油膩、辛辣或容易引起不適的氣味。',
          '記錄容易噁心的食物、氣味與時間，飯後可先保持坐姿或上半身稍微抬高休息。',
          '若症狀持續或開始影響進食，請告知護理師。',
        ]
      : nauseaScore === 3
        ? [
            '將食物分成少量多餐，記錄進食量、噁心發生時間及是否有嘔吐。',
            '若有醫師開立止吐藥，依處方與指定時間使用；不要自行增加劑量或另服成藥。',
            '若噁心已影響正常進食、飲水，或症狀持續加重，請聯絡治療團隊。',
          ]
        : nauseaScore === 4
          ? [
              '噁心程度已高，請儘速聯絡治療團隊，評估止吐藥及目前照護方式是否需要調整。',
              '止吐藥依醫囑使用，不要自行增加劑量、縮短服藥間隔或搭配其他藥物。',
              '若持續嘔吐、無法保留液體、尿量減少或明顯頭暈，請立即聯絡醫療團隊尋求評估。',
            ]
          : [
              '噁心非常嚴重，請立即聯絡治療團隊，說明是否持續嘔吐、能否進食飲水，以及止吐藥使用情況。',
              '不要勉強大量進食或飲水；液體補充方式依個人飲水限制及治療團隊指示。',
              '若無法保留液體、快昏倒、意識改變或尿量顯著減少，立即尋求緊急醫療評估。',
            ]

    add(
      'nausea-score',
      `噁心｜${nauseaScore}/5`,
      nauseaScore >= 4 ? 'contact' : 'observe',
      description || `噁心自評 ${nauseaScore}/5`,
      actions,
    )
  }

  const numbnessScore = scores.value.numbness
  if (numbnessScore >= 2) {
    const description = buildDescription('numbness')
    const numbnessAffectsFunction = /難以出力|走路不穩|拿東西容易掉|扣鈕扣困難|影響走路/.test(description)
    const actions = numbnessScore === 2
      ? [
          '記錄麻木或刺痛的位置、發生時間及是否持續，觀察有沒有擴大或加重。',
          '避免直接接觸過熱或過冷物品；使用熱水、洗澡或烹調前先確認溫度，留意手腳是否受傷。',
          '若麻木逐漸加重，或開始影響拿取物品、扣鈕扣及走路，請告知治療團隊。',
        ]
      : numbnessScore === 3
        ? [
            '持續記錄麻木部位及對手部精細動作、平衡和走路的影響，並告知治療團隊目前變化。',
            '穿著合腳、防滑的鞋子，保持走道明亮暢通；若平衡變差，請家人陪同走動。',
            '避免赤腳及直接接觸熱源、冰冷物品或尖銳物；每天留意手腳有無傷口。',
          ]
        : numbnessScore === 4
          ? [
              '麻木程度已高，請儘速聯絡治療團隊，說明是否有感覺減退、無力、走路不穩或拿取物品困難。',
              '避免獨自上下樓梯或進行容易跌倒的活動；必要時請家人陪同並協助日常工作。',
              '因感覺可能變遲鈍，避免自行處理熱水、火源及尖銳物品，並檢查手腳是否有受傷。',
            ]
          : [
              '麻木非常嚴重，請立即聯絡治療團隊，說明感覺及活動能力的變化，並依指示接受評估。',
              '暫停可能造成跌倒、燙傷或割傷的活動；走動時請家人陪同，不要獨自操作熱源或尖銳工具。',
              '若突然單側無力、臉歪、說話不清或症狀突然發生，立即撥打 119。',
            ]

    if (numbnessAffectsFunction) {
      actions.unshift('已出現動作或行走功能影響，請儘速告知治療團隊，不必等到分數升高才聯絡。')
    }

    add(
      'numbness-score',
      `手腳麻木｜${numbnessScore}/5`,
      numbnessScore >= 4 || numbnessAffectsFunction ? 'contact' : 'observe',
      description || `手腳麻木自評 ${numbnessScore}/5`,
      actions,
    )
  }

  if (clinicalObservations.value.hasVomiting) {
    const count = additionalSymptoms.value.vomitingCount
    add('vomiting', '嘔吐', count >= 3 ? 'contact' : 'observe', `嘔吐 ${count} 次`, count >= 3
      ? [
          '今天嘔吐次數較多，請儘速聯絡治療團隊，提供次數、開始時間及是否能保留水分。',
          '依個人飲水限制及治療團隊指示補充液體；不要勉強大量飲水。',
          '若持續無法喝水、尿量明顯減少、頭暈快昏倒或意識改變，立即尋求醫療評估。',
        ]
      : [
          '記錄嘔吐時間與次數；若可以飲用，依個人飲水指示少量、分次補充液體。',
          '止吐藥請依醫囑使用，不要自行加量；若次數增加或無法保留液體，聯絡治療團隊。',
        ])
  }

  if (clinicalObservations.value.antiemeticTaken && clinicalObservations.value.antiemeticEffect === 'notHelped') {
    add('antiemetic-not-helped', '止吐藥使用後仍未改善', 'contact', '依醫囑使用止吐藥後仍未改善', [
      '請聯絡治療團隊，說明藥物使用時間、症狀變化及是否仍有嘔吐。',
      '不要自行增加藥量、縮短服藥間隔或另加止吐藥。',
    ])
  }

  if (clinicalObservations.value.hasDiarrhea) {
    const count = additionalSymptoms.value.diarrheaCount
    const watery = clinicalObservations.value.stoolConsistency === 'watery'
    add('diarrhea', '腹瀉', count >= 3 || watery ? 'contact' : 'observe', `腹瀉 ${count} 次｜糞便狀態：${watery ? '水樣／稀水狀' : '非水樣或未特別註明'}`, count >= 3 || watery
      ? [
          '請儘速聯絡治療團隊，告知腹瀉次數、糞便狀態、開始時間及是否伴隨腹痛或發燒。',
          '補充液體的種類與份量應依治療團隊指示，尤其有飲水限制或其他慢性病時不要自行設定目標。',
          '若合併血便、劇烈腹痛、明顯頭暈或尿量減少，立即尋求醫療評估。',
        ]
      : [
          '持續記錄次數及糞便狀態，觀察是否增加或轉為水樣。',
          '依治療團隊提供的飲食與補水指示照護；若腹瀉增加、持續或合併其他警訊，聯絡護理師。',
        ])
  }

  if (additionalSymptoms.value.constipation) {
    add('constipation', '便祕／排便困難', 'observe', '便祕或排便困難', [
      '記錄最後一次排便時間、糞便狀態及是否需要用力。',
      '飲水與活動量依個人治療計畫調整；若需使用軟便劑或瀉藥，先詢問治療團隊，不要自行用藥。',
      '若合併明顯腹脹、劇烈腹痛、嘔吐或無法排氣，儘速尋求醫療評估。',
    ])
  }

  if (clinicalObservations.value.abdominalPain) {
    const severity = clinicalObservations.value.abdominalPainSeverity
    add('abdominal-pain', `腹痛（${severity}/10）`, severity >= 7 ? 'contact' : 'observe', `腹痛程度 ${severity}/10`, severity >= 7
      ? [
          '腹痛程度偏高，請立即聯絡治療團隊，確認是否需要立即就醫評估。',
          '若疼痛突然劇烈、持續惡化，或合併發燒、血便、腹部明顯脹硬或昏厥，請立即就醫。',
        ]
      : [
          '記錄疼痛位置、開始時間、持續多久及與進食／排便的關係。',
          '若疼痛持續、逐漸加重或影響進食活動，請聯絡治療團隊。',
        ])
  }

  if (additionalSymptoms.value.mouthSores) {
    add('mouth-sores', '口腔破皮／潰瘍', 'observe', '口腔破皮、潰瘍或疼痛', [
      '每天留意口腔是否有新的破皮、白斑、紅腫或疼痛變化，並告知治療團隊。',
      '可優先選擇柔軟、較不刺激且容易吞嚥的食物；避免會讓傷口刺痛的食物。',
      '若疼痛已影響吃飯、喝水或睡眠，或合併發燒，請儘速聯絡治療團隊。',
    ])
  }

  if (additionalSymptoms.value.swallowingDifficulty) {
    add('swallowing-difficulty', '吞嚥困難／吞嚥疼痛', 'contact', '吞嚥困難或吞嚥疼痛', [
      '請儘速告知治療團隊，尤其當吞嚥疼痛已影響飲水、進食或服藥時。',
      '不要勉強吞下難以吞嚥的食物或藥物；若連液體也無法吞嚥或出現嗆咳／呼吸困難，立即尋求醫療協助。',
    ])
  }

  if (clinicalObservations.value.dryMouth) {
    add('dry-mouth', '口乾', 'observe', '口乾', [
      '依照個人飲水限制及照護計畫，適度保持口腔濕潤；若有飲水限制，不要自行增加飲水量。',
      '若口乾持續、口腔疼痛或影響吞嚥，請告知治療團隊。',
    ])
  }

  if (clinicalObservations.value.tasteChange) {
    add('taste-change', '味覺改變', 'observe', '味覺或食物味道改變', [
      '記錄哪些食物或味道變得難以接受，嘗試在治療團隊允許的範圍內調整食物種類與溫度。',
      '若因此持續吃得很少、體重下降或無法維持營養，請告知治療團隊。',
    ])
  }

  if (additionalSymptoms.value.appetite === 'reduced') {
    add('appetite-reduced', '食慾下降', 'observe', '食慾比平常差', [
      '記錄食慾變化及較容易接受的食物，嘗試少量多餐。',
      '若食慾持續下降或進食量越來越少，請告知治療團隊。',
    ])
  } else if (additionalSymptoms.value.appetite === 'poor') {
    add('appetite-poor', '幾乎沒有食慾', 'contact', '幾乎沒有食慾', [
      '請告知治療團隊目前食慾及持續時間，討論如何維持營養攝取。',
      '可先記錄少量可接受的食物；不要因食慾差而自行使用營養補充品或草藥，先確認是否適合治療計畫。',
    ])
  }

  if (additionalSymptoms.value.foodIntake === 'half') {
    add('food-intake-half', '進食量約平常一半', 'observe', '進食量約為平常的一半', [
      '記錄每日進食量及是否因噁心、口腔疼痛或吞嚥困難而減少。',
      '可依照治療團隊建議少量多餐；若持續下降，請聯絡護理師。',
    ])
  } else if (additionalSymptoms.value.foodIntake === 'little' || additionalSymptoms.value.foodIntake === 'none') {
    add('food-intake-low', '進食量明顯減少', 'contact', additionalSymptoms.value.foodIntake === 'none' ? '幾乎無法進食' : '今天只能吃少量', [
      '請儘速聯絡治療團隊，說明進食量減少的原因及持續時間。',
      '若同時無法喝水、持續嘔吐、尿量減少或明顯頭暈，請立即尋求醫療評估。',
    ])
  }

  if (additionalSymptoms.value.urineReduced) {
    add('urine-reduced', '尿量明顯減少', 'contact', '尿量比平常明顯減少', [
      '請儘速聯絡治療團隊，說明尿量變化及最近的嘔吐、腹瀉或飲水情況。',
      '飲水量依個人醫療指示，不要在有飲水限制時自行大量補水。',
      '若長時間幾乎沒有尿、快昏倒、意識改變或無法喝水，立即尋求醫療評估。',
    ])
  }

  if (clinicalObservations.value.darkUrine) {
    add('dark-urine', '尿液顏色明顯變深', 'observe', '尿液顏色明顯變深', [
      '持續觀察尿液顏色及尿量，並回想是否有嘔吐、腹瀉或飲水減少。',
      '若持續變深、尿量減少或合併頭暈，請儘速聯絡治療團隊。',
    ])
  }

  if (clinicalObservations.value.dizziness) {
    add('dizziness', '頭暈／站起來快昏倒', 'contact', '站起來時頭暈或快昏倒', [
      '先坐下或躺下，避免跌倒；起身時放慢速度，必要時請家人陪同。',
      '請儘速聯絡治療團隊，並告知是否合併嘔吐、腹瀉、尿量減少或進食不足。',
      '若已昏厥、意識不清、胸痛或呼吸困難，立即撥打 119。',
    ])
  }

  if (additionalSymptoms.value.vomitingCount >= 3 && !clinicalObservations.value.hasVomiting) {
    add('vomiting-count', '嘔吐情況請再確認', 'contact', `已填寫嘔吐 ${additionalSymptoms.value.vomitingCount} 次。`, [
      '請確認嘔吐次數是否正確；若確實有多次嘔吐，請儘速聯絡治療團隊。',
    ])
  }

  if (additionalSymptoms.value.diarrheaCount >= 3 && !clinicalObservations.value.hasDiarrhea) {
    add('diarrhea-count', '腹瀉情況請再確認', 'contact', `已填寫腹瀉 ${additionalSymptoms.value.diarrheaCount} 次。`, [
      '請確認腹瀉次數是否正確；若確實有多次腹瀉，請儘速聯絡治療團隊。',
    ])
  }

  if (clinicalObservations.value.unintentionalWeightLoss) {
    add('weight-loss', '近期非預期體重下降', 'contact', '近期非預期體重下降', [
      '請告知治療團隊近期體重變化、發生時間及食慾／進食量是否改變。',
      '持續以相近時間及相同方式記錄體重，供照護團隊比較。',
    ])
  }

  if (clinicalObservations.value.dailyActivityImpact === 'reduced') {
    add('activity-reduced', '日常活動量減少', 'observe', '今天活動量比平常少', [
      '將必要活動分段安排，適時休息，避免勉強完成過多活動。',
      '若活動能力持續下降，或伴隨明顯疲倦、頭暈、喘或疼痛，請告知治療團隊。',
    ])
  } else if (clinicalObservations.value.dailyActivityImpact === 'needsHelp') {
    add('activity-needs-help', '部分日常活動需要他人協助', 'contact', '部分日常活動需要他人協助', [
      '請儘速告知治療團隊，說明哪些活動需要協助及何時開始改變。',
      '暫時避免獨自進行容易跌倒或需要較大體力的活動。',
    ])
  } else if (clinicalObservations.value.dailyActivityImpact === 'bedbound') {
    add('activity-bedbound', '大多時間需要臥床', 'contact', '大多時間需要臥床', [
      '請儘速聯絡治療團隊，說明活動能力明顯下降的情況及開始時間。',
      '若無法自行起身、意識改變、呼吸困難或胸痛，立即尋求緊急醫療協助。',
    ])
  }

  const priorityOrder: Record<AdvicePriority, number> = {
    urgent: 0,
    contact: 1,
    observe: 2,
  }

  return items.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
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
      throw new Error('已勾選「今天有嘔吐」，請填寫嘔吐次數。')
    }

    if (clinicalObservations.value.hasDiarrhea && additionalSymptoms.value.diarrheaCount < 1) {
      throw new Error('已勾選「今天有腹瀉」，請填寫腹瀉次數。')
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
    const bleedingValue = hasUrgentBleedingEvidence.value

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

    // 紅燈或呼吸困難／胸痛均需立即看到緊急警示；其他項目在結果頁逐項列出。
    showCriticalAlert.value = result.riskLevel === 'red' || hasBreathingWarning.value

    if (result.riskLevel === 'red') {
      successMessage.value = '您的健康回報已成功送出。請先依照紅燈警示採取行動，並查看下方的照護建議。緊急情況請立即就醫，不要等待線上訊息。'
    } else if (hasBreathingWarning.value) {
      successMessage.value = '您的健康回報已成功送出。呼吸困難或胸痛需要立即醫療協助，請先尋求緊急醫療處理，不要等待線上訊息。'
    } else if (individualRecommendations.value.length > 0) {
      successMessage.value = '您的健康回報已成功送出。以下是依照您今天的狀況整理的照護建議。'
    } else {
      successMessage.value = '您的健康回報已成功送出。目前沒有需要特別處理的症狀提醒，仍請依照醫療團隊的照護計畫持續觀察與記錄。'
    }
  } catch (error) {
    // 將詳細錯誤保留在開發者主控台，不直接顯示給病人。
    console.error('提交今日健康回報失敗：', error)
    errorMessage.value = '健康回報暫時無法送出，請檢查網路連線後再試一次。若仍無法送出，請聯絡照護團隊。'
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
            呼吸困難或喘不過氣需要立即醫療評估。
            請立即尋求緊急醫療協助。
          </p>

          <p v-if="clinicalObservations.chestPain">
            胸痛或胸口壓迫感需要立即醫療評估。
            請立即尋求緊急醫療協助。
          </p>

          <p>
            請勿等待線上訊息回覆。
            若症狀嚴重或正在惡化，請立即前往急診或尋求緊急救援。
          </p>
        </div>

        <div v-if="hasInfectionWarning && !hasCriticalWarning" class="warning-card attention-warning" role="alert">
          <strong>感染相關症狀提醒</strong>
          <p>畏寒或其他感染相關症狀可能需要及早評估。請依照治療團隊提供的聯絡方式儘速聯絡，不要只等待線上訊息。</p>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <span class="section-number">02</span>
          <div>
            <h2>今天的主要症狀</h2>
            <p>選擇最接近今天的感受；症狀較明顯時，也可以補充更多細節。</p>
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
          <p>1 幾乎沒有・2 輕微・3 中等・4 嚴重・5 非常嚴重。請依照今天的實際感受選擇；分數僅供記錄症狀變化，不能取代醫療團隊評估。</p>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <span class="section-number">03</span>
          <div>
            <h2>有需要再展開其他問題</h2>
            <p>勾選今天出現的狀況後，會顯示相關問題，方便您補充。</p>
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
            出現尿量減少、持續嘔吐腹瀉或明顯頭暈時，請立即聯絡醫療團隊或尋求緊急評估。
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
            感染相關症狀：畏寒、咳嗽、喉嚨痛、排尿疼痛、導管紅腫、皮膚紅疹或口腔潰瘍。請依治療團隊提供的感染警示指示儘速聯絡。
          </p>

          <p v-if="hasDehydrationWarning">
            脫水相關警訊：尿量減少、反覆嘔吐或腹瀉、尿色變深、頭暈或口乾。請觀察水分及排尿變化，必要時聯絡治療團隊。
          </p>

          <p v-if="hasNutritionWarning">
            營養攝取：食慾下降、進食量減少或非預期體重下降。請記錄近期飲食與體重變化，並告知照護團隊。
          </p>

          <p v-if="hasSevereAbdominalWarning">
            腹痛程度達 7/10 以上，請儘速聯絡治療團隊，確認是否需要進一步評估。
          </p>

          <p v-if="hasTreatmentFailureWarning">
            止吐藥使用後仍未改善，請聯絡治療團隊討論後續處理；不要自行增加藥物劑量。
          </p>

          <p v-if="hasActivityDeclineWarning">
            日常活動需要他人協助或大多時間臥床，請告知照護團隊目前的活動能力變化。
          </p>

          <p>
            若症狀突然惡化、無法維持飲水或進食，請立即尋求醫療協助，不要等待線上訊息回覆。
          </p>
        </div>
      </section>

      <div v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</div>

      <div class="submit-area">
        <p>送出後，照護團隊即可查看您的健康回報。如有緊急症狀，請立即聯絡醫療團隊或就醫，不要等待線上訊息。</p>
        <button type="button" class="submit-button" :disabled="isSubmitting" @click="handleSubmit">
          {{ isSubmitting ? '正在送出，請稍候…' : '送出今日健康回報' }}
        </button>
      </div>
    </section>

    <section v-else class="success-card">
      <div class="result-icon" :class="`result-${submittedRiskLevel}`">
        {{ submittedRiskLevel === 'red' ? '!' : submittedRiskLevel === 'yellow' ? '!' : '✓' }}
      </div>

      <p class="success-eyebrow">CHEMO CARE · HEALTH REPORT</p>
      <h2>今日健康回報已完成</h2>

      <div class="risk-result" :class="`risk-${submittedRiskLevel}`">
        <strong>
          {{
            submittedRiskLevel === 'red'
              ? '🔴 紅燈｜需要立即處理'
              : submittedRiskLevel === 'yellow'
                ? '🟡 黃燈｜需要留意健康變化'
                : '🟢 綠燈｜持續日常照護'
          }}
        </strong>
        <p>{{ successMessage }}</p>
      </div>

      <section v-if="individualRecommendations.length > 0" class="recommendations-section">
        <div class="recommendations-heading">
          <h3>依照您今天的狀況提供照護建議</h3>
          <p>以下列出本次回報中需要留意的症狀與照護建議。</p>
        </div>

        <article
          v-for="item in individualRecommendations"
          :key="item.id"
          class="recommendation-card"
          :class="`recommendation-${item.priority}`"
        >
          <div class="recommendation-card-heading">
            <h4>{{ item.title }}</h4>
            <span class="recommendation-priority" :class="`priority-${item.priority}`">
              {{ item.priority === 'urgent' ? '緊急處理' : item.priority === 'contact' ? '儘速聯絡' : '觀察與照護' }}
            </span>
          </div>
          <p v-if="shouldShowRecommendationCondition(item)" class="recommendation-condition">{{ item.condition }}</p>
          <ol>
            <li v-for="(action, index) in item.actions" :key="`${item.id}-${index}`">{{ action }}</li>
          </ol>
        </article>
      </section>

      <div v-else class="no-recommendations">
        目前沒有需要特別留意的症狀。請繼續依照治療團隊的照護計畫觀察與回報；若身體狀況改變，請及時聯絡團隊。
      </div>

      <p class="medical-disclaimer">
        以下內容提供日常照護參考，不能取代醫療診斷或治療團隊的指示。發燒門檻、飲水限制及個人處置方式請依照治療團隊指示；若出現緊急症狀或病情快速惡化，請立即就醫或撥打 119。
      </p>

      <button type="button" class="submit-button" @click="goHome">
        返回病人首頁
      </button>
    </section>
    <!-- 成功送出後，紅燈或呼吸／胸痛警訊會顯示全螢幕緊急警報 -->
    <div v-if="showCriticalAlert && submitted" class="critical-alert-overlay" role="alertdialog"
      aria-modal="true" aria-labelledby="critical-alert-title">
      <section class="critical-alert-dialog">
        <div class="critical-alert-icon">!</div>

        <p class="critical-alert-eyebrow">CHEMO CARE · 健康安全提醒</p>

        <h2 id="critical-alert-title">
          {{ submittedRiskLevel === 'red' ? '紅色緊急警報' : '緊急症狀警報' }}
        </h2>

        <p v-if="submittedRiskLevel === 'red'" class="critical-alert-message">
          您本次回報出現發燒或出血警訊，請立即依照治療團隊的緊急照護指示處理。
        </p>
        <p v-else class="critical-alert-message">
          您本次回報有呼吸困難或胸痛。這些症狀需要立即醫療評估，請勿等待線上訊息回覆。
        </p>

        <div class="critical-alert-details">
          <p>
            <strong>體溫：</strong>
            {{ temperature }} °C
          </p>

          <p>
            <strong>出血情況：</strong>
            {{ hasUrgentBleedingEvidence ? '有出血／血便／血尿警訊' : '目前沒有出血回報' }}
          </p>
        </div>

        <section v-if="individualRecommendations.length > 0" class="critical-recommendations">
          <h3>需要留意的症狀與照護建議</h3>
          <article
            v-for="item in individualRecommendations"
            :key="`urgent-${item.id}`"
            class="critical-recommendation-item"
          >
            <strong>{{ item.title }}</strong>
            <span>{{ item.priority === 'urgent' ? '緊急處理' : item.priority === 'contact' ? '儘速聯絡' : '觀察與照護' }}</span>
            <p v-if="shouldShowRecommendationCondition(item)">{{ item.condition }}</p>
            <ul>
              <li v-for="(action, index) in item.actions" :key="`urgent-${item.id}-${index}`">{{ action }}</li>
            </ul>
          </article>
        </section>

        <div class="critical-alert-instruction">
          <strong>請立即採取行動</strong>

          <p v-if="submittedRiskLevel === 'red'">
            請立即聯絡負責護理師，並依照醫療團隊指示接受醫療評估。若無法聯絡且情況緊急，請直接就醫。
          </p>
          <p v-if="hasBreathingWarning">
            呼吸困難或胸痛需要立即醫療協助，請先尋求緊急醫療處理，不要只等待護理師回覆。
          </p>
          <p>
            若有大量或無法停止的出血、呼吸困難、胸痛、昏厥、意識改變或其他危急情況，請立即撥打 119。
          </p>

          <a v-if="submittedRiskLevel === 'red'" class="critical-call-button" :href="`tel:${nursePhoneNumber}`">
            ☎ 立即撥打護理師手機
            <span>{{ nursePhoneDisplay }}</span>
          </a>

          <a v-if="submittedRiskLevel === 'red' || hasBreathingWarning" class="critical-call-button" href="tel:119">
            ☎ 危急時立即撥打 119 緊急救援
          </a>
          <p class="call-disclaimer">
            按下電話按鈕後會開啟撥號畫面。若出現大量或持續出血、呼吸困難、胸痛、昏厥或意識改變，請優先撥打 119。
          </p>
        </div>

     <button type="button" class="critical-alert-button" @click="goHome">
  我已了解，返回病人首頁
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
  font-size: 16px;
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
  font-size: 16px;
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
  font-size: 16px;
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
  max-width: 680px;
  max-height: 94vh;
  overflow-y: auto;
  padding: 34px;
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
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.critical-alert-dialog h2 {
  margin: 0 0 15px;
  color: #a5221c;
  font-size: 34px;
  font-weight: 800;
}

.critical-alert-message {
  color: #75433c;
  font-size: 19px;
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
  font-size: 17px;
  line-height: 1.9;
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
  font-size: 20px;
}

.critical-alert-instruction p {
  margin: 8px 0 0;
  font-size: 17px;
}

.critical-alert-button {
  width: 100%;
  margin-top: 22px;
  padding: 15px;
  border: none;
  border-radius: 11px;
  background: #b52c25;
  color: white;
  font-size: 19px;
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
    font-size: 29px;
  }

  .critical-alert-message {
    font-size: 17px;
  }
}

/* 紅黃綠燈結果圖示 */
.result-icon {
  display: grid;
  place-items: center;
  width: 70px;
  height: 70px;
  margin: 0 auto 18px;
  border-radius: 22px;
  font-size: 38px;
  font-weight: 900;
}

.result-red {
  background: #fee2e2;
  color: #b42318;
}

.result-yellow {
  background: #fff0c2;
  color: #946200;
}

.result-green {
  background: #dcfce7;
  color: #16803c;
}

/* 風險分級結果 */
.risk-result {
  margin: 22px 0;
  padding: 20px;
  border-radius: 13px;
  text-align: left;
  line-height: 1.8;
}

.risk-result strong {
  font-size: 20px;
}

.risk-result p {
  margin: 10px 0 0;
  font-size: 15px;
}

.risk-red {
  background: #fff0eb;
  color: #a5221c;
  border: 1px solid #efb4aa;
}

.risk-yellow {
  background: #fff7e6;
  color: #805c2d;
  border: 1px solid #ecd49c;
}

.risk-green {
  background: #edf8ef;
  color: #286b3b;
  border: 1px solid #b9dfc1;
}

/* 各燈號後續處置 */
.result-instructions {
  margin: 18px 0 25px;
  padding: 20px;
  border-radius: 13px;
  text-align: left;
  line-height: 1.9;
}

.result-instructions h3 {
  margin: 0 0 12px;
  font-size: 19px;
}

.result-instructions ol {
  padding-left: 23px;
  margin: 0;
}

.result-instructions li {
  margin: 8px 0;
  font-size: 15px;
}

.red-instructions {
  background: #fff0eb;
  color: #842b24;
  border: 1px solid #efb4aa;
}

.yellow-instructions {
  background: #fff8e9;
  color: #805c2d;
  border: 1px solid #ecd49c;
}

.green-instructions {
  background: #eff8ef;
  color: #286b3b;
  border: 1px solid #b9dfc1;
}

/* 依照表單內容逐項產生的處置卡片 */
.recommendations-section {
  margin: 24px 0;
  text-align: left;
}

.recommendations-heading {
  margin-bottom: 15px;
}

.recommendations-heading h3 {
  margin: 0 0 7px;
  color: #493d35;
  font-size: 21px;
}

.recommendations-heading p,
.medical-disclaimer {
  margin: 0;
  color: #806e62;
  font-size: 16px;
  line-height: 1.8;
}

.recommendation-card {
  margin: 12px 0;
  padding: 17px;
  border: 1px solid #ead9ca;
  border-left-width: 5px;
  border-radius: 12px;
  background: #fffdf9;
  text-align: left;
}

.recommendation-urgent {
  border-left-color: #b42318;
  background: #fff3ef;
}

.recommendation-contact {
  border-left-color: #c28a24;
  background: #fff9ed;
}

.recommendation-observe {
  border-left-color: #6f9b78;
  background: #f3faf3;
}

.recommendation-card-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.recommendation-card-heading h4 {
  margin: 0;
  color: #493d35;
  font-size: 19px;
}

.recommendation-priority {
  flex-shrink: 0;
  padding: 4px 9px;
  border-radius: 20px;
  font-size: 14px;
  font-weight: 800;
}

.priority-urgent {
  background: #fee2e2;
  color: #a5221c;
}

.priority-contact {
  background: #fff0c2;
  color: #805c2d;
}

.priority-observe {
  background: #e4f1e5;
  color: #286b3b;
}

.recommendation-condition {
  margin: 8px 0;
  color: #806e62;
  font-size: 16px;
  line-height: 1.85;
}

.recommendation-card ol {
  margin: 8px 0 0;
  padding-left: 22px;
  color: #59483e;
}

.recommendation-card li {
  margin: 6px 0;
  font-size: 16px;
  line-height: 1.9;
}

.no-recommendations {
  margin: 22px 0;
  padding: 18px;
  border-radius: 12px;
  background: #eff8ef;
  color: #286b3b;
  font-size: 15px;
  line-height: 1.8;
}

.medical-disclaimer {
  margin: 18px 0 25px;
  padding: 13px 15px;
  border-radius: 10px;
  background: #f7f0e8;
  text-align: left;
}

.critical-recommendations {
  margin: 18px 0;
  max-height: 36vh;
  overflow-y: auto;
  padding: 14px;
  border: 1px solid #efb4aa;
  border-radius: 11px;
  background: #fff7f4;
  text-align: left;
}

.critical-recommendations h3 {
  margin: 0 0 10px;
  color: #842b24;
  font-size: 17px;
}

.critical-recommendation-item {
  margin: 10px 0;
  padding: 12px;
  border-radius: 9px;
  background: #fff;
}

.critical-recommendation-item>strong {
  display: inline-block;
  margin-right: 8px;
  color: #6f2923;
}

.critical-recommendation-item>span {
  color: #a34836;
  font-size: 14px;
  font-weight: 800;
}

.critical-recommendation-item p,
.critical-recommendation-item li {
  color: #75433c;
  font-size: 15px;
  line-height: 1.85;
}

.critical-recommendation-item p {
  margin: 6px 0;
}

.critical-recommendation-item ul {
  margin: 5px 0 0;
  padding-left: 20px;
}

@media (max-width: 600px) {
  .recommendation-card-heading {
    flex-direction: column;
    gap: 7px;
  }

  .recommendations-heading h3 {
    font-size: 19px;
  }
}

/* 紅燈撥打護理師電話 */
.nurse-call-button,
.critical-call-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  box-sizing: border-box;
  margin-top: 20px;
  padding: 17px;
  border-radius: 12px;
  background: #b42318;
  color: white;
  text-decoration: none;
  text-align: center;
  font-size: 20px;
  font-weight: 800;
}

.nurse-call-button span,
.critical-call-button span {
  font-size: 18px;
  font-weight: 700;
}

.nurse-call-button:hover,
.critical-call-button:hover {
  background: #8f1d14;
}

.result-note,
.call-disclaimer {
  margin: 14px 0 0;
  font-size: 15px;
  line-height: 1.8;
}
</style>
