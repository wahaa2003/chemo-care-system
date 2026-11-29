
export default defineNuxtRouteMiddleware(async (to) => {
  // Firebase Authentication 僅在瀏覽器端執行
  if (import.meta.server) {
    return
  }

  const { loadProfile } = useAuth()

  let user

  try {
    user = await loadProfile()
  } catch (error) {
    console.error('Middleware 身分驗證失敗：', error)

    return navigateTo('/login', {
      replace: true,
    })
  }

  // 尚未登入
  if (!user) {
    return navigateTo('/login', {
      replace: true,
    })
  }

  console.log('Middleware 路由檢查：', {
    path: to.path,
    role: user.role,
    uid: user.uid,
  })

  // 護理師不可進入病人頁面
  if (
    to.path.startsWith('/patient') &&
    user.role === 'nurse'
  ) {
    console.log('護理師禁止進入病人頁面，導回 /nurse')

    return navigateTo('/nurse', {
      replace: true,
    })
  }

  // 病人不可進入護理師頁面
  if (
    to.path.startsWith('/nurse') &&
    user.role === 'patient'
  ) {
    console.log('病人禁止進入護理師頁面，導回 /patient')

    return navigateTo('/patient', {
      replace: true,
    })
  }
})
