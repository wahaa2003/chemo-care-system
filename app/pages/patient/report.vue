
<script setup lang="ts">
import { ref, computed } from 'vue'
import type {
  SymptomKey,
  SymptomDetailEntry,
} from '~/composables/useSymptoms'

definePageMeta({
  middleware: 'auth',
})

const { profile } = useAuth()
const { submitReport, isSubmitting } = useSymptoms()

// 症狀分數
const pain = ref(1)
const fatigue = ref(1)
const nausea = ref(1)
const numbness = ref(1)

// 體溫及出血
const temperature = ref(36.5)
const bleeding = ref(false)

// 症狀類型
const symptomTypes: SymptomKey[] = [
  'pain',
  'fatigue',
  'nausea',
  'numbness',
]

const symptomConfigs: Record<
  SymptomKey,
  {
    title: string
    categories: {
      key: string
      title: string
      options: string[]
    }[]
  }
> = {
  pain: {
    title: '疼痛',
    categories: [
      {
        key: 'location',
        title: '疼痛部位',
        options: [
          '頭部', '胸部', '腹部', '背部',
          '腰部', '左手', '右手', '左腳',
          '右腳', '關節', '其他部位',
        ],
      },
      {
        key: 'feeling',
        title: '疼痛感覺',
        options: [
          '痠痛', '刺痛', '脹痛',
          '抽痛', '灼熱感', '悶痛',
        ],
      },
      {
        key: 'timing',
        title: '什麼時候比較明顯？',
        options: [
          '持續疼痛', '偶爾疼痛',
          '活動時疼痛', '休息時疼痛',
          '晚上比較痛',
        ],
      },
      {
        key: 'impact',
        title: '對生活的影響',
        options: [
          '影響睡眠', '走路不舒服',
          '吃飯不舒服', '影響日常活動',
        ],
      },
    ],
  },

  fatigue: {
    title: '疲倦',
    categories: [
      {
        key: 'feeling',
        title: '身體感覺',
        options: [
          '很累', '沒有精神',
          '身體沉重', '容易疲倦',
          '全身無力',
        ],
      },
      {
        key: 'impact',
        title: '對活動的影響',
        options: [
          '走一小段就累',
          '上下樓梯困難',
          '洗澡很累',
          '做家事困難',
          '無法久站',
          '需要他人協助',
        ],
      },
      {
        key: 'rest',
        title: '休息後的情況',
        options: [
          '休息後有改善',
          '休息後仍然很累',
          '睡覺也沒有恢復',
        ],
      },
      {
        key: 'timing',
        title: '發生情況',
        options: [
          '早上比較累',
          '下午比較累',
          '晚上比較累',
          '整天都很累',
        ],
      },
    ],
  },

  nausea: {
    title: '噁心',
    categories: [
      {
        key: 'feeling',
        title: '不舒服的感覺',
        options: [
          '一直想吐',
          '胃悶悶的',
          '胃不舒服',
          '反胃',
          '聞到味道想吐',
        ],
      },
      {
        key: 'timing',
        title: '什麼時候容易發生？',
        options: [
          '吃飯時',
          '吃完飯後',
          '早上',
          '晚上',
          '聞到食物時',
          '突然發生',
        ],
      },
      {
        key: 'eating',
        title: '對飲食的影響',
        options: [
          '吃不下',
          '喝水也不舒服',
          '食量變少',
          '只能吃少量',
        ],
      },
      {
        key: 'vomiting',
        title: '有沒有嘔吐？',
        options: [
          '有吐出來',
          '只有乾嘔',
          '沒有嘔吐',
        ],
      },
    ],
  },

  numbness: {
    title: '手腳麻木',
    categories: [
      {
        key: 'location',
        title: '麻木部位',
        options: [
          '左手', '右手', '左腳', '右腳',
          '雙手', '雙腳', '手指', '腳趾',
        ],
      },
      {
        key: 'feeling',
        title: '感覺如何？',
        options: [
          '麻麻的',
          '刺刺的',
          '像電流',
          '感覺遲鈍',
          '灼熱感',
          '沒有感覺',
        ],
      },
      {
        key: 'impact',
        title: '對活動的影響',
        options: [
          '難以出力',
          '走路不穩',
          '拿東西容易掉',
          '扣鈕扣困難',
          '影響走路',
          '沒有影響活動',
        ],
      },
      {
        key: 'timing',
        title: '發生情況',
        options: [
          '持續存在',
          '偶爾出現',
          '晚上比較明顯',
          '活動時較明顯',
        ],
      },
    ],
  },
}

