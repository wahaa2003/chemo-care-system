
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

export type CareRecordStatus =
    | 'pending'
    | 'in_progress'
    | 'completed'

export interface CareRecord {
    id: string
    patientId: string
    nurseId: string
    reportId: string
    assessment: string
    intervention: string
    followUpPlan: string
    status: CareRecordStatus
    createdAt: any
    updatedAt?: any
}

export const useCareRecords = () => {
    const { $db, $auth } = useNuxtApp()

    const records = useState<CareRecord[]>(
        'careRecords',
        () => []
    )

    const loading = useState<boolean>(
        'careRecordsLoading',
        () => false
    )

    const error = useState<string>(
        'careRecordsError',
        () => ''
    )

    // 載入指定病人的照護紀錄
    const loadCareRecords = async (
        patientId: string
    ) => {
        if (!patientId) {
            throw new Error('缺少病人 UID')
        }

        const nurseId = $auth.currentUser?.uid

        if (!nurseId) {
            throw new Error('找不到目前登入的護理師帳號')
        }

        loading.value = true
        error.value = ''

        try {
            const recordsRef = collection($db, 'careRecords')

            const q = query(
                recordsRef,
                where('patientId', '==', patientId),
                where('nurseId', '==', nurseId),
                orderBy('createdAt', 'desc')
            )

            const snapshot = await getDocs(q)

            records.value = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data(),
            })) as CareRecord[]

            return records.value
        } catch (err: any) {
            console.error('載入照護紀錄失敗：', err)

            error.value = err.message || '載入照護紀錄失敗'

            throw err
        } finally {
            loading.value = false
        }
    }

    // 新增照護紀錄
    const createCareRecord = async (data: {
        patientId: string
        reportId: string
        assessment: string
        intervention: string
        followUpPlan: string
    }) => {
        error.value = ''

        const nurseId = $auth.currentUser?.uid

        if (!nurseId) {
            throw new Error('找不到目前登入的護理師帳號')
        }

        if (!data.patientId || !data.reportId) {
            throw new Error('缺少病人或症狀回報資料')
        }

        if (
            !data.assessment.trim() &&
            !data.intervention.trim() &&
            !data.followUpPlan.trim()
        ) {
            throw new Error('請至少填寫一項照護內容')
        }

        try {
            const documentRef = await addDoc(
                collection($db, 'careRecords'),
                {
                    patientId: data.patientId,
                    nurseId,
                    reportId: data.reportId,
                    assessment: data.assessment.trim(),
                    intervention: data.intervention.trim(),
                    followUpPlan: data.followUpPlan.trim(),
                    status: 'pending',
                    createdAt: serverTimestamp(),
                }
            )

            return documentRef.id
        } catch (err: any) {
            console.error('新增照護紀錄失敗：', err)

            error.value = err.message || '新增照護紀錄失敗'

            throw err
        }
    }

    // 修改照護紀錄
    const updateCareRecord = async (
        recordId: string,
        data: {
            assessment: string
            intervention: string
            followUpPlan: string
            status: CareRecordStatus
        }
    ) => {
        error.value = ''

        if (!recordId) {
            throw new Error('缺少照護紀錄 ID')
        }

        if (
            !data.assessment.trim() &&
            !data.intervention.trim() &&
            !data.followUpPlan.trim()
        ) {
            throw new Error('請至少保留一項照護內容')
        }

        try {
            await updateDoc(
                doc($db, 'careRecords', recordId),
                {
                    assessment: data.assessment.trim(),
                    intervention: data.intervention.trim(),
                    followUpPlan: data.followUpPlan.trim(),
                    status: data.status,
                    updatedAt: serverTimestamp(),
                }
            )

            records.value = records.value.map(record =>
                record.id === recordId
                    ? {
                        ...record,
                        assessment: data.assessment.trim(),
                        intervention: data.intervention.trim(),
                        followUpPlan: data.followUpPlan.trim(),
                        status: data.status,
                    }
                    : record
            )
        } catch (err: any) {
            console.error('更新照護紀錄失敗：', err)

            error.value = err.message || '更新照護紀錄失敗'

            throw err
        }
    }

    return {
        records,
        loading,
        error,
        loadCareRecords,
        createCareRecord,
        updateCareRecord,
    }
}
