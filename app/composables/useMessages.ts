
import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  query,
  where,
  orderBy,
  updateDoc,
  doc,
  onSnapshot,
} from 'firebase/firestore'

import { ref } from 'vue'

export interface MessageRecord {
  id: string
  patientId: string
  nurseId: string
  senderId: string
  senderRole: 'nurse' | 'patient'
  content: string
  createdAt: any
  isRead: boolean
  reportId?: string
}

export function useMessages() {
  const { $db } = useNuxtApp()

  const messages = ref<MessageRecord[]>([])
  const loading = ref(false)
  const error = ref('')

  // 建立訊息查詢條件
  function createMessageQuery(patientId: string, nurseId?: string) {
    const conditions = [
      where('patientId', '==', patientId),
    ]

    if (nurseId) {
      conditions.push(where('nurseId', '==', nurseId))
    }

    return query(
      collection($db, 'messages'),
      ...conditions,
      orderBy('createdAt', 'asc')
    )
  }

  // 原本的一次性讀取功能，保留以維持相容性
  async function loadMessages(patientId: string, nurseId?: string) {
    loading.value = true
    error.value = ''

    try {
      const q = createMessageQuery(patientId, nurseId)
      const snapshot = await getDocs(q)

      messages.value = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data(),
      })) as MessageRecord[]

    } catch (err) {
      error.value = err instanceof Error
        ? err.message
        : '讀取訊息失敗'

      throw err
    } finally {
      loading.value = false
    }
  }

  // 即時監聽訊息
  // 有新增訊息或已讀狀態改變時，畫面會自動更新
  function listenToMessages(
    patientId: string,
    nurseId?: string
  ) {
    loading.value = true
    error.value = ''

    const q = createMessageQuery(patientId, nurseId)

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        messages.value = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data(),
        })) as MessageRecord[]

        loading.value = false
      },
      (err) => {
        console.error('即時訊息監聽失敗：', err)

        error.value = err.message || '即時讀取訊息失敗'
        loading.value = false
      }
    )

    // 回傳停止監聽的方法
    return unsubscribe
  }

  // 傳送訊息
  async function sendMessage(data: {
    patientId: string
    nurseId: string
    senderId: string
    senderRole: 'nurse' | 'patient'
    content: string
    reportId?: string
  }) {
    const content = data.content.trim()

    if (!content) {
      throw new Error('訊息內容不可為空白')
    }

    await addDoc(collection($db, 'messages'), {
      patientId: data.patientId,
      nurseId: data.nurseId,
      senderId: data.senderId,
      senderRole: data.senderRole,
      content,
      createdAt: serverTimestamp(),
      isRead: false,
      ...(data.reportId ? { reportId: data.reportId } : {}),
    })
  }

  // 將訊息標記為已讀
  async function markMessageAsRead(messageId: string) {
    await updateDoc(
      doc($db, 'messages', messageId),
      {
        isRead: true,
      }
    )

    // 即時更新本地狀態
    const target = messages.value.find(
      item => item.id === messageId
    )

    if (target) {
      target.isRead = true
    }
  }

  return {
    messages,
    loading,
    error,
    loadMessages,
    listenToMessages,
    sendMessage,
    markMessageAsRead,
  }
}
