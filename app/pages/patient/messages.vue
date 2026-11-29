
<script setup lang="ts">
import { ref, onMounted } from 'vue'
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
  loadMessages,
  sendMessage,
  markMessageAsRead,
} = useMessages()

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

async function refreshMessages() {
  const patientId = $auth.currentUser?.uid
  if (!patientId) return

  try {
    pageError.value = ''

    console.log('1. 開始載入訊息')
    await loadMessages(patientId)

    console.log('2. 訊息載入成功')
    console.log('目前病人 UID：', patientId)

    const unread = messages.value.filter(
      item =>
        item.senderRole === 'nurse' &&
        item.isRead === false
    )

    console.log('3. 未讀訊息數量：', unread.length)

    for (const item of unread) {
      console.log('4. 準備更新訊息：', {
        id: item.id,
        patientId: item.patientId,
        nurseId: item.nurseId,
        senderId: item.senderId,
        senderRole: item.senderRole,
        isRead: item.isRead,
      })

      try {
        await markMessageAsRead(item.id)
        console.log('5. 已讀更新成功：', item.id)
      } catch (err) {
        console.error('5. 已讀更新失敗：', {
          messageId: item.id,
          error: err,
          messageData: item,
        })
        throw err
      }
    }
  } catch (err) {
    console.error('訊息頁面錯誤：', err)

    pageError.value = err instanceof Error
      ? err.message
      : '讀取訊息失敗'
  }
}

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
    await refreshMessages()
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
      await refreshMessages()
    }
  } catch (err) {
    pageError.value = err instanceof Error
      ? err.message
      : '載入病人資料失敗'
  } finally {
    pageLoading.value = false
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

          <button
            class="refresh-button"
            :disabled="loading || pageLoading || !nurseId"
            @click="refreshMessages"
          >
            {{ loading ? '載入中...' : '重新整理' }}
          </button>
        </header>

        <div v-if="pageLoading" class="empty">
          正在載入資料...
        </div>

        <div v-else-if="!nurseId" class="unassigned">
          <h3>尚未指派負責護理師</h3>
          <p>目前無法開始對話，請聯絡照護團隊完成帳號指派。</p>
        </div>

        <template v-else>
          <div class="messages">
            <div v-if="loading" class="empty">
              正在載入訊息...
            </div>

            <div
              v-else-if="messages.length === 0"
              class="empty"
            >
              目前還沒有訊息，可以傳送第一則訊息給護理師。
            </div>

            <article
              v-for="item in messages"
              :key="item.id"
              class="message-row"
              :class="item.senderRole === 'patient' ? 'mine' : 'theirs'"
            >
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
            <textarea
              v-model="messageText"
              rows="3"
              maxlength="2000"
              placeholder="輸入想詢問護理師的問題..."
            />

            <div class="send-footer">
              <span>{{ messageText.length }}/2000</span>
              <button
                type="submit"
                :disabled="sending || !messageText.trim()"
              >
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

.intro p {
  color: #858981;
  font-size: 14px;
  line-height: 1.8;
}

.chat-card {
  padding: 22px;
  border: 1px solid #e1e3e2;
  border-radius: 10px;
  background: white;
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

.unassigned {
  padding: 45px 15px;
  text-align: center;
  color: #858981;
  line-height: 1.8;
}

.unassigned h3 {
  color: #526b88;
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

  .chat-card {
    padding: 16px;
  }

  .bubble {
    max-width: 90%;
  }
}
</style>
