
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type {
  SymptomReportRecord,
  RiskLevel,
  ReportStatus,
} from '~/composables/useSymptoms'

definePageMeta({
  middleware: 'auth',
})

const {
  reports,
  isLoadingReports,
  reportsError,
  loadMyReports,
} = useSymptoms()

// 目前展開的紀錄
const expandedReportId = ref<string | null>(null)

// 讀取歷史紀錄
onMounted(() => {
  loadMyReports()
})

// 展開或收合紀錄
function toggleReport(id: string) {
  expandedReportId.value =
    expandedReportId.value === id ? null : id
}

// 格式化時間
function formatDate(value: any) {
  if (!value) return '時間處理中'

  const date = value.toDate
    ? value.toDate()
    : new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '時間資料錯誤'
  }

  return date.toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// 風險等級文字
function getRiskLabel(risk: RiskLevel) {
  const labels: Record<RiskLevel, string> = {
    red: '高風險警示',
    yellow: '需要留意',
    green: '一般紀錄',
  }

  return labels[risk] || '未知狀態'
}

// 風險等級樣式
function getRiskClass(risk: RiskLevel) {
  return `risk-${risk}`
}

// 護理師處理狀態文字
function getStatusLabel(status: ReportStatus) {
  const labels: Record<ReportStatus, string> = {
    unread: '尚未讀取',
    read: '已讀取',
    replied: '已回覆',
  }

  return labels[status] || '未知狀態'
}

// 再次讀取
async function refreshReports() {
  await loadMyReports()
}

// 返回首頁
function goHome() {
  navigateTo('/patient')
}
</script>

