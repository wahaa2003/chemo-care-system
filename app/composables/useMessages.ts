
import {
    addDoc,
    collection,
    getDocs,
    query,
    where,
    orderBy,
    doc,
    updateDoc,
    serverTimestamp,
} from 'firebase/firestore'

export type MessageRole = 'nurse' | 'patient'

export interface Message {
    id: string
    patientId: string
    nurseId: string
    senderId: string
    senderRole: MessageRole
    content: string
    createdAt: any
    isRead: boolean
    reportId?: string
}

export const useMessages = () => {
    const { $db } = useNuxtApp()

    const messages = useState<Message[]>(
        'messages',
        () => []
    )

    const loading = useState<boolean>(
        'messagesLoading',
        () => false
    )

    const error = useState<string>(
        'messagesError',
        () => ''
    )

    // 載入指定病人的訊息
    // nurseId 有提供時，會額外限制護理師 UID
    const loadMessages = async (
        patientId: string,
        nurseId?: string
    ) => {
        if (!patientId) {
            throw new Error('缺少病人 UID')
        }

        loading.value = true
        error.value = ''

        try {
            const messagesRef = collection($db, 'messages')

            const conditions = [
                where('patientId', '==', patientId),
            ]

            if (nurseId) {
                conditions.push(
                    where('nurseId', '==', nurseId)
                )
            }

            const q = query(
                messagesRef,
                ...conditions,
                orderBy('createdAt', 'asc')
            )

            const snapshot = await getDocs(q)

            messages.value = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data(),
            })) as Message[]

            return messages.value
        } catch (err: any) {
            console.error('載入訊息失敗：', err)

            error.value =
                err.message || '載入訊息失敗'

            // 不吞掉錯誤，讓頁面知道真正失敗的步驟
            throw err
        } finally {
            loading.value = false
        }
    }

    // 傳送訊息
    const sendMessage = async (data: {
        patientId: string
        nurseId: string
        senderId: string
        senderRole: MessageRole
        content: string
        reportId?: string
    }) => {
        error.value = ''

        const content = data.content.trim()

        if (!content) {
            throw new Error('訊息內容不能為空')
        }

        if (!data.patientId || !data.nurseId) {
            throw new Error('缺少病人或護理師 UID')
        }

        if (!data.senderId) {
            throw new Error('缺少傳送者 UID')
        }

        const messageData: Record<string, any> = {
            patientId: data.patientId,
            nurseId: data.nurseId,
            senderId: data.senderId,
            senderRole: data.senderRole,
            content,
            createdAt: serverTimestamp(),
            isRead: false,
        }

        if (data.reportId) {
            messageData.reportId = data.reportId
        }

        try {
            const documentRef = await addDoc(
                collection($db, 'messages'),
                messageData
            )

            return documentRef.id
        } catch (err: any) {
            console.error('發送訊息失敗：', err)

            error.value =
                err.message || '發送訊息失敗'

            throw err
        }
    }

    // 更新訊息為已讀
    // 更新訊息為已讀
    const markMessageAsRead = async (
        messageId: string
    ) => {
        // 如果本地資料已經是已讀，就不再重複更新
        const currentMessage = messages.value.find(
            message => message.id === messageId
        )

        if (currentMessage?.isRead === true) {
            return
        }

        try {
            await updateDoc(
                doc($db, 'messages', messageId),
                { isRead: true }
            )

            messages.value = messages.value.map(message =>
                message.id === messageId
                    ? { ...message, isRead: true }
                    : message
            )
        } catch (err: any) {
            console.error('更新訊息已讀狀態失敗：', err)

            error.value =
                err.message || '更新已讀狀態失敗'

            throw err
        }
    }

    return {
        messages,
        loading,
        error,
        loadMessages,
        sendMessage,
        markMessageAsRead,
    }
}
