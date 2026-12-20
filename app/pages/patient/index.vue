<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { onAuthStateChanged } from 'firebase/auth'

definePageMeta({
  middleware: 'auth',
})

const { profile, logout } = useAuth()
const { $db, $auth } = useNuxtApp()

// 是否有護理師傳來尚未閱讀的訊息
const hasUnreadNurseMessage = ref(false)

let stopUnreadMessageListener: (() => void) | null = null
let stopAuthStateListener: (() => void) | null = null

// 監聽目前病人的未讀護理師訊息
function listenForUnreadNurseMessages(patientId: string) {
  stopUnreadMessageListener?.()
  stopUnreadMessageListener = null

  // 先只查詢目前病人的所有訊息
  const messagesQuery = query(
    collection($db, 'messages'),
    where('patientId', '==', patientId)
  )

  stopUnreadMessageListener = onSnapshot(
    messagesQuery,
    (snapshot) => {
      // 再從查詢結果中找出護理師傳來、尚未閱讀的訊息
      hasUnreadNurseMessage.value = snapshot.docs.some((messageDoc) => {
        const message = messageDoc.data()

        return (
          message.senderRole === 'nurse' &&
          message.isRead === false
        )
      })

      console.log(
        '目前是否有護理師未讀訊息：',
        hasUnreadNurseMessage.value
      )
    },
    (error) => {
      console.error('讀取護理師未讀訊息失敗：', error)
    }
  )
}

// 等待登入狀態確認後開始監聽
onMounted(() => {
  stopAuthStateListener = onAuthStateChanged(
    $auth,
    (user) => {
      stopUnreadMessageListener?.()
      stopUnreadMessageListener = null
      hasUnreadNurseMessage.value = false

      if (user) {
        listenForUnreadNurseMessages(user.uid)
      }
    }
  )
})

// 離開頁面時停止監聽
onUnmounted(() => {
  stopUnreadMessageListener?.()
  stopAuthStateListener?.()
})
// 病人首頁的鼓勵標語
const welcomeSlogans = [
  '記得照顧自己的身體，並依照醫療團隊的指示，持續記錄每日健康狀況。',
  '今天也辛苦了，記得留一點時間給自己，照顧身體也照顧心情。',
  '每一次如實記錄，都是幫助醫療團隊了解近況的重要一步。',
  '身體的感受值得被重視，今天也別忘了留意自己的變化。',
  '不必急著要求自己做到完美，按照自己的步調慢慢來。',
  '休息也是照護的一部分，記得依照醫療團隊的建議照顧自己。',
  '今天也請溫柔地對待自己，有任何不適都記得如實回報。',
  '每一天的狀況都值得被記下，持續關心自己的健康。',
]

// 預設標語，等頁面載入後再隨機選擇
const welcomeSlogan = ref(welcomeSlogans[0])

// 每次進入首頁，隨機抽取與上次不同的標語
onMounted(() => {
  const storageKey = 'chemo-care-patient-welcome-slogan'

  // 取得上一次顯示的標語
  const previousSlogan = sessionStorage.getItem(storageKey)

  // 排除上一則標語，避免連續重複
  const availableSlogans = welcomeSlogans.filter(
    slogan => slogan !== previousSlogan
  )

  // 隨機選擇一則
  const randomIndex = Math.floor(Math.random() * availableSlogans.length)

  // 使用 ?? 確保取得的標語一定是字串
  const selectedSlogan =
    availableSlogans[randomIndex] ??
    '記得照顧自己的身體，並依照醫療團隊的指示，持續記錄每日健康狀況。'

  // 更新畫面並記錄本次標語
  welcomeSlogan.value = selectedSlogan
  sessionStorage.setItem(storageKey, selectedSlogan)
})

async function handleLogout() {
  await logout()
  await navigateTo('/login')
}
</script>

