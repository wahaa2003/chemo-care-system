
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'

import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'

export type UserRole = 'patient' | 'nurse'

export interface AuthProfile {
  uid: string
  email: string
  displayName: string
  phone: string
  role: UserRole
  active: boolean
}

export function useAuth() {
  const profile = useState<AuthProfile | null>(
    'auth-profile',
    () => null
  )

  const isLoading = useState<boolean>(
    'auth-loading',
    () => false
  )

  // 讀取 Firebase 使用者資料
  async function loadProfile(): Promise<AuthProfile | null> {
    if (import.meta.server) {
      return null
    }

    const { $auth, $db } = useNuxtApp()

    // 等待 Firebase 完成初始登入狀態判定
    await $auth.authStateReady()

    const authUser = $auth.currentUser

    if (!authUser) {
      profile.value = null
      return null
    }

    // 從 Firestore 取得角色資料
    const userRef = doc($db, 'users', authUser.uid)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) {
      profile.value = null
      throw new Error('此帳號尚未建立系統身分，請聯絡管理者。')
    }

    const data = userSnap.data()

    if (
      (data.role !== 'patient' && data.role !== 'nurse') ||
      data.active !== true
    ) {
      profile.value = null
      throw new Error('帳號身分無效或已停用，請聯絡管理者。')
    }

    const userProfile: AuthProfile = {
      uid: authUser.uid,
      email: authUser.email || '',
      displayName: data.displayName || '使用者',
      phone: data.phone || '',
      role: data.role,
      active: data.active,
    }

    profile.value = userProfile

    return userProfile
  }

  // Firebase 錯誤訊息轉換
  function getErrorMessage(error: unknown): string {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : ''

    const errorMessages: Record<string, string> = {
      'auth/invalid-email': '電子郵件格式不正確。',
      'auth/user-not-found': '找不到此帳號。',
      'auth/wrong-password': '密碼錯誤。',
      'auth/invalid-credential': '電子郵件或密碼錯誤。',
      'auth/email-already-in-use': '此電子郵件已經註冊。',
      'auth/weak-password': '密碼強度不足，請至少使用 8 個字元。',
      'auth/too-many-requests': '登入次數過多，請稍後再試。',
      'auth/network-request-failed': '網路連線失敗，請檢查網路。',
    }

    if (errorMessages[code]) {
      return errorMessages[code]
    }

    return error instanceof Error
      ? error.message
      : '系統發生錯誤，請稍後再試。'
  }

  // 病人註冊
  async function registerPatient(
    displayName: string,
    email: string,
    password: string,
    phone = ''
  ): Promise<AuthProfile> {
    const { $auth, $db } = useNuxtApp()

    isLoading.value = true

    let accountCreated = false

    try {
      const name = displayName.trim()
      const normalizedEmail = email.trim().toLowerCase()

      if (!name) {
        throw new Error('請輸入姓名。')
      }

      // 建立 Firebase Authentication 帳號
      const credential = await createUserWithEmailAndPassword(
        $auth,
        normalizedEmail,
        password
      )

      accountCreated = true

      const user = credential.user

      // 建立使用者資料
      await setDoc(doc($db, 'users', user.uid), {
        uid: user.uid,
        email: user.email,
        displayName: name,
        phone,
        role: 'patient',
        active: true,
        createdAt: serverTimestamp(),
      })

      // 建立病人資料
      await setDoc(doc($db, 'patients', user.uid), {
        uid: user.uid,
        email: user.email,
        displayName: name,
        phone,
        assignedNurseId: null,
        createdAt: serverTimestamp(),
      })

      const newProfile: AuthProfile = {
        uid: user.uid,
        email: user.email || normalizedEmail,
        displayName: name,
        phone,
        role: 'patient',
        active: true,
      }

      profile.value = newProfile

      return newProfile

    } catch (error) {
      profile.value = null

      // 如果註冊過程失敗，避免保留登入狀態
      if (accountCreated && $auth.currentUser) {
        await signOut($auth)
      }

      throw new Error(getErrorMessage(error))

    } finally {
      isLoading.value = false
    }
  }

  // 登入
  async function login(
    email: string,
    password: string
  ): Promise<AuthProfile> {
    const { $auth } = useNuxtApp()

    isLoading.value = true

    try {
      await signInWithEmailAndPassword(
        $auth,
        email.trim(),
        password
      )

      const userProfile = await loadProfile()

      if (!userProfile) {
        throw new Error('無法取得使用者身分資料。')
      }

      return userProfile

    } catch (error) {
      profile.value = null

      if ($auth.currentUser) {
        await signOut($auth)
      }

      throw new Error(getErrorMessage(error))

    } finally {
      isLoading.value = false
    }
  }

  // 登出
  async function logout() {
    const { $auth } = useNuxtApp()

    await signOut($auth)

    profile.value = null
  }

  return {
    profile,
    isLoading,
    loadProfile,
    registerPatient,
    login,
    logout,
  }
}