<template>
  <main class="journal-page">

    <header class="page-header">
      <div>
        <p class="eyebrow">PATIENT HEALTH DIARY</p>
        <h1>健康日誌</h1>
        <p class="subtitle">
          查看您過去的症狀紀錄，了解身體狀況的變化。
        </p>
      </div>

      <NuxtLink to="/patient" class="back-link">
        返回首頁
      </NuxtLink>
    </header>

    <section class="summary-card">
      <div class="summary-icon">♡</div>

      <div>
        <h2>我的健康紀錄</h2>
        <p>
          目前共有
          <strong>{{ reports.length }}</strong>
          筆健康回報。
        </p>
      </div>

      <button
        type="button"
        class="refresh-button"
        :disabled="isLoadingReports"
        @click="refreshReports"
      >
        {{ isLoadingReports ? '讀取中...' : '重新整理' }}
      </button>
    </section>

    <div
      v-if="reportsError"
      class="error-message"
    >
      {{ reportsError }}

      <button
        type="button"
        @click="refreshReports"
      >
        重新載入
      </button>
    </div>

    <div
      v-if="isLoadingReports && reports.length === 0"
      class="empty-card"
    >
      <p>正在讀取您的健康紀錄...</p>
    </div>

    <div
      v-else-if="!isLoadingReports && reports.length === 0 && !reportsError"
      class="empty-card"
    >
      <div class="empty-icon">♡</div>

      <h2>目前還沒有健康紀錄</h2>

      <p>
        完成今日症狀回報後，您的紀錄就會出現在這裡。
      </p>

      <NuxtLink
        to="/patient/report"
        class="primary-button"
      >
        填寫今日健康回報
      </NuxtLink>
    </div>

    <section v-else class="history-section">

      <div class="history-heading">
        <div>
          <h2>歷史回報</h2>
          <p>依照回報時間，由最新到最舊排列。</p>
        </div>
      </div>

      <article
        v-for="report in reports"
        :key="report.id"
        class="report-card"
      >

        <button
          type="button"
          class="report-main"
          @click="toggleReport(report.id)"
        >
          <div class="report-date">
            <span class="date-label">回報時間</span>
            <strong>{{ formatDate(report.createdAt) }}</strong>
          </div>

          <div class="report-status-row">
            <span
              class="risk-badge"
              :class="getRiskClass(report.riskLevel)"
            >
              {{ getRiskLabel(report.riskLevel) }}
            </span>

            <span class="care-status">
              {{ getStatusLabel(report.status) }}
            </span>
          </div>

          <span class="expand-icon">
            {{ expandedReportId === report.id ? '−' : '+' }}
          </span>
        </button>

        <div class="score-grid">
          <div class="score-item">
            <span>疼痛</span>
            <strong>{{ report.pain }} / 5</strong>
          </div>

          <div class="score-item">
            <span>疲倦</span>
            <strong>{{ report.fatigue }} / 5</strong>
          </div>

          <div class="score-item">
            <span>噁心</span>
            <strong>{{ report.nausea }} / 5</strong>
          </div>

          <div class="score-item">
            <span>手腳麻木</span>
            <strong>{{ report.numbness }} / 5</strong>
          </div>
        </div>

        <div class="basic-info">
          <div>
            <span>體溫</span>
            <strong>{{ report.temperature }} °C</strong>
          </div>

          <div>
            <span>出血狀況</span>
            <strong :class="{ bleeding: report.bleeding }">
              {{ report.bleeding ? '有出血' : '沒有出血' }}
            </strong>
          </div>
        </div>

        <div
          v-if="expandedReportId === report.id"
          class="detail-section"
        >
          <h3>症狀補充描述</h3>

          <div
            v-if="
              report.details?.pain ||
              report.details?.fatigue ||
              report.details?.nausea ||
              report.details?.numbness
            "
            class="detail-list"
          >
            <div v-if="report.details?.pain">
              <strong>疼痛：</strong>
              {{ report.details.pain }}
            </div>

            <div v-if="report.details?.fatigue">
              <strong>疲倦：</strong>
              {{ report.details.fatigue }}
            </div>

            <div v-if="report.details?.nausea">
              <strong>噁心：</strong>
              {{ report.details.nausea }}
            </div>

            <div v-if="report.details?.numbness">
              <strong>手腳麻木：</strong>
              {{ report.details.numbness }}
            </div>
          </div>

          <p v-else class="no-detail">
            本次沒有填寫其他症狀描述。
          </p>

          <div
            v-if="report.riskLevel === 'red'"
            class="detail-warning"
          >
            本次紀錄包含需要立即注意的警示條件。
            請依照醫療團隊指示尋求醫療協助，不要等待系統訊息。
          </div>
        </div>

        <button
          type="button"
          class="expand-button"
          @click="toggleReport(report.id)"
        >
          {{ expandedReportId === report.id ? '收合詳細資料' : '查看詳細資料' }}
        </button>

      </article>
    </section>

    <div class="bottom-actions">
      <NuxtLink
        to="/patient/report"
        class="primary-button"
      >
        填寫新的健康回報
      </NuxtLink>

      <button
        type="button"
        class="secondary-button"
        @click="goHome"
      >
        返回病人首頁
      </button>
    </div>

  </main>
</template>

<style scoped>
.journal-page {
  min-height: 100vh;
  background: #f5f7fb;
  padding: 42px 20px 70px;
  color: #253247;
}

