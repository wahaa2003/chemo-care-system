
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import {
  useDailyJournal,
  type DailyJournalChecklist,
} from '~/composables/useDailyJournal'

definePageMeta({
  middleware: 'auth',
})

const {
  isLoading,
  isSaving,
  errorMessage,
  loadDailyJournal,
  saveDailyJournal,
} = useDailyJournal()

// 保留目前 Firebase 的五個欄位，避免影響既有資料結構
const checklist = ref<DailyJournalChecklist>({
  water: false,
  nutrition: false,
  activity: false,
  rest: false,
  oralCare: false,
})

const successMessage = ref('')

// 每日照護項目
const checklistItems = [
  {
    key: 'water',
    icon: '💧',
    title: '補充足夠水分',
    description: '依照醫療團隊建議補充水分，留意是否有脫水情形。',
    tips: [
      '少量多次補充水分，避免一次喝太多造成不適。',
      '若有噁心，可以嘗試少量、分次飲用。',
      '留意口乾、尿量明顯減少或尿液顏色變深等情況。',
    ],
  },
  {
    key: 'nutrition',
    icon: '🥗',
    title: '維持營養與飲食衛生',
    description: '依照食慾調整進食方式，同時注意食品清潔與安全。',
    tips: [
      '食慾不好時，可依身體狀況採少量多餐。',
      '適度攝取蛋白質與熱量，選擇容易入口的食物。',
      '食物充分煮熟，注意食材清潔與保存。',
      '若持續吃不下或體重明顯下降，請告知醫療團隊。',
    ],
  },
  {
    key: 'activity',
    icon: '🚶',
    title: '適度活動並注意安全',
    description: '依照當天體力安排活動，不勉強自己完成運動量。',
    tips: [
      '體力允許時，可進行短時間散步或簡單伸展。',
      '感到疲倦時適度休息，不需要勉強運動。',
      '若手腳麻木、頭暈或走路不穩，請放慢動作並避免跌倒。',
      '避免容易碰撞、受傷或造成出血的活動。',
    ],
  },
  {
    key: 'rest',
    icon: '🌙',
    title: '充分休息與遵照治療指示',
    description: '安排足夠休息，並依照醫療團隊指示服藥及回診。',
    tips: [
      '依照身體狀況安排休息與睡眠。',
      '按照醫囑使用止吐藥及其他處方藥物。',
      '不要自行停藥、增加劑量或使用未經確認的藥物。',
      '依照預約時間回診及接受抽血檢查。',
    ],
  },
  {
    key: 'oralCare',
    icon: '🪥',
    title: '做好口腔清潔與感染預防',
    description: '保持口腔及個人衛生，降低感染風險。',
    tips: [
      '使用柔軟牙刷輕柔清潔牙齒及牙齦。',
      '依照醫療團隊建議進行口腔清潔。',
      '飯前、如廁後及接觸髒污物品後清潔雙手。',
      '盡量避免接觸有發燒、咳嗽或其他感染症狀的人。',
      '留意口腔破皮、潰瘍或疼痛是否影響進食。',
    ],
  },
] as const

type ChecklistKey = keyof DailyJournalChecklist

// 已完成數量
const completedCount = computed(() => {
  return Object.values(checklist.value).filter(Boolean).length
})

// 完成百分比
const completionPercentage = computed(() => {
  return (completedCount.value / checklistItems.length) * 100
})

// 是否完成全部
const allCompleted = computed(() => {
  return completedCount.value === checklistItems.length
})

