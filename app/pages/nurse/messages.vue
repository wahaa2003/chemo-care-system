<script setup lang="ts">
import {
    ref,
    computed,
    onMounted,
    onBeforeUnmount,
    watch,
} from 'vue'
import { useNurseDashboard } from '~/composables/useNurseDashboard'

definePageMeta({
    middleware: 'auth',
})

const { profile, logout } = useAuth()
const { $auth } = useNuxtApp()
const route = useRoute()

// 從症狀回報頁面帶過來的關聯資訊
const linkedPatientId = ref('')
const linkedReportId = ref('')
const {
    patients,
    loadDashboard,
    isLoading: patientsLoading,
} = useNurseDashboard()
const {
    messages,
    loading,
    error,
    listenToMessages,
    sendMessage,
    markMessageAsRead,
} = useMessages()

// 儲存目前的即時監聽
let stopListening: (() => void) | null = null

// 避免同一則未讀訊息重複執行已讀更新
const processingReadIds = new Set<string>()

const selectedPatientId = ref('')
const messageText = ref('')
const sending = ref(false)
const pageError = ref('')

const selectedPatient = computed(() =>
    patients.value.find(
        patient => patient.uid === selectedPatientId.value
    ) || null
)

function formatTime(value: any) {
    if (!value) return '時間處理中'

    const date = typeof value.toDate === 'function'
        ? value.toDate()
        : new Date(value)

    if (Number.isNaN(date.getTime())) return '時間處理中'

    return date.toLocaleString('zh-TW', {
        timeZone: 'Asia/Taipei',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    })
}
function startMessageListener(patientId: string) {
    // 停止上一位病人的監聽
    if (stopListening) {
        stopListening()
        stopListening = null
    }

    const nurseId = $auth.currentUser?.uid

    if (!nurseId || !patientId) return

    pageError.value = ''

    // 開始即時監聽目前病人的訊息
    stopListening = listenToMessages(patientId, nurseId)
}
// 收到病人新訊息時，自動標記為已讀
watch(messages, async (newMessages) => {
    const unreadMessages = newMessages.filter(
        item =>
            item.senderRole === 'patient' &&
            item.isRead === false &&
            !processingReadIds.has(item.id)
    )

    for (const item of unreadMessages) {
        processingReadIds.add(item.id)

        try {
            await markMessageAsRead(item.id)
        } catch (err) {
            processingReadIds.delete(item.id)

            console.error('更新訊息已讀狀態失敗：', err)
        }
    }
})
watch(selectedPatientId, (newId) => {
    // 如果護理師切換到其他病人，就取消原本的回報關聯
    if (newId !== linkedPatientId.value) {
        linkedReportId.value = ''
    }

    if (newId) {
        startMessageListener(newId)
    } else {
        if (stopListening) {
            stopListening()
            stopListening = null
        }

        messages.value = []
    }
})

async function handleSend() {
    const content = messageText.value.trim()
    const nurseId = $auth.currentUser?.uid
    const patient = selectedPatient.value

    if (!content || !nurseId || !patient) return

    sending.value = true
    pageError.value = ''

    try {
        await sendMessage({
            patientId: patient.uid,
            nurseId,
            senderId: nurseId,
            senderRole: 'nurse',
            content,

            // 如果目前是從症狀回報進入，就一併記錄 reportId
            reportId:
                linkedReportId.value &&
                    linkedPatientId.value === patient.uid
                    ? linkedReportId.value
                    : undefined,
        })

        messageText.value = ''
    } catch (err) {
        pageError.value = err instanceof Error
            ? err.message
            : '訊息傳送失敗'
    } finally {
        sending.value = false
    }
}

async function handleLogout() {
    await logout()
    await navigateTo('/login')
}

onMounted(async () => {
    try {
        await loadDashboard()

        // 讀取從症狀回報頁面帶過來的參數
        const queryPatientId =
            typeof route.query.patientId === 'string'
                ? route.query.patientId
                : ''

        const queryReportId =
            typeof route.query.reportId === 'string'
                ? route.query.reportId
                : ''

        // 確認該病人確實在目前護理師的負責名單內
        const matchedPatient = patients.value.find(
            patient => patient.uid === queryPatientId
        )

        if (matchedPatient) {
            linkedPatientId.value = matchedPatient.uid
            linkedReportId.value = queryReportId

            // 自動選取從症狀回報頁面傳入的病人
            selectedPatientId.value = matchedPatient.uid
        } else {
            // 沒有有效的傳入病人，就維持原本選擇第一位病人的行為
            const firstPatient = patients.value[0]

            if (firstPatient) {
                selectedPatientId.value = firstPatient.uid
            }
        }
    } catch (err) {
        pageError.value = err instanceof Error
            ? err.message
            : '病人資料載入失敗'
    }
})
// 離開訊息頁面時，停止 Firestore 即時監聽
onBeforeUnmount(() => {
    if (stopListening) {
        stopListening()
        stopListening = null
    }
})