// 每個症狀可以有多筆補充描述
function createEmptyEntry(): SymptomDetailEntry {
  return {
    selections: {},
    otherDescription: '',
  }
}

const symptomEntries = ref<
  Record<SymptomKey, SymptomDetailEntry[]>
>({
  pain: [],
  fatigue: [],
  nausea: [],
  numbness: [],
})

// 症狀分數
const showPainDetail = computed(() => pain.value >= 2)
const showFatigueDetail = computed(() => fatigue.value >= 2)
const showNauseaDetail = computed(() => nausea.value >= 2)
const showNumbnessDetail = computed(() => numbness.value >= 2)

// 顯示異常症狀補充區
const showSymptomDetail = (type: SymptomKey) => {
  const scores = {
    pain: pain.value,
    fatigue: fatigue.value,
    nausea: nausea.value,
    numbness: numbness.value,
  }

  return scores[type] >= 2
}

// 設定症狀分數
function setScore(type: SymptomKey, score: number) {
  const scoreRefs = {
    pain,
    fatigue,
    nausea,
    numbness,
  }

  scoreRefs[type].value = score

  // 分數回到 1 時保留先前選擇，避免誤觸造成資料消失
}

// 新增一筆症狀描述
function addEntry(type: SymptomKey) {
  symptomEntries.value[type].push(createEmptyEntry())
}

// 刪除一筆症狀描述
function removeEntry(type: SymptomKey, index: number) {
  symptomEntries.value[type].splice(index, 1)
}

// 複選或取消詞條

function toggleOption(
  type: SymptomKey,
  index: number,
  categoryKey: string,
  option: string
) {
  const entry = symptomEntries.value[type][index]

  // 確認這筆症狀描述存在
  if (!entry) {
    return
  }

  // 取得目前類別的選取項目
  const selected = entry.selections[categoryKey] ?? []

  // 尚未建立時，先建立空陣列
  if (!entry.selections[categoryKey]) {
    entry.selections[categoryKey] = selected
  }

  // 判斷是否已選取
  const optionIndex = selected.indexOf(option)

  if (optionIndex >= 0) {
    // 已選取：取消選取
    selected.splice(optionIndex, 1)
  } else {
    // 尚未選取：加入選取
    selected.push(option)
  }
}


// 判斷詞條是否已選取
function isSelected(
  type: SymptomKey,
  index: number,
  categoryKey: string,
  option: string
) {
  return (
    symptomEntries.value[type][index]
      ?.selections[categoryKey]
      ?.includes(option) ?? false
  )
}

// 自動產生中文描述
function buildDescription(type: SymptomKey): string {
  const entries = symptomEntries.value[type]

  if (entries.length === 0) {
    return ''
  }

  return entries
    .map((entry, index) => {
      const parts: string[] = []

      for (const category of symptomConfigs[type].categories) {
        const selected = entry.selections[category.key] || []

        if (selected.length > 0) {
          parts.push(...selected)
        }
      }

      const other = entry.otherDescription.trim()

      if (other) {
        parts.push(`其他：${other}`)
      }

      if (parts.length === 0) {
        return ''
      }

      return `情況 ${index + 1}：${parts.join('、')}`
    })
    .filter(Boolean)
    .join('；')
}

// 檢查是否有選擇任何詞條
function hasEntryContent(entry: SymptomDetailEntry) {
  const hasSelected = Object.values(entry.selections)
    .some(options => options.length > 0)

  return hasSelected || entry.otherDescription.trim().length > 0
}

// 提交狀態
const errorMessage = ref('')
const successMessage = ref('')
const submitted = ref(false)