// 今日日期
const today = computed(() => {
  return new Date().toLocaleDateString('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
})

// 載入今日紀錄
async function loadChecklist() {
  successMessage.value = ''

  try {
    const result = await loadDailyJournal()

    if (result) {
      checklist.value = {
        water: result.water,
        nutrition: result.nutrition,
        activity: result.activity,
        rest: result.rest,
        oralCare: result.oralCare,
      }
    } else {
      checklist.value = {
        water: false,
        nutrition: false,
        activity: false,
        rest: false,
        oralCare: false,
      }
    }
  } catch (error) {
    console.error('讀取每日照護清單失敗：', error)
  }
}

// 儲存今日紀錄
async function saveChecklist() {
  successMessage.value = ''

  try {
    const success = await saveDailyJournal({
      ...checklist.value,
    })

    if (success) {
      successMessage.value = '今日照護紀錄已成功儲存，辛苦了！'
    }
  } catch (error) {
    console.error('儲存每日照護清單失敗：', error)
  }
}

// 修改勾選時清除舊提示
function handleChecklistChange() {
  successMessage.value = ''
}

// 返回病人首頁
function goHome() {
  navigateTo('/patient')
}

onMounted(() => {
  loadChecklist()
})
</script>

<template>
  <main class="checklist-page">

    <!-- 頁面標題 -->

    <header class="page-header">
      <div>
        <p class="eyebrow">DAILY SELF-CARE CHECKLIST</p>

        <h1>居家照護清單</h1>

        <p class="subtitle">
          每天花一點時間照顧自己，讓治療期間的生活更安心。
        </p>
      </div>

      <NuxtLink
        to="/patient"
        class="back-link"
      >
        返回首頁
      </NuxtLink>
    </header>

    <!-- 今日照護卡片 -->

    <section class="daily-card">

      <div class="daily-heading">
        <div>
          <p class="section-label">
            TODAY'S CARE
          </p>

          <h2>今日生活照護</h2>

          <p class="date-text">
            {{ today }}
          </p>
        </div>

        <div class="heart-icon">
          ♡
        </div>
      </div>

      <!-- 載入中 -->

      <div
        v-if="isLoading"
        class="loading-state"
      >
        正在讀取今日照護紀錄...
      </div>

      <template v-else>

        <!-- 完成進度 -->

        <section class="progress-section">

          <div class="progress-info">
            <div>
              <span class="progress-title">
                今日照護紀錄
              </span>

              <div class="progress-number">
                {{ completedCount }}
                <span>/ {{ checklistItems.length }} 項</span>
              </div>
            </div>

            <div
              class="percentage"
              :class="{ complete: allCompleted }"
            >
              {{ Math.round(completionPercentage) }}%
            </div>
          </div>

          <div class="progress-bar">
            <div
              class="progress-bar-fill"
              :style="{ width: `${completionPercentage}%` }"
            ></div>
          </div>

          <p
            v-if="allCompleted"
            class="progress-feedback completed"
          >
            ♡ 太棒了！今天已完成所有照護紀錄，請繼續依照自己的體力照顧自己。
          </p>

          <p
            v-else
            class="progress-feedback"
          >
            不需要勉強自己，依照今天的身體狀況逐項完成即可。
          </p>

        </section>

        <!-- 照護項目 -->

        <section class="checklist-list">

          <label
            v-for="item in checklistItems"
            :key="item.key"
            class="checklist-item"
            :class="{ checked: checklist[item.key as ChecklistKey] }"
          >

            <input
              v-model="checklist[item.key as ChecklistKey]"
              type="checkbox"
              @change="handleChecklistChange"
            />

            <span class="item-icon">
              {{ item.icon }}
            </span>

            <span class="item-content">
              <strong>{{ item.title }}</strong>

              <span class="item-description">
                {{ item.description }}
              </span>

              <span class="item-tips">
                <span
                  v-for="(tip, index) in item.tips"
                  :key="index"
                  class="tip-line"
                >
                  • {{ tip }}
                </span>
              </span>
            </span>

            <span class="check-mark">
              {{ checklist[item.key as ChecklistKey] ? '✓' : '' }}
            </span>

          </label>

        </section>

        <!-- 儲存 -->

        <div class="save-area">

          <button
            type="button"
            class="save-button"
            :disabled="isSaving"
            @click="saveChecklist"
          >
            {{ isSaving ? '儲存中...' : '儲存今日照護紀錄' }}
          </button>

          <p
            v-if="successMessage"
            class="success-message"
          >
            {{ successMessage }}
          </p>

          <p
            v-if="errorMessage"
            class="error-message"
          >
            {{ errorMessage }}
          </p>

        </div>

      </template>

    </section>

    <!-- 重要病安提醒 -->

    <section class="safety-card">
      <div class="safety-icon">⚠️</div>

      <div>
        <h3>重要健康安全提醒</h3>

        <p>
          化療期間可能因白血球下降而增加感染風險。
          若體溫達 38°C 或以上、出現寒顫或其他感染徵象，
          請立即依照醫療團隊提供的緊急聯絡方式聯繫醫療團隊，
          不要只在系統填寫紀錄或等待護理師回覆。
        </p>

        <p>
          若有呼吸困難、持續出血、意識改變等嚴重情況，
          請立即尋求緊急醫療協助。
        </p>
      </div>
    </section>

    <!-- 照護提醒 -->

    <section class="reminder-card">
      <div class="reminder-icon">♡</div>

      <div>
        <h3>給自己的提醒</h3>

        <p>
          每個人的治療方式與身體狀況不同，
          請以醫師及護理師提供的個別照護指示為主。
          如果今天感到疲倦，沒有完成所有項目也沒關係。
          記得透過每日症狀回報紀錄身體變化，讓醫療團隊更了解你的狀況。
        </p>
      </div>
    </section>

    <!-- 底部 -->

    <footer class="page-footer">
      <button
        type="button"
        class="secondary-button"
        @click="goHome"
      >
        返回病人首頁
      </button>
    </footer>

  </main>
</template>

<style scoped>
.checklist-page {
  min-height: 100vh;
  padding: 38px 22px 65px;
  background: #fbf5ed;
  color: #493d35;
  font-size: 17px;
}

.page-header,
.daily-card,
.reminder-card,
.safety-card,
.page-footer {
  width: 100%;
  max-width: 850px;
  margin-left: auto;
  margin-right: auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  margin-bottom: 30px;
}

.eyebrow {
  color: #b47d63;
  font-size: 0.85rem;
  letter-spacing: 1.6px;
  font-weight: 700;
  margin-bottom: 10px;
}

.page-header h1 {
  font-size: 2.1rem;
  font-weight: 700;
  color: #493d35;
  margin: 0 0 10px;
}

.subtitle {
  color: #88776b;
  font-size: 1.05rem;
  line-height: 1.8;
}

.back-link {
  padding: 11px 18px;
  border: 1px solid #e8d7c8;
  border-radius: 10px;
  background: #fffdf9;
  color: #906a55;
  text-decoration: none;
  white-space: nowrap;
  font-size: 0.95rem;
}

.daily-card {
  padding: 30px;
  border: 1px solid #eddfd2;
  border-radius: 18px;
  background: #fffdf9;
  box-shadow: 0 6px 20px rgba(119, 82, 56, 0.055);
}

.daily-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 27px;
}

