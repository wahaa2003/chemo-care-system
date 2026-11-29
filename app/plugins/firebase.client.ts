
import {
  initializeApp,
  getApps,
  getApp,
  type FirebaseOptions,
} from 'firebase/app'

import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// 確認 Firebase 設定值存在，並統一轉換成字串
function getConfigValue(value: unknown, name: string): string {
  if (
    (typeof value !== 'string' && typeof value !== 'number') ||
    String(value).trim() === ''
  ) {
    throw new Error(
      `Firebase 設定缺失：${name}，請檢查專案根目錄的 .env 檔案。`
    )
  }

  return String(value).trim()
}

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()

  // 檢查設定值的型別與讀取狀態，不顯示實際設定內容
  console.log('Firebase 設定讀取狀態：', {
    apiKey: {
      exists: Boolean(config.public.firebaseApiKey),
      type: typeof config.public.firebaseApiKey,
    },
    authDomain: {
      exists: Boolean(config.public.firebaseAuthDomain),
      type: typeof config.public.firebaseAuthDomain,
    },
    projectId: {
      exists: Boolean(config.public.firebaseProjectId),
      type: typeof config.public.firebaseProjectId,
    },
    storageBucket: {
      exists: Boolean(config.public.firebaseStorageBucket),
      type: typeof config.public.firebaseStorageBucket,
    },
    messagingSenderId: {
      exists: Boolean(config.public.firebaseMessagingSenderId),
      type: typeof config.public.firebaseMessagingSenderId,
    },
    appId: {
      exists: Boolean(config.public.firebaseAppId),
      type: typeof config.public.firebaseAppId,
    },
  })

  // Firebase 設定
  const firebaseConfig: FirebaseOptions = {
    apiKey: getConfigValue(
      config.public.firebaseApiKey,
      'firebaseApiKey'
    ),

    authDomain: getConfigValue(
      config.public.firebaseAuthDomain,
      'firebaseAuthDomain'
    ),

    projectId: getConfigValue(
      config.public.firebaseProjectId,
      'firebaseProjectId'
    ),

    storageBucket: getConfigValue(
      config.public.firebaseStorageBucket,
      'firebaseStorageBucket'
    ),

    messagingSenderId: getConfigValue(
      config.public.firebaseMessagingSenderId,
      'firebaseMessagingSenderId'
    ),

    appId: getConfigValue(
      config.public.firebaseAppId,
      'firebaseAppId'
    ),
  }

  // 避免 Firebase 重複初始化
  const app = getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)

  const auth = getAuth(app)
  const db = getFirestore(app)

  console.log('Firebase 初始化成功：', {
    appName: app.name,
    projectId: app.options.projectId,
    authInitialized: Boolean(auth),
    firestoreInitialized: Boolean(db),
  })

  return {
    provide: {
      auth,
      db,
    },
  }
})