// 即時警示
const hasRedWarning = computed(() => {
  return temperature.value >= 38 || bleeding.value
})

// 提交資料
async function handleSubmit() {
  errorMessage.value = ''
  successMessage.value = ''

  try {
    if (
      !Number.isFinite(temperature.value) ||
      temperature.value < 30 ||
      temperature.value > 45
    ) {
      throw new Error('請輸入正確的體溫。')
    }

    // 避免病人新增空白描述
    for (const type of symptomTypes) {
      const hasEmptyEntry = symptomEntries.value[type]
        .some(entry => !hasEntryContent(entry))

      if (hasEmptyEntry) {
        throw new Error(
          `請完成${symptomConfigs[type].title}的補充描述，或刪除空白項目。`
        )
      }
    }

    const result = await submitReport({
      pain: pain.value,
      fatigue: fatigue.value,
      nausea: nausea.value,
      numbness: numbness.value,

      temperature: temperature.value,
      bleeding: bleeding.value,

      // 保留舊欄位，提供護理師端直接閱讀
      details: {
        pain: buildDescription('pain'),
        fatigue: buildDescription('fatigue'),
        nausea: buildDescription('nausea'),
        numbness: buildDescription('numbness'),
      },

      // 新增結構化資料
      symptomDetails: {
        pain: symptomEntries.value.pain,
        fatigue: symptomEntries.value.fatigue,
        nausea: symptomEntries.value.nausea,
        numbness: symptomEntries.value.numbness,
      },
    })

    submitted.value = true

    successMessage.value =
      result.riskLevel === 'red'
        ? '您的健康回報已成功送出。由於您回報了體溫達 38°C 或以上，或出血情況，請立即聯絡治療團隊，並依照醫療團隊指示尋求醫療協助。請勿等待系統或護理師訊息回覆。'
        : result.riskLevel === 'yellow'
          ? '您的健康回報已成功送出。部分症狀程度較高，照護團隊可以查看您的紀錄，請持續觀察身體狀況。'
          : '您的健康日誌已成功送出，請繼續保持良好的自我照護。'

  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : '提交失敗，請稍後再試。'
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
        <p class="subtitle">
          每天花幾分鐘記錄身體狀況，讓照護團隊更了解您的情況。
        </p>
      </div>

      <NuxtLink to="/patient" class="back-link">
        返回首頁
      </NuxtLink>
    </header>

    <section v-if="!submitted" class="report-container">
      <div class="welcome-card">
        <div class="welcome-icon">♡</div>
        <div>
          <h2>{{ profile?.displayName || '親愛的病人' }}，您好</h2>
          <p>請依照今天的實際感受填寫以下資料。</p>
        </div>
      </div>

      <section class="form-section">
        <div class="section-heading">
          <span class="section-number">01</span>
          <div>
            <h2>症狀程度評估</h2>
            <p>請選擇今天最符合您狀況的程度。</p>
          </div>
        </div>

        <!-- 四種症狀評分 -->
        <div
          v-for="type in symptomTypes"
          :key="type"
          class="symptom-card"
        >
          <div class="symptom-title">
            <span>{{ symptomConfigs[type].title }}程度</span>
            <strong>
              {{
                type === 'pain' ? pain :
                type === 'fatigue' ? fatigue :
                type === 'nausea' ? nausea :
                numbness
              }} / 5
            </strong>
          </div>

          <p class="symptom-description">
            <template v-if="type === 'pain'">
              今天身體疼痛或不舒服的程度。
            </template>
            <template v-else-if="type === 'fatigue'">
              今天是否感到疲累、無力或精神不佳？
            </template>
            <template v-else-if="type === 'nausea'">
              今天是否有噁心、反胃或想吐的感覺？
            </template>
            <template v-else>
              今天手部或腳部是否有麻木、刺痛的感覺？
            </template>
          </p>

          <div class="score-list">
            <button
              v-for="n in 5"
              :key="n"
              type="button"
              :class="{
                active:
                  (type === 'pain' && pain === n) ||
                  (type === 'fatigue' && fatigue === n) ||
                  (type === 'nausea' && nausea === n) ||
                  (type === 'numbness' && numbness === n)
              }"
              @click="setScore(type, n)"
            >
              {{ n }}
            </button>
          </div>

          <div
            v-if="showSymptomDetail(type)"
            class="detail-box"
          >
            <div class="detail-heading">
              <div>
                <strong>補充症狀描述</strong>
                <p>點選符合的情況，可以複選，不需要打完整句子。</p>
              </div>
            </div>

            <div
              v-for="(entry, index) in symptomEntries[type]"
              :key="index"
              class="entry-card"
            >
              <div class="entry-title">
                <strong>情況 {{ index + 1 }}</strong>
                <button
                  type="button"
                  class="delete-entry"
                  @click="removeEntry(type, index)"
                >
                  刪除此筆
                </button>
              </div>

              <div
                v-for="category in symptomConfigs[type].categories"
                :key="category.key"
                class="option-group"
              >
                <p class="option-title">{{ category.title }}</p>

                <div class="option-list">
                  <button
                    v-for="option in category.options"
                    :key="option"
                    type="button"
                    class="option-button"
                    :class="{
                      selected: isSelected(
                        type,
                        index,
                        category.key,
                        option
                      )
                    }"
                    :aria-pressed="isSelected(
                      type,
                      index,
                      category.key,
                      option
                    )"
                    @click="toggleOption(
                      type,
                      index,
                      category.key,
                      option
                    )"
                  >
                    <span v-if="isSelected(
                      type,
                      index,
                      category.key,
                      option
                    )">✓ </span>
                    {{ option }}
                  </button>
                </div>
              </div>

              <div class="other-input">
                <label>其他補充（選填）</label>
                <textarea
                  v-model="entry.otherDescription"
                  placeholder="若沒有符合的選項，可以在這裡簡單補充。"
                />
              </div>

              <div class="entry-preview">
                <strong>目前選擇：</strong>
                <p>
                  {{
                    buildDescription(type)
                      .split('；')[index]
                      ?.replace(`情況 ${index + 1}：`, '') ||
                    '尚未選擇詞條'
                  }}
                </p>
              </div>
            </div>

            <button
              type="button"
              class="add-entry-button"
              @click="addEntry(type)"
            >
              ＋ 新增另一筆{{ symptomConfigs[type].title }}情況
            </button>

            <p class="detail-hint">
              每一筆可以記錄不同部位或不同感受，例如左手麻木、右腳難以出力。
            </p>
          </div>
        </div>

        <div class="score-guide">
          <strong>程度參考</strong>
          <p>1：非常輕微　2：輕微　3：中等　4：嚴重　5：非常嚴重</p>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <span class="section-number">02</span>
          <div>
            <h2>安全狀況確認</h2>
            <p>請確認今天的體溫及出血狀況。</p>
          </div>
        </div>

        <div class="safety-card">
          <label for="temperature">目前體溫（°C）</label>

          <div class="temperature-input">
            <input
              id="temperature"
              v-model.number="temperature"
              type="number"
              min="30"
              max="45"
              step="0.1"
            />
            <span>°C</span>
          </div>

          <p class="hint">
            請輸入實際測量的體溫，例如 36.5。
          </p>
        </div>

        <label class="bleeding-card">
          <input v-model="bleeding" type="checkbox" />

          <span>
            <strong>今天是否有出血情況？</strong>
            <small>例如：不明原因流血、牙齦出血或其他出血狀況。</small>
          </span>
        </label>

        <div v-if="hasRedWarning" class="warning-card">
          <strong>⚠️ 健康警示</strong>

          <p v-if="temperature >= 38">
            您輸入的體溫已達 38°C 或以上。
          </p>

          <p v-if="bleeding">
            您回報有出血情況。
          </p>

          <p>
            化療期間出現發燒或出血可能需要緊急評估。
            請立即聯絡您的治療團隊或依其指示前往急診，
            不要等待系統回覆。若有嚴重不適或大量出血，
            請立即尋求緊急醫療協助。
          </p>
        </div>
      </section>

      <div v-if="errorMessage" class="error-message">
        {{ errorMessage }}
      </div>

      <div class="submit-area">
        <p>提交後，照護團隊即可查看您的健康回報。</p>

        <button
          type="button"
          class="submit-button"
          :disabled="isSubmitting"
          @click="handleSubmit"
        >
          {{ isSubmitting ? '正在提交...' : '送出今日健康回報' }}
        </button>
      </div>
    </section>

    <section v-else class="success-card">
      <div class="success-icon">✓</div>

      <h2>健康回報已完成</h2>

      <p>{{ successMessage }}</p>

      <button
        type="button"
        class="submit-button"
        @click="goHome"
      >
        返回病人首頁
      </button>
    </section>
  </main>
