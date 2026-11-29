
<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const { loadProfile } = useAuth()

onMounted(async () => {
  try {
    const user = await loadProfile()

    if (!user) {
      await navigateTo('/login')
      return
    }

    if (user.role === 'nurse') {
      await navigateTo('/nurse')
    } else {
      await navigateTo('/patient')
    }
  } catch (error) {
    console.error('首頁導向失敗：', error)
    await navigateTo('/login')
  }
})
</script>

<template>
  <main class="loading-page">
    <section class="loading-card">
      <div class="brand-icon">+</div>
      <p class="eyebrow">CHEMO CARE</p>
      <h1>正在確認使用者身分</h1>
      <p class="description">請稍候，系統正在為您準備照護頁面。</p>
      <div class="loading-indicator">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </section>
  </main>
</template>

<style scoped>
.loading-page {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 24px;
  background: #f5f5f1;
  color: #343b30;
}

.loading-card {
  width: 100%;
  max-width: 420px;
  padding: 40px 30px;
  border: 1px solid #e1e3e2;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.82);
  text-align: center;
}

.brand-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  margin: 0 auto 18px;
  border-radius: 50%;
  background: #7489a0;
  color: white;
  font-size: 30px;
}

.eyebrow {
  margin-bottom: 12px;
  color: #7489a0;
  font-size: 0.72rem;
  letter-spacing: 1.6px;
}

h1 {
  margin-bottom: 10px;
  font-size: 1.4rem;
  font-weight: 650;
}

.description {
  color: #858981;
  font-size: 0.88rem;
  line-height: 1.8;
}

.loading-indicator {
  display: flex;
  justify-content: center;
  gap: 7px;
  margin-top: 25px;
}

.loading-indicator span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #7489a0;
  animation: loading 1.2s infinite ease-in-out;
}

.loading-indicator span:nth-child(2) {
  animation-delay: 0.15s;
}

.loading-indicator span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes loading {
  0%, 80%, 100% {
    opacity: 0.35;
    transform: scale(0.75);
  }

  40% {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
