
<script setup lang="ts">
import { ref } from 'vue'

const email = ref('')
const password = ref('')
const errorMessage = ref('')

const { login, isLoading } = useAuth()

async function handleLogin() {
  errorMessage.value = ''

  try {
    const user = await login(email.value, password.value)

    if (user.role === 'nurse') {
      await navigateTo('/nurse')
    } else {
      await navigateTo('/patient')
    }
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : '登入失敗，請稍後再試。'
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <div class="brand">
        <span class="brand-icon">+</span>
        <span class="brand-name">CHEMO CARE</span>
      </div>

      <p class="eyebrow">PATIENT & NURSE PORTAL</p>

      <h1>歡迎回來</h1>

      <p class="description">
        請登入帳號，進入居家健康照護系統。
      </p>

      <form @submit.prevent="handleLogin">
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
          <label for="password">密碼</label>
          <input
            id="password"
            v-model="password"
            type="password"
            placeholder="請輸入密碼"
            autocomplete="current-password"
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
          {{ isLoading ? '登入中...' : '登入系統' }}
        </button>
      </form>

      <div class="register-link">
        還沒有病人帳號？
        <NuxtLink to="/register">註冊帳號</NuxtLink>
      </div>
    </section>

    <p class="bottom-note">
      居家健康照護 · 病人與護理師雙向關懷
    </p>
  </main>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 40px 20px;
  background: #f5f5f1;
  color: #343b30;
}

.auth-card {
  width: 100%;
  max-width: 440px;
  padding: 38px;
  border: 1px solid #e1e3e2;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 4px 18px rgba(52, 59, 48, 0.035);
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 36px;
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
  margin-bottom: 30px;
  color: #858981;
  font-size: 0.9rem;
  line-height: 1.8;
}

.form-group {
  margin-bottom: 20px;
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
  padding: 13px 14px;
  border: 1px solid #dfe2e3;
  border-radius: 6px;
  background: #fff;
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
  margin-top: 12px;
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

.register-link {
  margin-top: 25px;
  color: #858981;
  font-size: 0.9rem;
  text-align: center;
}

.register-link a {
  color: #526b88;
  font-weight: 600;
  text-decoration: none;
}

.register-link a:hover {
  text-decoration: underline;
}

.bottom-note {
  margin-top: 30px;
  color: #9a9d96;
  font-size: 0.75rem;
}

@media (max-width: 500px) {
  .auth-card {
    padding: 28px 22px;
  }
}
</style>