</template>

<style scoped>
.report-page {
  min-height: 100vh;
  background: #f5f7fb;
  padding: 42px 20px 70px;
  color: #253247;
}

.page-header,
.report-container,
.success-card {
  max-width: 850px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  margin-bottom: 28px;
}

.eyebrow {
  color: #6486b5;
  font-size: 12px;
  letter-spacing: 2px;
  font-weight: 700;
}

h1 {
  font-size: 30px;
  margin: 8px 0;
}

.subtitle {
  color: #778397;
  line-height: 1.7;
}

.back-link {
  color: #5279a8;
  text-decoration: none;
  white-space: nowrap;
  padding: 10px 16px;
  border: 1px solid #dce4ee;
  border-radius: 10px;
  background: white;
}

.welcome-card {
  display: flex;
  align-items: center;
  gap: 18px;
  background: white;
  padding: 24px;
  border-radius: 16px;
  margin-bottom: 28px;
  box-shadow: 0 4px 18px rgba(30, 50, 80, 0.04);
}

.welcome-icon {
  width: 50px;
  height: 50px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: #eaf1fb;
  color: #6084b6;
  font-size: 30px;
  flex-shrink: 0;
}

.welcome-card h2 {
  font-size: 18px;
  margin: 0 0 6px;
}

.welcome-card p {
  margin: 0;
  color: #8793a4;
  font-size: 14px;
}

