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
        processed: '已處理',
    }

    return labels[status] || '未知狀態'
}


function getAppetiteLabel(value?: string) {
    const labels: Record<string, string> = {
        normal: '正常',
        reduced: '比平常差',
        poor: '幾乎沒有食慾',
    }

    return labels[value ?? ''] || '未記錄'
}

function getFoodIntakeLabel(value?: string) {
    const labels: Record<string, string> = {
        normal: '和平常差不多',
        half: '約平常的一半',
        little: '只能吃少量',
        none: '幾乎無法進食',
    }

    return labels[value ?? ''] || '未記錄'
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

            <button type="button" class="refresh-button" :disabled="isLoadingReports" @click="refreshReports">
                {{ isLoadingReports ? '讀取中...' : '重新整理' }}
            </button>
        </section>

        <div v-if="reportsError" class="error-message">
            {{ reportsError }}

            <button type="button" @click="refreshReports">
                重新載入
            </button>
        </div>

        <div v-if="isLoadingReports && reports.length === 0" class="empty-card">
            <p>正在讀取您的健康紀錄...</p>
        </div>

        <div v-else-if="!isLoadingReports && reports.length === 0 && !reportsError" class="empty-card">
            <div class="empty-icon">♡</div>

            <h2>目前還沒有健康紀錄</h2>

            <p>
                完成今日症狀回報後，您的紀錄就會出現在這裡。
            </p>

            <NuxtLink to="/patient/report" class="primary-button">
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

            <article v-for="report in reports" :key="report.id" class="report-card">

                <button type="button" class="report-main" @click="toggleReport(report.id)">
                    <div class="report-date">
                        <span class="date-label">回報時間</span>
                        <strong>{{ formatDate(report.createdAt) }}</strong>
                    </div>

                    <div class="report-status-row">
                        <span class="risk-badge" :class="getRiskClass(report.riskLevel)">
                            {{ getRiskLabel(report.riskLevel) }}
                        </span>

                        <span class="care-status" :class="'care-status-' + report.status" :title="report.status === 'processed'
                            ? '護理團隊已將這筆症狀回報標記為已處理'
                            : ''">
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

                <div v-if="expandedReportId === report.id" class="detail-section">
                    <h3>症狀補充描述</h3>

                    <div v-if="
                        report.details?.pain ||
                        report.details?.fatigue ||
                        report.details?.nausea ||
                        report.details?.numbness
                    " class="detail-list">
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

                    <div v-if="report.riskLevel === 'red'" class="detail-warning">
                        本次紀錄包含需要立即注意的警示條件。
                        請依照醫療團隊指示尋求醫療協助，不要等待系統訊息。
                    </div>


                    <div class="additional-detail">
                        <h3>其他身體狀況</h3>

                        <template v-if="report.additionalSymptoms">
                            <div class="detail-list">
                                <div>
                                    <strong>嘔吐次數：</strong>
                                    {{ report.additionalSymptoms.vomitingCount ?? 0 }} 次
                                </div>

                                <div>
                                    <strong>腹瀉次數：</strong>
                                    {{ report.additionalSymptoms.diarrheaCount ?? 0 }} 次
                                </div>

                                <div>
                                    <strong>便祕：</strong>
                                    {{ report.additionalSymptoms.constipation ? '有' : '無' }}
                                </div>

                                <div>
                                    <strong>口腔破損：</strong>
                                    {{ report.additionalSymptoms.mouthSores ? '有' : '無' }}
                                </div>

                                <div>
                                    <strong>吞嚥困難：</strong>
                                    {{ report.additionalSymptoms.swallowingDifficulty ? '有' : '無' }}
                                </div>

                                <div>
                                    <strong>畏寒：</strong>
                                    {{ report.additionalSymptoms.chills ? '有' : '無' }}
                                </div>

                                <div>
                                    <strong>呼吸困難：</strong>
                                    {{ report.additionalSymptoms.shortnessOfBreath ? '有' : '無' }}
                                </div>

                                <div>
                                    <strong>食慾：</strong>
                                    {{ getAppetiteLabel(report.additionalSymptoms.appetite) }}
                                </div>

                                <div>
                                    <strong>進食量：</strong>
                                    {{ getFoodIntakeLabel(report.additionalSymptoms.foodIntake) }}
                                </div>

                                <div>
                                    <strong>飲水量：</strong>
                                    {{ report.additionalSymptoms.fluidIntakeMl ?? 0 }} ml
                                </div>

                                <div>
                                    <strong>尿量減少：</strong>
                                    {{ report.additionalSymptoms.urineReduced ? '有' : '無' }}
                                </div>

                                <div>
                                    <strong>不明原因瘀青：</strong>
                                    {{ report.additionalSymptoms.bruising ? '有' : '無' }}
                                </div>
                            </div>

                            <div v-if="report.additionalSymptoms.notes" class="additional-notes">
                                <strong>其他補充：</strong>
                                <p>{{ report.additionalSymptoms.notes }}</p>
                            </div>
                        </template>

                        <p v-else class="no-detail">
                            此筆紀錄為舊版回報，沒有新增項目的資料。
                        </p>
                    </div>


                </div>

                <button type="button" class="expand-button" @click="toggleReport(report.id)">
                    {{ expandedReportId === report.id ? '收合詳細資料' : '查看詳細資料' }}
                </button>

            </article>
        </section>

        <div class="bottom-actions">
            <NuxtLink to="/patient/report" class="primary-button">
                填寫新的健康回報
            </NuxtLink>

            <button type="button" class="secondary-button" @click="goHome">
                返回病人首頁
            </button>
        </div>

    </main>
</template>

<style scoped>
.journal-page {
    min-height: 100vh;
    background: #fbf5ed;
    padding: 42px 20px 70px;
    color: #493d35;
    font-size: 17px;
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
    color: #b47d63;
    font-size: 14px;
    letter-spacing: 2px;
    font-weight: 700;
}

h1 {
    font-size: 34px;
    color: #493d35;
    margin: 8px 0;
}

.subtitle {
    color: #88776b;
    font-size: 17px;
    line-height: 1.8;
}

.back-link {
    color: #95664f;
    text-decoration: none;
    white-space: nowrap;
    padding: 12px 17px;
    border: 1px solid #ead9ca;
    border-radius: 10px;
    background: #fffdf9;
    font-size: 16px;
}

.summary-card {
    display: flex;
    align-items: center;
    gap: 17px;
    background: #fffdf9;
    padding: 24px;
    border: 1px solid #eddfd2;
    border-radius: 16px;
    margin-bottom: 30px;
    box-shadow: 0 5px 18px rgba(119, 82, 56, 0.05);
}

.summary-icon {
    width: 54px;
    height: 54px;
    display: grid;
    place-items: center;
    background: #f8e9df;
    color: #b97861;
    border-radius: 15px;
    font-size: 30px;
    flex-shrink: 0;
}

.summary-card h2 {
    font-size: 20px;
    color: #594439;
    margin: 0 0 7px;
}

.summary-card p {
    color: #88776b;
    margin: 0;
    font-size: 15px;
}

.summary-card strong {
    color: #a66e55;
}

.refresh-button {
    margin-left: auto;
    background: #f5e8dc;
    border: none;
    padding: 12px 17px;
    border-radius: 10px;
    color: #95664f;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
}

.refresh-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

.history-heading {
    margin-bottom: 19px;
}

.history-heading h2 {
    margin: 0 0 7px;
    font-size: 23px;
    color: #594439;
}

.history-heading p {
    margin: 0;
    font-size: 15px;
    color: #927f72;
}

.report-card {
    background: #fffdf9;
    border: 1px solid #eddfd2;
    border-radius: 16px;
    padding: 22px;
    margin-bottom: 17px;
    box-shadow: 0 4px 14px rgba(119, 82, 56, 0.04);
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
    gap: 7px;
}

.date-label {
    color: #9a8576;
    font-size: 14px;
}

.report-date strong {
    color: #594439;
    font-size: 16px;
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
    padding: 8px 12px;
    border-radius: 20px;
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
}

.risk-red {
    color: #a33f32;
    background: #ffebe5;
}

.risk-yellow {
    color: #956b25;
    background: #fff2d9;
}

.risk-green {
    color: #54794e;
    background: #edf4e8;
}

.care-status {
    color: #8b654f;
    background: #f6e9df;
}

.expand-icon {
    font-size: 25px;
    color: #a87960;
    flex-shrink: 0;
}

.score-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 11px;
    margin-top: 22px;
}

