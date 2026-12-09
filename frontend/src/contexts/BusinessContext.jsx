import { createContext, useContext, useEffect, useState } from 'react'
import { getSettings } from '../features/settings/settingsStorage'
import {
  getAuthToken,
  setAuthToken,
  loginAccount,
  registerBusinessAccount,
  fetchCurrentAccount,
} from '../services/apiClient'
import { syncFromBackend } from '../services/cloudSync'

const BusinessContext = createContext(null)

const STORAGE_KEY = 'npulse-current-business-id'
const ROLE_STORAGE_KEY = 'npulse-current-role'
const USER_STORAGE_KEY = 'npulse-auth-user'
const DEFAULT_BUSINESS_ID = 'demo-business'
const DEFAULT_ROLE = 'owner'

export function BusinessProvider({ children }) {
  const [businessId, setBusinessId] = useState(() => {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_BUSINESS_ID
  })

  const [role, setRole] = useState(() => {
    return localStorage.getItem(ROLE_STORAGE_KEY) || DEFAULT_ROLE
  })

  const [authUser, setAuthUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const [language, setLanguage] = useState(() => {
    return getSettings(
      localStorage.getItem(STORAGE_KEY) || DEFAULT_BUSINESS_ID,
    ).language
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, businessId)
  }, [businessId])

  useEffect(() => {
    localStorage.setItem(ROLE_STORAGE_KEY, role)
  }, [role])

  useEffect(() => {
    const syncLang = () => {
      setLanguage(getSettings(businessId).language || 'en')
    }
    syncLang()
    window.addEventListener('npulse-settings-updated', syncLang)
    return () => {
      window.removeEventListener('npulse-settings-updated', syncLang)
    }
  }, [businessId])

  useEffect(() => {
    const token = getAuthToken()
    if (!token) return
    fetchCurrentAccount()
      .then((data) => {
        if (data?.user) {
          setAuthUser(data.user)
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user))
          if (data.user.business_id) setBusinessId(data.user.business_id)
          if (data.user.role) setRole(data.user.role)
          if (data.user.business_id) {
            syncFromBackend(
              data.user.business_id,
              data.user.role === 'owner' || data.user.role === 'platform_admin',
            )
          }
        }
      })
      .catch(() => {
        // Backend offline or token expired; stay in current local mode.
      })
  }, [])

  async function loginWithBackend(email, password) {
    const data = await loginAccount(email, password)
    setAuthToken(data.token)
    setAuthUser(data.user)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user))
    if (data.user?.business_id) setBusinessId(data.user.business_id)
    if (data.user?.role) setRole(data.user.role)
    if (data.user?.business_id) {
      await syncFromBackend(
        data.user.business_id,
        data.user.role === 'owner' || data.user.role === 'platform_admin',
      )
    }
    return data
  }

  async function registerWithBackend(payload) {
    const data = await registerBusinessAccount(payload)
    setAuthToken(data.token)
    setAuthUser(data.user)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user))
    if (data.user?.business_id) setBusinessId(data.user.business_id)
    if (data.user?.role) setRole(data.user.role)
    if (data.user?.business_id) {
      await syncFromBackend(data.user.business_id, true)
    }
    return data
  }

  function logoutAccount() {
    setAuthToken('')
    setAuthUser(null)
    localStorage.removeItem(USER_STORAGE_KEY)
    setBusinessId(DEFAULT_BUSINESS_ID)
    setRole(DEFAULT_ROLE)
  }

  const isAuthenticated = Boolean(authUser && getAuthToken())
  const canViewPurchaseCost = role === 'owner' || role === 'platform_admin'

  return (
    <BusinessContext.Provider
      value={{
        businessId,
        setBusinessId,
        role,
        setRole,
        canViewPurchaseCost,
        language,
        isAuthenticated,
        authUser,
        loginWithBackend,
        registerWithBackend,
        logoutAccount,
      }}
    >
      {children}
    </BusinessContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBusiness() {
  const context = useContext(BusinessContext)

  if (!context) {
    throw new Error('useBusiness must be used inside BusinessProvider')
  }

  return context
}