.form-section {
  margin-bottom: 30px;
}

.section-heading {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 18px;
}

.section-number {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  background: #e8eff9;
  color: #5279a8;
  border-radius: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.section-heading h2 {
  margin: 0 0 5px;
  font-size: 19px;
}

.section-heading p {
  margin: 0;
  color: #8994a4;
  font-size: 13px;
}

.symptom-card,
.safety-card,
.bleeding-card {
  display: block;
  background: white;
  padding: 22px;
  border-radius: 14px;
  margin-bottom: 14px;
  border: 1px solid #e9edf3;
}

.symptom-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 700;
}

.symptom-title strong {
  color: #547eae;
}

.symptom-description {
  font-size: 13px;
  color: #8994a4;
  margin: 9px 0 18px;
}

.score-list {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
}

.score-list button {
  border: 1px solid #dce4ee;
  background: #f8fafc;
  color: #68778b;
  border-radius: 10px;
  padding: 13px 5px;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
}

.score-list button.active {
  background: #547eae;
  border-color: #547eae;
  color: white;
}

.detail-box {
  margin-top: 20px;
  padding: 18px;
  border-radius: 12px;
  background: #f3f7fc;
}

.detail-heading {
  margin-bottom: 16px;
}

.detail-heading strong {
  font-size: 16px;
}

.detail-heading p {
  margin: 6px 0 0;
  color: #8491a3;
  font-size: 13px;
  line-height: 1.6;
}

.entry-card {
  background: white;
  border: 1px solid #dfe7f1;
  border-radius: 12px;
  padding: 17px;
  margin-bottom: 14px;
}

.entry-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.entry-title strong {
  color: #547eae;
}

.delete-entry {
  border: none;
  background: #fff0ed;
  color: #b44b3c;
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
}

.option-group {
  margin-bottom: 19px;
}

.option-title {
  font-size: 14px;
  font-weight: 700;
  margin: 0 0 10px;
  color: #3d5068;
}