.page-header,
.summary-card,
.history-section,
.empty-card,
.bottom-actions,
.error-message {
  max-width: 850px;
  margin-left: auto;
  margin-right: auto;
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

.summary-card {
  display: flex;
  align-items: center;
  gap: 16px;
  background: white;
  padding: 22px;
  border-radius: 15px;
  margin-bottom: 30px;
  box-shadow: 0 4px 18px rgba(30, 50, 80, 0.04);
}

.summary-icon {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  background: #eaf1fb;
  color: #6084b6;
  border-radius: 13px;
  font-size: 27px;
}

.summary-card h2 {
  font-size: 17px;
  margin: 0 0 6px;
}

.summary-card p {
  color: #8994a4;
  margin: 0;
  font-size: 13px;
}

.summary-card strong {
  color: #547eae;
}

.refresh-button {
  margin-left: auto;
  background: #eef3f9;
  border: none;
  padding: 10px 15px;
  border-radius: 9px;
  color: #547eae;
  font-weight: 700;
  cursor: pointer;
}

.refresh-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.history-heading {
  margin-bottom: 18px;
}

.history-heading h2 {
  margin: 0 0 6px;
  font-size: 20px;
}

.history-heading p {
  margin: 0;
  font-size: 13px;
  color: #8994a4;
}

.report-card {
  background: white;
  border: 1px solid #e9edf3;
  border-radius: 14px;
  padding: 20px;
  margin-bottom: 15px;
  box-shadow: 0 3px 12px rgba(30, 50, 80, 0.03);
}

.report-main {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 15px;
  text-align: left;
  background: transparent;
  border: none;
  padding: 0;
  cursor: pointer;
}

.report-date {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.date-label {
  color: #929dad;
  font-size: 12px;
}

.report-date strong {
  font-size: 14px;
}

.report-status-row {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-left: auto;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.risk-badge,
.care-status {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.risk-red {
  color: #b34439;
  background: #fff0ed;
}

.risk-yellow {
  color: #9a701f;
  background: #fff7df;
}

.risk-green {
  color: #36845a;
  background: #eaf6ee;
}

.care-status {
  color: #64809e;
  background: #edf3fa;
}

.expand-icon {
  font-size: 22px;
  color: #8290a3;
  flex-shrink: 0;
}

.score-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-top: 20px;
}

.score-item {
  display: flex;
  flex-direction: column;
  gap: 7px;
  background: #f7f9fc;
  padding: 13px;
  border-radius: 9px;
}

.score-item span,
.basic-info span {
  font-size: 12px;
  color: #8994a4;
}

.score-item strong {
  color: #547eae;
  font-size: 16px;
}

.basic-info {
  display: flex;
  gap: 30px;
  margin-top: 16px;
}

.basic-info > div {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.basic-info strong {
  font-size: 14px;
}

.bleeding {
  color: #b34439;
}

.detail-section {
  margin-top: 18px;
  padding: 18px;
  border-radius: 10px;
  background: #f3f7fc;
}

.detail-section h3 {
  font-size: 15px;
  margin: 0 0 13px;
}

.detail-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: #65758b;
  font-size: 14px;
  line-height: 1.7;
}

.detail-list strong {
  color: #34445b;
}

.no-detail {
  color: #8994a4;
  font-size: 13px;
}

.detail-warning {
  margin-top: 15px;
  color: #a53d2e;
  background: #fff0ed;
  padding: 13px;
  border-radius: 9px;
  font-size: 13px;
  line-height: 1.7;
}

.expand-button {
  margin-top: 16px;
  background: transparent;
  border: none;
  color: #547eae;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.empty-card {
  background: white;
  padding: 50px 25px;
  text-align: center;
  border-radius: 16px;
}

.empty-icon {
  width: 58px;
  height: 58px;
  display: grid;
  place-items: center;
  margin: 0 auto 18px;
  background: #eaf1fb;
  color: #6084b6;
  border-radius: 50%;
  font-size: 30px;
}

.empty-card h2 {
  font-size: 19px;
}

.empty-card p {
  color: #8994a4;
  font-size: 14px;
  line-height: 1.7;
  margin-bottom: 23px;
}

.error-message {
  padding: 15px;
  border-radius: 10px;
  background: #fff0ed;
  color: #a53d2e;
  margin-bottom: 20px;
  line-height: 1.7;
}

.error-message button {
  display: block;
  margin-top: 10px;
  border: none;
  background: transparent;
  color: #a53d2e;
  font-weight: 700;
  cursor: pointer;
}

.primary-button,
.secondary-button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  padding: 14px 22px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.primary-button {
  border: none;
  background: #547eae;
  color: white;
}

.secondary-button {
  border: 1px solid #dce4ee;
  background: white;
  color: #60758e;
}

.bottom-actions {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 35px;
  flex-wrap: wrap;
}

@media (max-width: 600px) {
  .journal-page {
    padding: 25px 14px 50px;
  }

  .page-header {
    flex-direction: column;
  }

  h1 {
    font-size: 25px;
  }

  .summary-card {
    flex-wrap: wrap;
  }

  .refresh-button {
    margin-left: 0;
  }

  .report-card {
    padding: 15px;
  }

  .report-main {
    flex-wrap: wrap;
  }

  .report-status-row {
    margin-left: 0;
    justify-content: flex-start;
  }

  .score-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .basic-info {
    gap: 20px;
  }
}
</style>