<template>
  <main class="dashboard">
    <header class="dashboard-header">
      <div>
        <p class="eyebrow">PATIENT PORTAL</p>
        <h1>您好，{{ profile?.displayName || '病人' }}</h1>
        <p class="subtitle">歡迎回到居家健康照護系統。</p>
      </div>

      <button class="logout-button" @click="handleLogout">
        登出
      </button>
    </header>

    <section class="welcome-section">
      <div class="welcome-icon">♡</div>

      <div class="welcome-content">
        <p class="welcome-label">DAILY CARE</p>
        <h2>今天也辛苦了</h2>
        <p>
          {{ welcomeSlogan }}
        </p>
      </div>
    </section>

    <section class="dashboard-section">
      <div class="section-heading">
        <div>
          <p class="section-eyebrow">HEALTH SERVICES</p>
          <h2>健康照護功能</h2>
        </div>
        <span class="section-count">4 項功能</span>
      </div>

      <div class="feature-grid">

        <!-- 01：填寫表單 -->
        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">✎</span>
            <span class="feature-number">01</span>
          </div>

          <h3>填寫症狀表單</h3>

          <p>
            記錄今天的身體狀況、化療副作用與不適症狀，
            協助醫療團隊掌握居家健康情形。
          </p>

          <NuxtLink to="/patient/report" class="feature-link">
            填寫今日狀況 →
          </NuxtLink>
        </article>

        <!-- 02：健康日誌 -->
        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">▤</span>
            <span class="feature-number">02</span>
          </div>

          <h3>健康日誌</h3>

          <p>
            查看過去的症狀回報、體溫與健康變化，
            持續追蹤自己的居家健康狀況。
          </p>

          <NuxtLink to="/patient/journal" class="feature-link">
            查看健康日誌 →
          </NuxtLink>
        </article>

        <!-- 03：居家照護清單 -->
        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">✓</span>
            <span class="feature-number">03</span>
          </div>

          <h3>居家照護清單</h3>

          <p>
            記錄每日喝水、營養、活動、休息及口腔照護，
            建立規律的居家照護習慣。
          </p>

          <NuxtLink to="/patient/checklist" class="feature-link">
            開始今日照護 →
          </NuxtLink>
        </article>

        <!-- 04：護理師訊息 -->
        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">☏</span>

            <span v-if="hasUnreadNurseMessage" class="unread-notice">
              有新訊息
            </span>

            <span v-else class="feature-number">04</span>
          </div>

          <h3>護理師訊息</h3>

          <p>
            查看護理師的關懷與回覆，維持病人與醫療團隊的雙向聯繫。
          </p>

          <p v-if="hasUnreadNurseMessage" class="unread-description">
            護理師傳來的訊息尚未閱讀，請開啟查看。
          </p>

          <NuxtLink to="/patient/messages" class="message-link">
            開啟訊息 →
          </NuxtLink>
        </article>

      </div>
    </section>

    <section class="account-section">
      <div class="section-heading">
        <div>
          <p class="section-eyebrow">ACCOUNT INFORMATION</p>
          <h2>帳號資訊</h2>
        </div>
      </div>

      <div class="account-card">
        <div class="account-row">
          <span>姓名</span>
          <strong>{{ profile?.displayName || '尚未設定' }}</strong>
        </div>

        <div class="account-row">
          <span>電子郵件</span>
          <strong>{{ profile?.email || '尚未設定' }}</strong>
        </div>

        <div class="account-row">
          <span>使用者身分</span>
          <strong class="role-label">病人</strong>
        </div>
      </div>
    </section>

    <footer class="dashboard-footer">
      CHEMO CARE · 居家健康照護系統
    </footer>
  </main>
</template>

<style scoped>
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

.dashboard {
  width: 100%;
  max-width: 1000px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 30px 24px 55px;
  color: #493d35;
  background: transparent;
  font-size: 17px;
  position: relative;
  z-index: 1;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  padding-bottom: 28px;
  border-bottom: 1px solid #eadbce;
}

.eyebrow,
.section-eyebrow {
  margin-bottom: 10px;
  color: #b47d63;
  font-size: 0.85rem;
  letter-spacing: 1.6px;
  font-weight: 700;
}

.dashboard-header h1 {
  margin-bottom: 10px;
  font-size: 2.2rem;
  font-weight: 700;
  color: #493d35;
}

.subtitle {
  color: #88776b;
  font-size: 1.05rem;
  line-height: 1.8;
}

.logout-button {
  padding: 11px 19px;
  border: 1px solid #e8d7c8;
  border-radius: 10px;
  background: #fffdf9;
  color: #906a55;
  font-size: 0.95rem;
  cursor: pointer;
  transition: 0.2s;
}

.logout-button:hover {
  border-color: #c9977e;
  background: #f8eae0;
}

.welcome-section {
  display: flex;
  align-items: center;
  gap: 22px;
  margin: 32px 0 45px;
  padding: 30px;
  border-left: 5px solid #c68d73;
  border-radius: 0 17px 17px 0;
  background: #f5e8dc;
}