</script>

<template>
    <main class="page">
        <header class="topbar">
            <div>
                <p class="eyebrow">CHEMO CARE</p>
                <h1>病人訊息管理</h1>
            </div>

            <div class="top-actions">
                <NuxtLink to="/nurse" class="back-link">
                    返回照護管理
                </NuxtLink>
                <button class="logout-button" @click="handleLogout">
                    登出
                </button>
            </div>
        </header>

        <section class="content">
            <div class="intro">
                <h2>雙向照護訊息</h2>
                <p>選擇負責病人，即可查看對話並傳送照護訊息。</p>
            </div>

            <section class="select-card">
                <label for="patientSelect">選擇負責病人</label>

                <select id="patientSelect" v-model="selectedPatientId"
                    :disabled="patientsLoading || patients.length === 0">
                    <option value="" disabled>請選擇病人</option>
                    <option v-for="patient in patients" :key="patient.uid" :value="patient.uid">
                        {{ patient.displayName }}
                    </option>
                </select>

                <p v-if="patientsLoading" class="hint">
                    正在載入病人資料...
                </p>
                <p v-else-if="patients.length === 0" class="hint">
                    目前沒有指派給你的病人。
                </p>
            </section>

            <section v-if="selectedPatient" class="chat-card">
                <header class="chat-header">
                    <div>
                        <span class="eyebrow">CURRENT CONVERSATION</span>
                        <h2>{{ selectedPatient.displayName }}</h2>
                    </div>

                </header>

                <div v-if="linkedReportId && selectedPatientId === linkedPatientId" class="report-context">
                    <strong>目前關聯症狀回報</strong>
                    <span>
                        本次傳送的護理師訊息將與目前選取的症狀回報建立關聯。
                    </span>
                </div>

                <div class="messages">
                    <div v-if="loading" class="empty">
                        正在載入訊息...
                    </div>

                    <div v-else-if="messages.length === 0" class="empty">
                        尚無對話紀錄，傳送第一則關懷訊息吧。
                    </div>

                    <article v-for="item in messages" :key="item.id" class="message-row"
                        :class="item.senderRole === 'nurse' ? 'mine' : 'theirs'">
                        <div class="bubble">
                            <span class="sender">
                                {{ item.senderRole === 'nurse' ? '我（護理師）' : '病人' }}
                            </span>
                            <p>{{ item.content }}</p>

                            <span v-if="item.reportId" class="report-tag">
                                已關聯症狀回報
                            </span>

                            <span class="message-time">
                                {{ formatTime(item.createdAt) }}
                                <template v-if="item.senderRole === 'nurse'">
                                    · {{ item.isRead ? '已讀' : '未讀' }}
                                </template>
                            </span>
                        </div>
                    </article>
                </div>

                <form class="send-area" @submit.prevent="handleSend">
                    <textarea v-model="messageText" rows="3" maxlength="2000" placeholder="輸入照護建議或關懷訊息..." />

                    <div class="send-footer">
                        <span>{{ messageText.length }}/2000</span>
                        <button type="submit" :disabled="sending || !messageText.trim()">
                            {{ sending ? '傳送中...' : '傳送訊息' }}
                        </button>
                    </div>
                </form>
            </section>

            <p v-if="pageError || error" class="error">
                {{ pageError || error }}
            </p>

            <p class="notice">
                本訊息功能不適用於緊急醫療聯絡。若病人出現發燒、出血或其他緊急症狀，
                應依醫療團隊提供的緊急聯絡指示立即求助，不應等待訊息回覆。
            </p>
        </section>
    </main>
</template>

<style scoped>
* {
    box-sizing: border-box;
}

.page {
    min-height: 100vh;
    background: #f5f5f1;
    color: #343b30;
}

.topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 20px 5%;
    background: white;
    border-bottom: 1px solid #e1e3e2;
}

.eyebrow {
    margin: 0 0 7px;
    color: #7489a0;
    font-size: 11px;
    letter-spacing: 1.5px;
}

.topbar h1 {
    margin: 0;
    font-size: 21px;
}

.top-actions {
    display: flex;
    align-items: center;
    gap: 12px;
}

.back-link,
.logout-button,
.refresh-button {
    padding: 9px 14px;
    border: 1px solid #dfe2e3;
    border-radius: 7px;
    background: white;
    color: #526b88;
    text-decoration: none;
    cursor: pointer;
    font-size: 13px;
}

.content {
    width: min(900px, 100%);
    margin: 0 auto;
    padding: 32px 20px 55px;
}

.intro {
    margin-bottom: 22px;
}

.intro h2 {
    margin: 0 0 8px;
    font-size: 24px;
}

.intro p,
.hint {
    color: #858981;
    font-size: 14px;
    line-height: 1.7;
}

.select-card,
.chat-card {
    padding: 22px;
    border: 1px solid #e1e3e2;
    border-radius: 10px;
    background: white;
}

.select-card {
    margin-bottom: 18px;
}

.select-card label {
    display: block;
    margin-bottom: 10px;
    font-weight: 600;
}

.select-card select {
    width: 100%;
    padding: 12px;
    border: 1px solid #dfe2e3;
    border-radius: 7px;
    background: white;
    color: #343b30;
}

.hint {
    margin: 10px 0 0;
}

.chat-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
    padding-bottom: 18px;
    border-bottom: 1px solid #eceeeb;
}

.chat-header h2 {
    margin: 0;
    font-size: 19px;
}

.messages {
    display: flex;
    flex-direction: column;
    gap: 15px;
    min-height: 280px;
    max-height: 480px;
    overflow-y: auto;
    padding: 20px 3px;
}

.empty {
    margin: auto;
    color: #929990;
    font-size: 14px;
    text-align: center;
}

.message-row {
    display: flex;
}

.message-row.mine {
    justify-content: flex-end;
}

.message-row.theirs {
    justify-content: flex-start;
}

.bubble {
    max-width: min(78%, 520px);
    padding: 12px 15px;
    border-radius: 12px;
    background: #f0f2ee;
    overflow-wrap: anywhere;
}

.mine .bubble {
    background: #eaf0f4;
}

.sender,
.message-time {
    display: block;
    color: #858981;
    font-size: 11px;
}

.bubble p {
    margin: 8px 0;
    line-height: 1.7;
    white-space: pre-wrap;
}

.send-area {
    padding-top: 18px;
    border-top: 1px solid #eceeeb;
}

.send-area textarea {
    width: 100%;
    resize: vertical;
    padding: 12px;
    border: 1px solid #dfe2e3;
    border-radius: 8px;
    font: inherit;
    line-height: 1.6;
}

.send-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 10px;
    color: #929990;
    font-size: 12px;
}

.send-footer button {
    padding: 10px 20px;
    border: 0;
    border-radius: 7px;
    background: #7489a0;
    color: white;
    cursor: pointer;
}

.send-footer button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.error {
    margin-top: 15px;
    color: #bd514b;
}

.notice {
    margin-top: 20px;
    padding: 14px;
    border-left: 3px solid #c18a52;
    background: #f7f0e7;
    color: #806344;
    font-size: 13px;
    line-height: 1.8;
}

@media (max-width: 600px) {
    .topbar {
        align-items: flex-start;
        flex-direction: column;
    }

    .top-actions {
        width: 100%;
        flex-wrap: wrap;
    }

    .content {
        padding: 24px 14px 40px;
    }

    .select-card,
    .chat-card {
        padding: 16px;
    }

    .bubble {
        max-width: 90%;
    }
}

.report-context {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 16px;
    padding: 13px 15px;
    border: 1px solid #dce7ee;
    border-radius: 8px;
    background: #f2f6f8;
}

.report-context strong {
    color: #526b88;
    font-size: 13px;
}

.report-context span {
    color: #778797;
    font-size: 12px;
    line-height: 1.7;
}

.report-tag {
    display: inline-block;
    margin-bottom: 5px;
    padding: 3px 7px;
    border-radius: 5px;
    background: #dfeaf1;
    color: #526b88;
    font-size: 10px;
}
</style>