.score-item {
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: #faf2ea;
    padding: 15px;
    border-radius: 11px;
}

.score-item span,
.basic-info span {
    font-size: 14px;
    color: #927f72;
}

.score-item strong {
    color: #a66e55;
    font-size: 19px;
}

.basic-info {
    display: flex;
    gap: 32px;
    margin-top: 18px;
}

.basic-info>div {
    display: flex;
    flex-direction: column;
    gap: 7px;
}

.basic-info strong {
    color: #594439;
    font-size: 16px;
}

.bleeding {
    color: #b34439 !important;
}

.detail-section {
    margin-top: 20px;
    padding: 21px;
    border-radius: 13px;
    background: #faf2ea;
}

.detail-section h3 {
    font-size: 18px;
    color: #594439;
    margin: 0 0 15px;
}

.detail-list {
    display: flex;
    flex-direction: column;
    gap: 11px;
    color: #806d60;
    font-size: 16px;
    line-height: 1.8;
}

.detail-list strong {
    color: #594439;
}

.no-detail {
    color: #927f72;
    font-size: 15px;
    line-height: 1.8;
}

.detail-warning {
    margin-top: 16px;
    color: #a34836;
    background: #fff0e9;
    border: 1px solid #edc9bd;
    padding: 15px;
    border-radius: 10px;
    font-size: 15px;
    line-height: 1.8;
}

