
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore'

export interface DailyJournal {
  id: string
  patientId: string
  journalDate: string
  water: boolean
  nutrition: boolean
  activity: boolean
  rest: boolean
  oralCare: boolean
  createdAt?: any
  updatedAt?: any
}

export interface DailyJournalChecklist {
  water: boolean
  nutrition: boolean
  activity: boolean
  rest: boolean
  oralCare: boolean
}

// 取得本地日期，避免 UTC 日期造成跨日問題
function getLocalDate(): string {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export const useDailyJournal = () => {
  const { $auth, $db } = useNuxtApp()

  const journal = useState<DailyJournal | null>(
    'daily-journal-current',
    () => null
  )

  const isLoading = useState(
    'daily-journal-loading',
    () => false
  )

  const isSaving = useState(
    'daily-journal-saving',
    () => false
  )

  const errorMessage = useState<string>(
    'daily-journal-error',
    () => ''
  )

  // 取得指定日期的日誌
  const loadDailyJournal = async (
    journalDate: string = getLocalDate()
  ) => {
    const user = $auth.currentUser

    if (!user) {
      errorMessage.value = '請先登入'
      return null
    }

    isLoading.value = true
    errorMessage.value = ''

    try {
      const patientId = user.uid
      const journalId = `${patientId}_${journalDate}`

      const journalRef = doc(
        $db,
        'dailyJournals',
        journalId
      )

      const snapshot = await getDoc(journalRef)

      if (!snapshot.exists()) {
        journal.value = null
        return null
      }

      journal.value = {
        id: snapshot.id,
        ...snapshot.data(),
      } as DailyJournal

      return journal.value
    } catch (error: any) {
      console.error('讀取每日健康日誌失敗：', error)

      errorMessage.value =
        error.message || '讀取每日健康日誌失敗'

      throw error
    } finally {
      isLoading.value = false
    }
  }

  // 儲存或更新每日健康日誌
  const saveDailyJournal = async (
    checklist: DailyJournalChecklist,
    journalDate: string = getLocalDate()
  ) => {
    const user = $auth.currentUser

    if (!user) {
      errorMessage.value = '請先登入'
      return false
    }

    isSaving.value = true
    errorMessage.value = ''

    try {
      const patientId = user.uid
      const journalId = `${patientId}_${journalDate}`

      const journalRef = doc(
        $db,
        'dailyJournals',
        journalId
      )

      const snapshot = await getDoc(journalRef)

      if (snapshot.exists()) {
        // 已有當日紀錄：更新原本資料
        await updateDoc(journalRef, {
          water: checklist.water,
          nutrition: checklist.nutrition,
          activity: checklist.activity,
          rest: checklist.rest,
          oralCare: checklist.oralCare,
          updatedAt: serverTimestamp(),
        })
      } else {
        // 沒有當日紀錄：建立新資料
        await setDoc(journalRef, {
          patientId,
          journalDate,

          water: checklist.water,
          nutrition: checklist.nutrition,
          activity: checklist.activity,
          rest: checklist.rest,
          oralCare: checklist.oralCare,

          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }

      // 重新讀取，讓畫面取得最新資料
      await loadDailyJournal(journalDate)

      return true
    } catch (error: any) {
      console.error('儲存每日健康日誌失敗：', error)

      errorMessage.value =
        error.message || '儲存每日健康日誌失敗'

      throw error
    } finally {
      isSaving.value = false
    }
  }

  return {
    journal,
    isLoading,
    isSaving,
    errorMessage,
    loadDailyJournal,
    saveDailyJournal,
  }
}