.option-list {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}

.option-button {
  min-height: 42px;
  padding: 9px 14px;
  border: 1px solid #dce4ee;
  border-radius: 9px;
  background: #f8fafc;
  color: #586a80;
  font-size: 14px;
  cursor: pointer;
  transition: 0.15s;
}

.option-button.selected {
  background: #e5effb;
  color: #315f94;
  border-color: #7197c4;
  font-weight: 700;
}

.other-input label {
  display: block;
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 9px;
}

.other-input textarea {
  width: 100%;
  min-height: 75px;
  padding: 12px;
  border: 1px solid #dce4ee;
  border-radius: 9px;
  resize: vertical;
  font: inherit;
  box-sizing: border-box;
}

.entry-preview {
  margin-top: 15px;
  padding: 12px;
  border-radius: 9px;
  background: #f1f6fc;
  font-size: 13px;
  line-height: 1.7;
}

.entry-preview strong {
  color: #547eae;
}

.entry-preview p {
  margin: 5px 0 0;
  color: #53667d;
  overflow-wrap: anywhere;
}

.add-entry-button {
  width: 100%;
  padding: 13px;
  border: 1px dashed #7d9fc6;
  border-radius: 10px;
  background: white;
  color: #5279a8;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
}

.detail-hint {
  color: #8994a4;
  font-size: 12px;
  line-height: 1.6;
  margin: 12px 0 0;
}

.score-guide {
  background: #edf3fa;
  color: #60758e;
  padding: 16px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.7;
}

.score-guide p {
  margin: 6px 0 0;
}

.safety-card label {
  font-weight: 700;
}

.temperature-input {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
}

.temperature-input input {
  width: 180px;
  padding: 12px;
  border: 1px solid #dce4ee;
  border-radius: 9px;
  font-size: 18px;
}

.temperature-input span {
  font-weight: 700;
  color: #60758e;
}

.hint {
  color: #929dad;
  font-size: 12px;
}

.bleeding-card {
  display: flex;
  align-items: center;
  gap: 13px;
  cursor: pointer;
}

.bleeding-card input {
  width: 20px;
  height: 20px;
  accent-color: #547eae;
  flex-shrink: 0;
}

.bleeding-card span {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bleeding-card small {
  color: #8994a4;
  line-height: 1.6;
}

.warning-card {
  padding: 20px;
  background: #fff0ed;
  border: 1px solid #f4c6bc;
  border-radius: 12px;
  color: #a53d2e;
  line-height: 1.8;
}

.warning-card p {
  margin-bottom: 0;
}

.submit-area {
  text-align: center;
  margin-top: 30px;
}

.submit-area p {
  color: #8994a4;
  font-size: 13px;
}

.submit-button {
  width: 100%;
  max-width: 420px;
  border: none;
  border-radius: 12px;
  padding: 16px;
  background: #547eae;
  color: white;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}

.submit-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-message {
  background: #fff0ed;
  color: #a53d2e;
  padding: 14px;
  border-radius: 10px;
  margin-top: 20px;
}

.success-card {
  background: white;
  border-radius: 18px;
  padding: 55px 25px;
  text-align: center;
  margin-top: 60px;
}

.success-icon {
  width: 65px;
  height: 65px;
  display: grid;
  place-items: center;
  background: #e6f5eb;
  color: #38945c;
  border-radius: 50%;
  margin: 0 auto 20px;
  font-size: 32px;
}

.success-card h2 {
  font-size: 24px;
}

.success-card p {
  color: #778397;
  line-height: 1.8;
  margin-bottom: 28px;
}

@media (max-width: 600px) {
  .report-page {
    padding: 25px 14px 50px;
  }

  .page-header {
    flex-direction: column;
  }

  h1 {
    font-size: 25px;
  }

  .symptom-card,
  .safety-card,
  .bleeding-card {
    padding: 17px;
  }

  .detail-box {
    padding: 13px;
  }

  .entry-card {
    padding: 13px;
  }

  .option-button {
    min-height: 44px;
    padding: 10px 12px;
  }
}
</style>