.additional-detail {
    margin-top: 22px;
    padding-top: 20px;
    border-top: 1px solid #eadbce;
}

.additional-detail h3 {
    font-size: 18px;
    margin: 0 0 15px;
    color: #594439;
}

.additional-notes {
    margin-top: 16px;
    padding: 15px;
    border-radius: 10px;
    background: #fffdf9;
    color: #806d60;
    font-size: 15px;
    line-height: 1.8;
    overflow-wrap: anywhere;
}

.additional-notes p {
    margin: 7px 0 0;
    white-space: pre-wrap;
}

.expand-button {
    margin-top: 18px;
    background: transparent;
    border: none;
    color: #a66e55;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    padding: 8px 0;
}

.empty-card {
    background: #fffdf9;
    border: 1px solid #eddfd2;
    padding: 55px 25px;
    text-align: center;
    border-radius: 17px;
}

.empty-icon {
    width: 65px;
    height: 65px;
    display: grid;
    place-items: center;
    margin: 0 auto 19px;
    background: #f8e9df;
    color: #b97861;
    border-radius: 50%;
    font-size: 33px;
}

.empty-card h2 {
    font-size: 22px;
    color: #594439;
}

.empty-card p {
    color: #88776b;
    font-size: 16px;
    line-height: 1.8;
    margin-bottom: 25px;
}

.error-message {
    padding: 16px;
    border-radius: 11px;
    background: #fff0e9;
    color: #a34836;
    margin-bottom: 20px;
    font-size: 15px;
    line-height: 1.8;
}

.error-message button {
    display: block;
    margin-top: 11px;
    border: none;
    background: transparent;
    color: #a34836;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
}

.primary-button,
.secondary-button {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    padding: 15px 23px;
    border-radius: 11px;
    font-size: 16px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
}

.primary-button {
    border: none;
    background: #b97861;
    color: white;
}

.primary-button:hover {
    background: #a56650;
}

.secondary-button {
    border: 1px solid #ead9ca;
    background: #fffdf9;
    color: #906a55;
}

.bottom-actions {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 13px;
    margin-top: 38px;
    flex-wrap: wrap;
}

@media (max-width: 600px) {
    .journal-page {
        padding: 26px 14px 50px;
    }

    h1 {
        font-size: 29px;
    }

    .page-header {
        flex-direction: column;
    }

    .summary-card {
        flex-wrap: wrap;
        padding: 18px;
    }

    .refresh-button {
        margin-left: 0;
    }

    .report-card {
        padding: 16px;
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
        gap: 22px;
    }

    .detail-section {
        padding: 16px;
    }

    .bottom-actions {
        flex-direction: column;
    }

    .bottom-actions>* {
        width: 100%;
    }
}

/* 護理師已標記處理完成 */
.care-status-processed {
    color: #477b65;
    background: #e8f3ec;
    border: 1px solid #cfe1d4;
}
</style>
