
<script setup lang="ts">
import { ref } from 'vue'

const displayName = ref('')
const email = ref('')
const phone = ref('')
const password = ref('')
const confirmPassword = ref('')
const errorMessage = ref('')

const { registerPatient, isLoading } = useAuth()

async function handleRegister() {
  errorMessage.value = ''

  if (password.value.length < 8) {
    errorMessage.value = '密碼至少需要 8 個字元。'
    return
  }

  if (password.value !== confirmPassword.value) {
    errorMessage.value = '兩次輸入的密碼不一致。'
    return
  }

  try {
    await registerPatient(
      displayName.value,
      email.value,
      password.value,
      phone.value
    )

    await navigateTo('/patient')
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : '註冊失敗，請稍後再試。'
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <NuxtLink to="/login" class="back-link">
        ← 返回登入
      </NuxtLink>

      <div class="brand">
        <span class="brand-icon">+</span>
        <span class="brand-name">CHEMO CARE</span>
      </div>

      <p class="eyebrow">PATIENT REGISTRATION</p>

      <h1>建立病人帳號</h1>

      <p class="description">
        歡迎使用居家健康日誌，建立帳號後即可開始記錄每日健康狀況。
      </p>

      <form @submit.prevent="handleRegister">
        <div class="form-group">
          <label for="name">姓名</label>
          <input
            id="name"
            v-model="displayName"
            type="text"
            placeholder="請輸入姓名"
            autocomplete="name"
            required
          />
        </div>

        <div class="form-group">
          <label for="email">電子郵件</label>
          <input
            id="email"
            v-model="email"
            type="email"
            placeholder="請輸入電子郵件"
            autocomplete="email"
            required
          />
        </div>

        <div class="form-group">
          <label for="phone">聯絡電話（選填）</label>
          <input
            id="phone"
            v-model="phone"
            type="tel"
            placeholder="請輸入聯絡電話"
            autocomplete="tel"
          />
        </div>

        <div class="form-group">
          <label for="password">密碼</label>
          <input
            id="password"
            v-model="password"
            type="password"
            placeholder="至少 8 個字元"
            autocomplete="new-password"
            minlength="8"
            required
          />
        </div>

        <div class="form-group">
          <label for="confirm-password">確認密碼</label>
          <input
            id="confirm-password"
            v-model="confirmPassword"
            type="password"
            placeholder="請再次輸入密碼"
            autocomplete="new-password"
            required
          />
        </div>

        <p v-if="errorMessage" class="error-message">
          {{ errorMessage }}
        </p>

        <button
          type="submit"
          class="submit-button"
          :disabled="isLoading"
        >
          {{ isLoading ? '建立帳號中...' : '建立病人帳號' }}
        </button>
      </form>

      <p class="notice">
        此註冊頁僅供病人使用，護理師帳號由系統管理者建立。
      </p>
    </section>
  </main>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 40px 20px;
  background: #f5f5f1;
  color: #343b30;
}

.auth-card {
  width: 100%;
  max-width: 480px;
  padding: 38px;
  border: 1px solid #e1e3e2;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 4px 18px rgba(52, 59, 48, 0.035);
}

.back-link {
  display: inline-block;
  margin-bottom: 25px;
  color: #7489a0;
  font-size: 0.85rem;
  text-decoration: none;
}

.back-link:hover {
  color: #526b88;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 28px;
  color: #526b88;
  font-weight: 700;
  letter-spacing: 1.2px;
}

.brand-icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #7489a0;
  color: white;
  font-size: 24px;
}

.brand-name {
  font-size: 0.95rem;
}

.eyebrow {
  margin-bottom: 10px;
  color: #7489a0;
  font-size: 0.72rem;
  letter-spacing: 1.6px;
}

h1 {
  margin-bottom: 10px;
  color: #343b30;
  font-size: 2rem;
  font-weight: 650;
}

.description {
  margin-bottom: 25px;
  color: #858981;
  font-size: 0.9rem;
  line-height: 1.8;
}

.form-group {
  margin-bottom: 17px;
}

label {
  display: block;
  margin-bottom: 8px;
  color: #4c554e;
  font-size: 0.9rem;
  font-weight: 600;
}

input {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid #dfe2e3;
  border-radius: 6px;
  background: white;
  color: #343b30;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}

input:focus {
  border-color: #7489a0;
  box-shadow: 0 0 0 3px rgba(116, 137, 160, 0.12);
}

.submit-button {
  width: 100%;
  margin-top: 10px;
  padding: 14px;
  border: none;
  border-radius: 6px;
  background: #526b88;
  color: white;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.submit-button:hover {
  background: #435b76;
}

.submit-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-message {
  margin: 12px 0;
  padding: 10px 12px;
  border: 1px solid #efd5d2;
  border-radius: 6px;
  background: #fff5f3;
  color: #b94d46;
  font-size: 0.85rem;
}

.notice {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #e7e8e5;
  color: #92968e;
  font-size: 0.75rem;
  line-height: 1.8;
}

@media (max-width: 500px) {
  .auth-card {
    padding: 28px 22px;
  }
}
</style>
