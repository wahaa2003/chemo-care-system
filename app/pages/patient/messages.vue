<script setup lang="ts">
import {
  ref,
  onMounted,
  onBeforeUnmount,
  watch,
  nextTick,
} from 'vue'
import { doc, getDoc } from 'firebase/firestore'

definePageMeta({
  middleware: 'auth',
})

const { profile, logout } = useAuth()
const { $db, $auth } = useNuxtApp()

const {
  messages,
  loading,
  error,
  listenToMessages,
  sendMessage,
  markMessageAsRead,
} = useMessages()

let stopListening: (() => void) | null = null

const processingReadIds = new Set<string>()
// 聊天訊息區域
const messagesContainer = ref<HTMLElement | null>(null)

// 自動捲動到最新訊息
async function scrollMessagesToBottom() {
  await nextTick()

  const container = messagesContainer.value

  if (container) {
    container.scrollTop = container.scrollHeight
  }
}

// 訊息更新後，自動滑到最底部
watch(
  messages,
  () => {
    scrollMessagesToBottom()
  },
  {
    deep: true,
    flush: 'post',
  }
)
const nurseId = ref('')
const messageText = ref('')
const sending = ref(false)
const pageLoading = ref(true)
const pageError = ref('')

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

function startMessageListener() {
  const patientId = $auth.currentUser?.uid

  if (!patientId || !nurseId.value) return

  // 停止之前的監聽
  if (stopListening) {
    stopListening()
    stopListening = null
  }

  pageError.value = ''

  // 開始監聽目前病人與負責護理師的對話
  stopListening = listenToMessages(
    patientId,
    nurseId.value
  )
}
// 護理師傳來新訊息時，自動標記為已讀
watch(messages, async (newMessages) => {
  const unreadMessages = newMessages.filter(
    item =>
      item.senderRole === 'nurse' &&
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
async function handleSend() {
  const content = messageText.value.trim()
  const patientId = $auth.currentUser?.uid

  if (!content || !patientId || !nurseId.value) return

  sending.value = true
  pageError.value = ''

  try {
    await sendMessage({
      patientId,
      nurseId: nurseId.value,
      senderId: patientId,
      senderRole: 'patient',
      content,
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
  const patientId = $auth.currentUser?.uid

  if (!patientId) {
    pageError.value = '尚未取得登入帳號，請重新登入。'
    pageLoading.value = false
    return
  }

  try {
    const patientRef = doc($db, 'patients', patientId)
    const patientSnap = await getDoc(patientRef)

    if (!patientSnap.exists()) {
      throw new Error('找不到病人資料。')
    }

    nurseId.value = patientSnap.data().assignedNurseId || ''

    if (nurseId.value) {
      startMessageListener()
    }
  } catch (err) {
    pageError.value = err instanceof Error
      ? err.message
      : '載入病人資料失敗'
  } finally {
    pageLoading.value = false
  }
})
// 離開頁面時停止即時監聽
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
        <h1>護理師訊息</h1>
      </div>

      <div class="top-actions">
        <NuxtLink to="/patient" class="back-link">
          返回首頁
        </NuxtLink>
        <button class="logout-button" @click="handleLogout">
          登出
        </button>
      </div>
    </header>

    <section class="content">
      <div class="intro">
        <h2>醫病雙向聯繫</h2>
        <p>
          您可以在這裡查看護理師的關懷訊息，
          也可以傳送照護過程中遇到的問題。
        </p>
      </div>

      <section class="chat-card">
        <header class="chat-header">
          <div>
            <span class="eyebrow">YOUR CARE TEAM</span>
            <h2>照護對話</h2>
          </div>
        </header>

        <div v-if="pageLoading" class="empty">
          正在載入資料...
        </div>

        <div v-else-if="!nurseId" class="unassigned">
          <h3>尚未指派負責護理師</h3>
          <p>目前無法開始對話，請聯絡照護團隊完成帳號指派。</p>
        </div>

        <template v-else>
          <div ref="messagesContainer" class="messages">
            <div v-if="loading" class="empty">
              正在載入訊息...
            </div>

            <div v-else-if="messages.length === 0" class="empty">
              目前還沒有訊息，可以傳送第一則訊息給護理師。
            </div>

            <article v-for="item in messages" :key="item.id" class="message-row"
              :class="item.senderRole === 'patient' ? 'mine' : 'theirs'">
              <div class="bubble">
                <span class="sender">
                  {{ item.senderRole === 'patient' ? '我' : '護理師' }}
                </span>
                <p>{{ item.content }}</p>
                <span class="message-time">
                  {{ formatTime(item.createdAt) }}
                  <template v-if="item.senderRole === 'patient'">
                    · {{ item.isRead ? '已讀' : '未讀' }}
                  </template>
                </span>
              </div>
            </article>
          </div>

          <form class="send-area" @submit.prevent="handleSend">
            <textarea v-model="messageText" rows="3" maxlength="2000" placeholder="輸入想詢問護理師的問題..." />

            <div class="send-footer">
              <span>{{ messageText.length }}/2000</span>
              <button type="submit" :disabled="sending || !messageText.trim()">
                {{ sending ? '傳送中...' : '傳送訊息' }}
              </button>
            </div>
          </form>
        </template>
      </section>

      <p v-if="pageError || error" class="error">
        {{ pageError || error }}
      </p>

      <p class="notice">
        本訊息功能不是緊急醫療通道。若體溫達 38°C、出現出血或其他緊急症狀，
        請依照醫療團隊提供的緊急聯絡指示立即求助，不要等待訊息回覆。
      </p>
    </section>
  </main>
</template>

<style scoped>
* {
  box-sizing: border-box;
}

:global(html),
:global(body),
:global(#__nuxt) {
  min-height: 100%;
  margin: 0;
  background: #fbf5ed;
}

:global(body) {
  background: #fbf5ed;
}

.page {
  width: 100%;
  max-width: 1000px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 30px 24px 55px;
  color: #493d35;
  background: transparent;
  font-size: 17px;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  padding-bottom: 28px;
  border-bottom: 1px solid #eadbce;
}

.eyebrow {
  margin: 0 0 10px;
  color: #b47d63;
  font-size: 0.85rem;
  letter-spacing: 1.6px;
  font-weight: 700;
}

.topbar h1 {
  margin: 0;
  color: #493d35;
  font-size: 2.2rem;
  font-weight: 700;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.back-link,
.logout-button,
.refresh-button {
  padding: 11px 19px;
  border: 1px solid #e8d7c8;
  border-radius: 10px;
  background: #fffdf9;
  color: #906a55;
  text-decoration: none;
  cursor: pointer;
  font-size: 0.95rem;
  transition: 0.2s;
}

.back-link:hover,
.logout-button:hover,
.refresh-button:hover:not(:disabled) {
  border-color: #c9977e;
  background: #f8eae0;
}

.content {
  width: 100%;
  margin: 0 auto;
  padding-top: 32px;
}

.intro {
  margin-bottom: 28px;
}

.intro h2 {
  margin: 0 0 10px;
  color: #594439;
  font-size: 1.55rem;
  font-weight: 700;
}

.intro p {
  margin: 0;
  color: #88776b;
  font-size: 1rem;
  line-height: 1.9;
}

.chat-card {
  padding: 26px;
  border: 1px solid #eddfd2;
  border-radius: 16px;
  background: #fffdf9;
  box-shadow: 0 5px 16px rgba(119, 82, 56, 0.045);
}

.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  padding-bottom: 20px;
  border-bottom: 1px solid #f1e7df;
}

.chat-header h2 {
  margin: 0;
  color: #594439;
  font-size: 1.35rem;
  font-weight: 700;
}

.refresh-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.messages {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-height: 300px;
  max-height: 500px;
  overflow-y: auto;
  padding: 24px 3px;
}

.empty {
  margin: auto;
  padding: 25px 12px;
  color: #a18c7d;
  font-size: 1rem;
  line-height: 1.8;
  text-align: center;
}

.unassigned {
  padding: 45px 15px;
  color: #88776b;
  line-height: 1.9;
  text-align: center;
}

.unassigned h3 {
  color: #a66e55;
  font-size: 1.2rem;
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
  max-width: min(78%, 560px);
  padding: 14px 17px;
  border: 1px solid #eddfd2;
  border-radius: 15px;
  background: #f8eee5;
  overflow-wrap: anywhere;
}

.mine .bubble {
  border-color: #e8d2c3;
  border-radius: 15px 15px 3px 15px;
  background: #f2dfd2;
}

.theirs .bubble {
  border-radius: 15px 15px 15px 3px;
  background: #fff8f0;
}

.sender,
.message-time {
  display: block;
  color: #a18470;
  font-size: 0.78rem;
}

.sender {
  font-weight: 700;
}

.bubble p {
  margin: 9px 0;
  color: #594439;
  font-size: 1rem;
  line-height: 1.8;
  white-space: pre-wrap;
}

.message-time {
  color: #a18c7d;
  text-align: right;
}

.send-area {
  padding-top: 22px;
  border-top: 1px solid #f1e7df;
}

.send-area textarea {
  width: 100%;
  min-height: 100px;
  resize: vertical;
  padding: 15px;
  border: 1px solid #e8d7c8;
  border-radius: 12px;
  outline: none;
  background: #fffaf5;
  color: #594439;
  font: inherit;
  font-size: 1rem;
  line-height: 1.7;
  transition: 0.2s;
}

.send-area textarea::placeholder {
  color: #b5a293;
}

.send-area textarea:focus {
  border-color: #c9977e;
  box-shadow: 0 0 0 3px rgba(201, 151, 126, 0.13);
}

.send-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 13px;
  color: #a18c7d;
  font-size: 0.85rem;
}

.send-footer button {
  padding: 12px 21px;
  border: 0;
  border-radius: 10px;
  background: #b97861;
  color: white;
  cursor: pointer;
  font-size: 0.95rem;
  font-weight: 650;
  transition: 0.2s;
}

.send-footer button:hover:not(:disabled) {
  background: #a56650;
}

.send-footer button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.error {
  margin-top: 18px;
  padding: 13px 16px;
  border: 1px solid #edc9c2;
  border-radius: 10px;
  background: #fff0ed;
  color: #bd514b;
  line-height: 1.7;
}

.notice {
  margin-top: 22px;
  padding: 16px 18px;
  border-left: 4px solid #c18a52;
  border-radius: 0 10px 10px 0;
  background: #f5e8dc;
  color: #806344;
  font-size: 0.9rem;
  line-height: 1.9;
}

@media (max-width: 600px) {
  .page {
    padding: 22px 16px 40px;
    font-size: 16px;
  }

  .topbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .topbar h1 {
    font-size: 1.85rem;
  }

  .top-actions {
    width: 100%;
    flex-wrap: wrap;
  }

  .content {
    padding-top: 25px;
  }

  .intro h2 {
    font-size: 1.35rem;
  }

  .chat-card {
    padding: 18px;
  }

  .chat-header {
    align-items: flex-start;
  }

  .messages {
    min-height: 260px;
    max-height: 450px;
  }

  .bubble {
    max-width: 90%;
    padding: 12px 14px;
  }

  .send-footer button {
    padding: 11px 16px;
  }
}
</style>