.section-label {
  color: #b47d63;
  font-size: 0.8rem;
  letter-spacing: 1.5px;
  font-weight: 700;
  margin-bottom: 8px;
}

.daily-heading h2 {
  font-size: 1.5rem;
  font-weight: 700;
  color: #594439;
  margin-bottom: 8px;
}

.date-text {
  color: #927f72;
  font-size: 0.95rem;
}

.heart-icon {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border-radius: 17px;
  background: #f8e9df;
  color: #b97861;
  font-size: 32px;
}

.progress-section {
  padding: 23px;
  border-radius: 14px;
  background: #f8eee5;
  margin-bottom: 25px;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.progress-title {
  color: #866e5e;
  font-size: 0.95rem;
}

.progress-number {
  margin-top: 7px;
  color: #a66e55;
  font-size: 2rem;
  font-weight: 700;
}

.progress-number span {
  font-size: 1rem;
  font-weight: 500;
  color: #927f72;
}

.percentage {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border: 3px solid #d9b49e;
  border-radius: 50%;
  color: #a66e55;
  font-size: 0.95rem;
  font-weight: 700;
}

.percentage.complete {
  border-color: #a9c5a9;
  background: #edf4e9;
  color: #62845f;
}

.progress-bar {
  height: 11px;
  background: #eadbd0;
  border-radius: 20px;
  margin-top: 18px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  border-radius: 20px;
  background: #c68d73;
  transition: width 0.25s ease;
}

.progress-feedback {
  margin-top: 13px;
  color: #8b7668;
  font-size: 0.9rem;
  line-height: 1.7;
}

.progress-feedback.completed {
  color: #62845f;
}

.checklist-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.checklist-item {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 19px;
  border: 1px solid #eddfd2;
  border-radius: 14px;
  background: #fffdf9;
  cursor: pointer;
  transition: 0.2s ease;
}

.checklist-item:hover {
  border-color: #d5ad97;
  background: #fffaf5;
}

.checklist-item.checked {
  border-color: #d1dfc9;
  background: #f4f7ef;
}

.checklist-item input {
  width: 24px;
  height: 24px;
  margin-top: 14px;
  accent-color: #b97861;
  cursor: pointer;
  flex-shrink: 0;
}

.item-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: #f8e9df;
  font-size: 25px;
  flex-shrink: 0;
}

