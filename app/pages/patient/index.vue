<script setup lang="ts">
definePageMeta({
  middleware: 'auth',
})

const { profile, logout } = useAuth()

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
          記得照顧自己的身體，並依照醫療團隊的指示，
          持續記錄每日健康狀況。
        </p>
      </div>
    </section>

    <section class="dashboard-section">
      <div class="section-heading">
        <div>
          <p class="section-eyebrow">HEALTH SERVICES</p>
          <h2>健康照護功能</h2>
        </div>
        <span class="section-count">05 項功能</span>
      </div>

      <div class="feature-grid">
        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">♡</span>
            <span class="feature-number">01</span>
          </div>

          <h3>每日症狀回報</h3>

          <p>
            記錄今天的身體狀況與不適症狀，
            協助醫療團隊掌握健康變化。
          </p>

          <NuxtLink to="/patient/report" class="feature-link">
            填寫今日回報 →
          </NuxtLink>
        </article>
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
        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">✓</span>
            <span class="feature-number">02</span>
          </div>
          <h3>居家照護清單</h3>
          <p>記錄每日生活照護項目的完成情形，建立規律的居家照護習慣。</p>
          <span class="coming-soon">下一階段開發</span>
        </article>

        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">✉</span>
            <span class="feature-number">03</span>
          </div>
          <h3>醫病留言本</h3>
          <p>整理下次門診想詢問醫療團隊的問題，方便後續溝通與追蹤。</p>
          <span class="coming-soon">下一階段開發</span>
        </article>

        <article class="feature-card">
          <div class="feature-top">
            <span class="feature-icon">☏</span>
            <span class="feature-number">04</span>
          </div>
          <h3>護理師訊息</h3>
          <p>查看護理師的關懷與回覆，維持病人與醫療團隊的雙向聯繫。</p>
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
.dashboard {
  width: 100%;
  max-width: 1000px;
  margin: 0 auto;
  padding: 20px 24px 50px;
  color: #343b30;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  padding-bottom: 28px;
  border-bottom: 1px solid #e1e3e2;
}

.eyebrow,
.section-eyebrow {
  margin-bottom: 10px;
  color: #7489a0;
  font-size: 0.72rem;
  letter-spacing: 1.6px;
}

.dashboard-header h1 {
  margin-bottom: 10px;
  font-size: 2rem;
  font-weight: 650;
}

.subtitle {
  color: #858981;
  font-size: 0.9rem;
  line-height: 1.8;
}

.logout-button {
  padding: 9px 18px;
  border: 1px solid #dfe2e3;
  border-radius: 6px;
  background: transparent;
  color: #68736f;
  font-size: 0.85rem;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}

.logout-button:hover {
  border-color: #7489a0;
  background: #eef1f3;
}

.welcome-section {
  display: flex;
  align-items: center;
  gap: 20px;
  margin: 30px 0 42px;
  padding: 26px;
  border-left: 4px solid #7489a0;
  background: #edf1f3;
}

.welcome-icon {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #7489a0;
  color: white;
  font-size: 27px;
}

.welcome-label {
  margin-bottom: 5px;
  color: #7489a0;
  font-size: 0.68rem;
  letter-spacing: 1.4px;
}

.welcome-section h2 {
  margin-bottom: 8px;
  font-size: 1.2rem;
  font-weight: 650;
}

.welcome-section p:last-child {
  color: #727e85;
  font-size: 0.9rem;
  line-height: 1.8;
}

.dashboard-section,
.account-section {
  margin-top: 38px;
}

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 15px;
  margin-bottom: 20px;
}

.section-eyebrow {
  margin-bottom: 6px;
  font-size: 0.68rem;
}

.section-heading h2 {
  font-size: 1.3rem;
  font-weight: 650;
}

.section-count {
  color: #8b918e;
  font-size: 0.78rem;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.feature-card {
  padding: 23px;
  border: 1px solid #e1e3e2;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.72);
  transition: border-color 0.2s, transform 0.2s;
}

.feature-card:hover {
  border-color: #aab8c5;
  transform: translateY(-2px);
}

.feature-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.feature-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: #edf1f3;
  color: #526b88;
  font-size: 1.4rem;
}

.feature-number {
  color: #a3aaa9;
  font-size: 0.75rem;
  letter-spacing: 1px;
}

.feature-card h3 {
  margin: 17px 0 9px;
  color: #343b30;
  font-size: 1rem;
  font-weight: 650;
}

.feature-card p {
  min-height: 58px;
  color: #858981;
  font-size: 0.87rem;
  line-height: 1.8;
}

.coming-soon {
  display: inline-block;
  margin-top: 14px;
  padding: 5px 10px;
  border-radius: 4px;
  background: #f0f1ed;
  color: #858d87;
  font-size: 0.72rem;
}

.account-section {
  padding-top: 30px;
  border-top: 1px solid #e1e3e2;
}

.account-card {
  padding: 5px 22px;
  border: 1px solid #e1e3e2;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.72);
}

.account-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 16px 0;
  border-bottom: 1px solid #eceeeb;
  font-size: 0.9rem;
}

.account-row:last-child {
  border-bottom: none;
}

.account-row span {
  color: #858981;
}

.account-row strong {
  color: #343b30;
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.role-label {
  color: #526b88 !important;
}

.dashboard-footer {
  margin-top: 42px;
  padding-top: 20px;
  border-top: 1px solid #e1e3e2;
  color: #a0a49e;
  font-size: 0.72rem;
  text-align: center;
  letter-spacing: 0.5px;
}

@media (max-width: 600px) {
  .dashboard {
    padding: 16px 18px 35px;
  }

  .dashboard-header {
    flex-direction: column;
  }

  .dashboard-header h1 {
    font-size: 1.6rem;
  }

  .logout-button {
    align-self: flex-end;
  }

  .welcome-section {
    align-items: flex-start;
    padding: 20px;
  }

  .feature-grid {
    grid-template-columns: 1fr;
  }

  .feature-card p {
    min-height: auto;
  }

  .account-card {
    padding: 5px 16px;
  }

  .account-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 7px;
  }

  .account-row strong {
    text-align: left;
  }
}

.message-link {
  display: inline-block;
  margin-top: 12px;
  padding: 9px 16px;
  border-radius: 7px;
  background: #7489a0;
  color: white;
  text-decoration: none;
  font-size: 13px;
  transition: background 0.2s ease;
}

.message-link:hover {
  background: #526b88;
}
.feature-link {
  display: inline-block;
  margin-top: 14px;
  padding: 9px 16px;
  border-radius: 7px;
  background: #7489a0;
  color: white;
  text-decoration: none;
  font-size: 13px;
  transition: background 0.2s ease;
}

.feature-link:hover {
  background: #526b88;
}
</style>