.welcome-icon {
  display: grid;
  place-items: center;
  width: 62px;
  height: 62px;
  flex-shrink: 0;
  border-radius: 18px;
  background: #d9a38b;
  color: white;
  font-size: 32px;
}

.welcome-label {
  margin-bottom: 7px;
  color: #a66e55;
  font-size: 0.82rem;
  letter-spacing: 1.5px;
}

.welcome-section h2 {
  margin-bottom: 9px;
  color: #594439;
  font-size: 1.55rem;
  font-weight: 700;
}

.welcome-section p:last-child {
  color: #806d60;
  font-size: 1rem;
  line-height: 1.9;
}

.dashboard-section,
.account-section {
  margin-top: 42px;
}

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 15px;
  margin-bottom: 22px;
}

.section-eyebrow {
  margin-bottom: 7px;
  font-size: 0.78rem;
}

.section-heading h2 {
  color: #594439;
  font-size: 1.55rem;
  font-weight: 700;
}

.section-count {
  color: #9a8272;
  font-size: 0.9rem;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 19px;
}

.feature-card {
  padding: 26px;
  border: 1px solid #eddfd2;
  border-radius: 16px;
  background: #fffdf9;
  box-shadow: 0 5px 16px rgba(119, 82, 56, 0.045);
  transition: 0.2s;
}

.feature-card:hover {
  border-color: #d5ad97;
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(119, 82, 56, 0.09);
}

.feature-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.feature-icon {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  border-radius: 15px;
  background: #f8e9df;
  color: #ad765e;
  font-size: 1.7rem;
}

.feature-number {
  color: #c3a895;
  font-size: 0.85rem;
  letter-spacing: 1px;
}

.feature-card h3 {
  margin: 19px 0 11px;
  color: #594439;
  font-size: 1.25rem;
  font-weight: 700;
}

.feature-card p {
  min-height: 75px;
  color: #88776b;
  font-size: 1rem;
  line-height: 1.9;
}

.account-section {
  padding-top: 32px;
  border-top: 1px solid #eadbce;
}

.account-card {
  padding: 5px 24px;
  border: 1px solid #eddfd2;
  border-radius: 15px;
  background: #fffdf9;
}

.account-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 19px 0;
  border-bottom: 1px solid #f1e7df;
  font-size: 1rem;
}

.account-row:last-child {
  border-bottom: none;
}

.account-row span {
  color: #927f72;
}

.account-row strong {
  color: #594439;
  font-weight: 650;
  text-align: right;
  overflow-wrap: anywhere;
}

.role-label {
  color: #a66e55 !important;
}

.dashboard-footer {
  margin-top: 45px;
  padding-top: 22px;
  border-top: 1px solid #eadbce;
  color: #a48d7e;
  font-size: 0.85rem;
  text-align: center;
  letter-spacing: 0.5px;
}

.message-link,
.feature-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 15px;
  padding: 12px 18px;
  border-radius: 10px;
  background: #b97861;
  color: white;
  text-decoration: none;
  font-size: 0.95rem;
  font-weight: 650;
  transition: background 0.2s;
}

.message-link:hover,
.feature-link:hover {
  background: #a56650;
}

.unread-notice {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 20px;
  background: #fce4e1;
  color: #c44940;
  font-size: 0.85rem;
  font-weight: 700;
}

.unread-description {
  min-height: auto !important;
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff0ed;
  color: #bd514b !important;
  font-size: 0.9rem !important;
  font-weight: 600;
  line-height: 1.7;
}

@media (max-width: 600px) {
  .dashboard {
    padding: 22px 16px 40px;
  }

  .dashboard-header {
    flex-direction: column;
  }

  .dashboard-header h1 {
    font-size: 1.85rem;
  }

  .logout-button {
    align-self: flex-end;
  }

  .welcome-section {
    align-items: flex-start;
    padding: 21px;
    gap: 15px;
  }

  .welcome-icon {
    width: 48px;
    height: 48px;
    font-size: 25px;
  }

  .welcome-section h2 {
    font-size: 1.3rem;
  }

  .welcome-section p:last-child {
    font-size: 0.95rem;
  }

  .feature-grid {
    grid-template-columns: 1fr;
  }

  .feature-card {
    padding: 22px;
  }

  .feature-card p {
    min-height: auto;
  }

  .account-card {
    padding: 5px 17px;
  }

  .account-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .account-row strong {
    text-align: left;
  }
}
</style>
