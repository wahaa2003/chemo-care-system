
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',

  // GitHub Pages 使用靜態網站部署。
  // 你的 Firebase 登入與資料操作都在瀏覽器端進行，
  // 因此這個專案採用 Client-Side Rendering。
  ssr: false,

  devtools: {
    enabled: true,
  },

  runtimeConfig: {
    public: {
      firebaseApiKey: '',
      firebaseAuthDomain: '',
      firebaseProjectId: '',
      firebaseStorageBucket: '',
      firebaseMessagingSenderId: '',
      firebaseAppId: '',
    },
  },
})
