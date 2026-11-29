import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore'

const { $db } = useNuxtApp()

export interface Patient {
  uid: string
  displayName: string
  email: string
  phone: string
  assignedNurseId: string | null
  createdAt?: any
  updatedAt?: any
}

export const usePatients = () => {
  const patients = useState<Patient[]>('patients', () => [])
  const loading = useState<boolean>('patients-loading', () => false)
  const error = useState<string>('patients-error', () => '')

  // 取得所有指派給目前護理師的病人
  const loadAssignedPatients = async (nurseId: string) => {
    loading.value = true
    error.value = ''

    try {
      const patientsRef = collection($db, 'patients')

      const q = query(
        patientsRef,
        where('assignedNurseId', '==', nurseId)
      )

      const snapshot = await getDocs(q)

      patients.value = snapshot.docs.map((document) => {
        const data = document.data()

        return {
          uid: document.id,
          displayName: data.displayName || '未設定姓名',
          email: data.email || '',
          phone: data.phone || '',
          assignedNurseId: data.assignedNurseId || null,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        }
      })

      return patients.value
    } catch (err: any) {
      console.error('載入病人資料失敗：', err)

      error.value = err.message || '載入病人資料失敗'

      return []
    } finally {
      loading.value = false
    }
  }

  // 取得單一病人資料
  const getPatientById = async (patientId: string) => {
    try {
      const patientRef = doc($db, 'patients', patientId)
      const snapshot = await getDoc(patientRef)

      if (!snapshot.exists()) {
        return null
      }

      const data = snapshot.data()

      return {
        uid: snapshot.id,
        displayName: data.displayName || '未設定姓名',
        email: data.email || '',
        phone: data.phone || '',
        assignedNurseId: data.assignedNurseId || null,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      } as Patient
    } catch (err: any) {
      console.error('取得病人資料失敗：', err)
      error.value = err.message || '取得病人資料失敗'
      return null
    }
  }

  // 修改病人基本資料
  const updatePatient = async (
    patientId: string,
    updates: {
      displayName?: string
      phone?: string
    }
  ) => {
    try {
      const patientRef = doc($db, 'patients', patientId)

      await updateDoc(patientRef, {
        ...updates,
        updatedAt: serverTimestamp(),
      })

      // 同步更新本地病人列表
      patients.value = patients.value.map((patient) =>
        patient.uid === patientId
          ? { ...patient, ...updates }
          : patient
      )

      return true
    } catch (err: any) {
      console.error('更新病人資料失敗：', err)
      error.value = err.message || '更新病人資料失敗'
      return false
    }
  }

  // 清空本地資料
  const clearPatients = () => {
    patients.value = []
    error.value = ''
  }

  return {
    patients,
    loading,
    error,
    loadAssignedPatients,
    getPatientById,
    updatePatient,
    clearPatients,
  }
}