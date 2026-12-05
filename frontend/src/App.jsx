
import { useCallback, useEffect, useState } from 'react'

import Sidebar from './components/Sidebar.jsx'
import Header from './components/Header.jsx'
import StatCard from './components/StatCard.jsx'

import MonthlyPerformance from './components/dashboard/MonthlyPerformance.jsx'
import RecentOrders from './components/dashboard/RecentOrders.jsx'

import OrdersPage from './pages/OrdersPage.jsx'
import FinancePage from './features/finance/pages/FinancePage.jsx'
import IncomePage from './features/finance/income/IncomePage.jsx'
import ExpensesPage from './features/finance/expenses/ExpensesPage.jsx'
import InventoryPage from './features/inventory/InventoryPage.jsx'
import ProductsPage from './features/products/ProductsPage.jsx'
import CustomersPage from './features/customers/CustomersPage.jsx'
import EmployeesPage from './features/employees/EmployeesPage.jsx'
import ReportsPage from './features/reports/ReportsPage.jsx'
import SettingsPage from './features/settings/SettingsPage.jsx'
import AdminPage from './features/admin/AdminPage.jsx'
import AIAssistant from './features/ai/AIAssistant.jsx'
import {
  SignInPage,
  RegisterPage,
  ForgotPasswordPage,
  FounderLoginPage,
} from './features/auth/AuthPages.jsx'
import FounderShell from './features/founder/FounderShell.jsx'
import {
  getFounderSession,
  setFounderSession,
} from './features/founder/founderStorage.js'

import { getBusinessStats } from './features/dashboard/dashboardStats.js'
import { useBusiness } from './contexts/BusinessContext.jsx'
import { t } from './utils/i18n.js'

import './App.css'

// Central page configuration
const PAGE_CONFIG = {
  dashboard: {
    title: 'Dashboard',
    breadcrumb: 'Workspace / Overview',
  },

  orders: {
    title: 'Orders',
    breadcrumb: 'Workspace / Orders',
  },

  products: {
    title: 'Products',
    breadcrumb: 'Workspace / Products',
  },

  customers: {
    title: 'Customers',
    breadcrumb: 'Workspace / Customers',
  },

  inventory: {
    title: 'Inventory',
    breadcrumb: 'Workspace / Inventory',
  },

  finance: {
    title: 'Finance',
    breadcrumb: 'Workspace / Finance',
  },

  employees: {
    title: 'Employees',
    breadcrumb: 'Workspace / Employees',
  },

  reports: {
    title: 'Reports',
    breadcrumb: 'Workspace / Reports',
  },

  settings: {
    title: 'Settings',
    breadcrumb: 'Workspace / Settings',
  },

  admin: {
    title: 'Admin',
    breadcrumb: 'Platform / Administration',
  },

  income: {
    title: 'Income',
    breadcrumb: 'Workspace / Finance / Income',
  },

  expenses: {
    title: 'Expenses',
    breadcrumb: 'Workspace / Finance / Expenses',
  },

  login: {
    title: 'Sign In',
    breadcrumb: 'Account / Sign In',
  },

  register: {
    title: 'Register',
    breadcrumb: 'Account / Register',
  },

  'forgot-password': {
    title: 'Reset Password',
    breadcrumb: 'Account / Forgot Password',
  },

  'nhs-pulse.comme': {
    title: 'Founder Sign In',
    breadcrumb: 'Founder / Sign In',
  },

  founder: {
    title: 'Founder Control Center',
    breadcrumb: 'Platform / Founder',
  },
}

// Get current page from URL hash
function getCurrentPage() {
  const page = window.location.hash.replace('#', '')

  return Object.hasOwn(PAGE_CONFIG, page)
    ? page
    : 'dashboard'
}