.checked .item-icon {
  background: #e8efdf;
}

.item-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.item-content strong {
  color: #594439;
  font-size: 1.05rem;
  font-weight: 700;
}

.item-description {
  color: #88776b;
  font-size: 0.92rem;
  line-height: 1.7;
}

.item-tips {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 5px;
  padding-top: 10px;
  border-top: 1px solid #f0e5db;
}

.tip-line {
  color: #927f72;
  font-size: 0.85rem;
  line-height: 1.7;
}

.check-mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin-top: 10px;
  border: 1px solid #e5d6c9;
  border-radius: 50%;
  color: white;
  flex-shrink: 0;
  font-size: 17px;
}

.checked .check-mark {
  background: #8ba27b;
  border-color: #8ba27b;
}

.save-area {
  text-align: center;
  margin-top: 28px;
}

.save-button {
  width: 100%;
  max-width: 390px;
  padding: 17px 22px;
  border: none;
  border-radius: 12px;
  background: #b97861;
  color: white;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
}

.save-button:hover {
  background: #a56650;
}

.save-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.success-message {
  margin-top: 15px;
  color: #64865e;
  font-size: 0.95rem;
}

.error-message {
  margin-top: 15px;
  color: #a34836;
  font-size: 0.95rem;
}

.safety-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-top: 24px;
  padding: 23px;
  border: 1px solid #e9c8b9;
  border-left: 4px solid #bd6d56;
  border-radius: 0 13px 13px 0;
  background: #fff4ef;
}

.safety-icon {
  font-size: 25px;
  flex-shrink: 0;
}

.safety-card h3 {
  margin-bottom: 9px;
  color: #994e3d;
  font-size: 1.1rem;
}

.safety-card p {
  color: #805d51;
  font-size: 0.93rem;
  line-height: 1.9;
  margin-bottom: 8px;
}

.safety-card p:last-child {
  margin-bottom: 0;
}

.reminder-card {
  display: flex;
  align-items: flex-start;
  gap: 17px;
  margin-top: 24px;
  padding: 23px;
  border-left: 4px solid #c68d73;
  border-radius: 0 13px 13px 0;
  background: #f5e8dc;
}

.reminder-icon {
  color: #b97861;
  font-size: 28px;
}

.reminder-card h3 {
  margin-bottom: 9px;
  color: #594439;
  font-size: 1.15rem;
}

.reminder-card p {
  color: #806d60;
  font-size: 0.95rem;
  line-height: 1.9;
}

.page-footer {
  display: flex;
  justify-content: center;
  margin-top: 30px;
}

.secondary-button {
  padding: 13px 22px;
  border: 1px solid #e8d7c8;
  border-radius: 10px;
  background: #fffdf9;
  color: #906a55;
  cursor: pointer;
  font-size: 0.95rem;
}

.loading-state {
  padding: 45px 15px;
  color: #88776b;
  text-align: center;
  font-size: 1rem;
}

@media (max-width: 600px) {
  .checklist-page {
    padding: 24px 15px 42px;
  }

  .page-header {
    flex-direction: column;
  }

  .page-header h1 {
    font-size: 1.8rem;
  }

  .daily-card {
    padding: 19px;
  }

  .checklist-item {
    gap: 11px;
    padding: 14px;
  }

  .item-icon {
    width: 42px;
    height: 42px;
    font-size: 21px;
  }

  .item-content strong {
    font-size: 0.95rem;
  }

  .item-description {
    font-size: 0.85rem;
  }

  .tip-line {
    font-size: 0.82rem;
  }

  .checklist-item input {
    width: 22px;
    height: 22px;
  }

  .safety-card,
  .reminder-card {
    padding: 17px;
  }
}
</style>