function App() {
  const { role, canViewPurchaseCost, language } = useBusiness()
  const [currentPage, setCurrentPage] = useState(getCurrentPage)
  const [founderSession, setFounderSessionState] = useState(getFounderSession)
  const [businessStats, setBusinessStats] = useState(() =>
    getBusinessStats({ canViewFinance: canViewPurchaseCost }),
  )

  // Refresh dashboard statistics
  const refreshBusinessStats = useCallback(() => {
    setBusinessStats(
      getBusinessStats({ canViewFinance: canViewPurchaseCost }),
    )
  }, [canViewPurchaseCost])

  // Listen for navigation and data updates
  useEffect(() => {
    const handleHashChange = () => {
      setCurrentPage(getCurrentPage())
      refreshBusinessStats()
    }

    const handleDataUpdate = () => {
      refreshBusinessStats()
    }

    window.addEventListener('hashchange', handleHashChange)
    window.addEventListener('storage', handleDataUpdate)
    window.addEventListener('npulse-orders-updated', handleDataUpdate)
    window.addEventListener('npulse-income-updated', handleDataUpdate)
    window.addEventListener('npulse-expenses-updated', handleDataUpdate)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      window.removeEventListener('storage', handleDataUpdate)
      window.removeEventListener('npulse-orders-updated', handleDataUpdate)
      window.removeEventListener('npulse-income-updated', handleDataUpdate)
      window.removeEventListener('npulse-expenses-updated', handleDataUpdate)
    }
  }, [refreshBusinessStats])

  // Refresh statistics when changing pages
  useEffect(() => {
    refreshBusinessStats()
  }, [currentPage, refreshBusinessStats])

  const currentPageInfo = PAGE_CONFIG[currentPage]

  if (currentPage === 'login') {
    return <SignInPage />
  }

  if (currentPage === 'register') {
    return <RegisterPage />
  }

  if (currentPage === 'forgot-password') {
    return <ForgotPasswordPage />
  }

  if (currentPage === 'nhs-pulse.comme') {
    return (
      <FounderLoginPage
        onFounderSuccess={(session) => setFounderSessionState(session)}
      />
    )
  }

  if (currentPage === 'founder') {
    if (!founderSession) {
      return (
        <FounderLoginPage
          onFounderSuccess={(session) => setFounderSessionState(session)}
        />
      )
    }
    return (
      <FounderShell
        session={founderSession}
        onLogout={() => {
          setFounderSession(null)
          setFounderSessionState(null)
          window.location.hash = '#nhs-pulse.comme'
        }}
      />
    )
  }

  // Render selected page
 
const renderPage = () => {
  const ownerOnlyPages = [
    'finance',
    'income',
    'expenses',
    'employees',
    'reports',
    'settings',
  ]

  if (!canViewPurchaseCost && ownerOnlyPages.includes(currentPage)) {
    return (
      <section className="welcome-section">
        <p className="eyebrow">ACCESS RESTRICTED</p>
        <h2>Business Owner Access Required</h2>
        <p>
          Financial details, purchase costs, profits, and team payroll are
          hidden in Moderator mode.
        </p>
        <button
          className="primary-button"
          type="button"
          onClick={() => {
            window.location.hash = '#dashboard'
          }}
        >
          Back to Dashboard
        </button>
      </section>
    )
  }

  if (currentPage === 'admin' && role !== 'platform_admin') {
    return (
      <section className="welcome-section">
        <p className="eyebrow">ACCESS RESTRICTED</p>
        <h2>Platform Admin Access Required</h2>
        <p>Switch to Platform Admin (PA) to view platform-level management.</p>
        <button
          className="primary-button"
          type="button"
          onClick={() => {
            window.location.hash = '#dashboard'
          }}
        >
          Back to Dashboard
        </button>
      </section>
    )
  }

  switch (currentPage) {
    case 'orders':
      return <OrdersPage />

    case 'products':
      return <ProductsPage />

    case 'customers':
      return <CustomersPage />

    case 'inventory':
      return <InventoryPage />

    case 'finance':
      return <FinancePage />

    case 'employees':
      return <EmployeesPage />

    case 'reports':
      return <ReportsPage />

    case 'settings':
      return <SettingsPage />

    case 'admin':
      return <AdminPage />

    case 'income':
      return <IncomePage />

    case 'expenses':
      return <ExpensesPage />

    case 'dashboard':
    default:
      return (
        <>
          <section className="welcome-section">
            <p className="eyebrow">BUSINESS OVERVIEW</p>

            <h2>{t(language, 'welcomeTitle')}</h2>

            <p>{t(language, 'welcomeSubtitle')}</p>

            <button
              className="primary-button"
              type="button"
              onClick={() => {
                window.location.hash = '#orders'
              }}
            >
              {t(language, 'addNewOrder')}
            </button>
          </section>

          <section className="stats-grid">
            {businessStats.map((stat) => (
              <StatCard
                key={stat.title}
                title={stat.title}
                value={stat.value}
                change={stat.change}
                icon={stat.icon}
              />
            ))}
          </section>

          {canViewPurchaseCost && <MonthlyPerformance />}

          <RecentOrders />
        </>
      )
  }
}

  return (
    <div className="app">
      <Sidebar />

      <main className="main-content">
        <Header
          title={t(language, currentPageInfo.title)}
          breadcrumb={currentPageInfo.breadcrumb}
        />

        {renderPage()}
      </main>

      <AIAssistant />
    </div>
  )
}

export default App
