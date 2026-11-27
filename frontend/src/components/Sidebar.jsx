
import { useEffect, useState } from 'react'
import { useBusiness } from '../contexts/BusinessContext'
import { t } from '../utils/i18n'
import './Sidebar.css'

// Navigation configuration
const mainItems = [
  { label: 'Dashboard', href: '#dashboard', icon: 'dashboard' },
  { label: 'Orders', href: '#orders', icon: 'orders' },
  { label: 'Products', href: '#products', icon: 'products' },
  { label: 'Customers', href: '#customers', icon: 'customers' },
  { label: 'Inventory', href: '#inventory', icon: 'inventory' },
]

const managementItems = [
  { label: 'Finance', href: '#finance', icon: 'finance' },
  { label: 'Employees', href: '#employees', icon: 'employees' },
  { label: 'Reports', href: '#reports', icon: 'reports' },
]

const settingsItem = { label: 'Settings', href: '#settings', icon: 'settings' }
const adminItem = { label: 'Admin', href: '#admin', icon: 'admin' }

const allItems = [
  ...mainItems,
  ...managementItems,
  { label: 'Income', href: '#income', icon: 'income' },
  settingsItem,
  adminItem,
]

// Get active page from URL
function getActiveItem() {
  const currentHash = window.location.hash || '#dashboard'

  const matchedItem = allItems.find(
    (item) => item.href === currentHash,
  )

  return matchedItem ? matchedItem.label : 'Dashboard'
}

// Navigation Icon
function NavIcon({ name }) {
  const props = {
    width: 21,
    height: 21,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  }

  switch (name) {
    case 'dashboard':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      )

    case 'orders':
      return (
        <svg {...props}>
          <path d="M6 3h9l4 4v14H6z" />
          <path d="M14 3v5h5M9 13h7M9 17h7" />
        </svg>
      )

    case 'products':
      return (
        <svg {...props}>
          <path d="m12 3 9 5-9 5-9-5 9-5Z" />
          <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
        </svg>
      )

    case 'customers':
      return (
        <svg {...props}>
          <circle cx="9" cy="8" r="4" />
          <path d="M2 21v-2a7 7 0 0 1 14 0v2M19 8a4 4 0 0 1 0 8M22 21v-2a7 7 0 0 0-3-5.7" />
        </svg>
      )

    case 'inventory':
      return (
        <svg {...props}>
          <path d="M3 7h18v14H3zM3 7l3-4h12l3 4M9 11h6" />
        </svg>
      )

    case 'finance':
    case 'income':
      return (
        <svg {...props}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20M16 14h2" />
        </svg>
      )

    case 'employees':
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
        </svg>
      )

    case 'reports':
      return (
        <svg {...props}>
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </svg>
      )

    case 'settings':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      )

    case 'admin':
      return (
        <svg {...props}>
          <path d="M12 2 4 5v6c0 5 3.5 9.5 8 11 4.5-1.5 8-6 8-11V5l-8-3Z" />
        </svg>
      )

    default:
      return (
        <svg {...props}>
          <circle cx="5" cy="12" r="1" />
          <circle cx="12" cy="12" r="1" />
          <circle cx="19" cy="12" r="1" />
        </svg>
      )
  }
}

function Sidebar() {
  const { role, setRole, canViewPurchaseCost, language } = useBusiness()
  const [activeItem, setActiveItem] = useState(getActiveItem)
  const [moreOpen, setMoreOpen] = useState(false)

  const isAdmin = false
  const roleCode = role === 'moderator' ? 'MO' : 'BO'
  const visibleManagementItems = canViewPurchaseCost ? managementItems : []
  const visibleMoreItems = [
    ...mainItems.slice(2),
    ...visibleManagementItems,
  ]

  function toggleRole() {
    setRole(role === 'owner' ? 'moderator' : 'owner')
  }

  // Sync active navigation with URL
  useEffect(() => {
    function handleHashChange() {
      setActiveItem(getActiveItem())
      setMoreOpen(false)
    }

    window.addEventListener('hashchange', handleHashChange)

    return () => {
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [])

  function handleNavigation(label) {
    setActiveItem(label)
    setMoreOpen(false)
  }

  function renderLink(item) {
    return (
      <a
        key={item.label}
        href={item.href}
        className={`nav-item ${
          activeItem === item.label ? 'active' : ''
        }`}
        onClick={() => handleNavigation(item.label)}
      >
        <NavIcon name={item.icon} />
        <span>{t(language, item.label)}</span>
      </a>
    )
  }

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="brand-row">
        <a
          className="logo"
          href="#dashboard"
          aria-label="nPulse Commerce home"
        >
          nPulse
          <span>COMMERCE</span>
        </a>

        {/* Mobile Header Actions */}
        <div className="mobile-brand-actions">
          <button
            className="header-notification"
            type="button"
            aria-label="Notifications"
          >
            🔔
          </button>

          <button
            className="header-profile"
            type="button"
            onClick={toggleRole}
            aria-label={`Switch role (current: ${role})`}
            title="Tap to cycle Owner / Moderator / Platform Admin"
          >
            <span className="profile-avatar">{roleCode}</span>
            <span className="profile-arrow">⇄</span>
          </button>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <div className="mobile-navigation mobile-bottom-navigation">
        <a
          href="#dashboard"
          className={`mobile-nav-item ${
            activeItem === 'Dashboard' ? 'active' : ''
          }`}
          onClick={() => handleNavigation('Dashboard')}
        >
          <NavIcon name="dashboard" />
          <span>Dashboard</span>
        </a>

        <a
          href="#orders"
          className={`mobile-nav-item ${
            activeItem === 'Orders' ? 'active' : ''
          }`}
          onClick={() => handleNavigation('Orders')}
        >
          <NavIcon name="orders" />
          <span>Orders</span>
        </a>

        <button
          className={`mobile-nav-item ${moreOpen ? 'active' : ''}`}
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((previous) => !previous)}
        >
          <NavIcon name="more" />
          <span>More</span>
        </button>
      </div>

      {/* Mobile More Menu */}
      {moreOpen && (
        <nav
          className="mobile-more-menu"
          aria-label="More navigation"
        >
          {visibleMoreItems.map(renderLink)}
          {canViewPurchaseCost &&
            renderLink({
              label: 'Income',
              href: '#income',
              icon: 'income',
            })}
          {isAdmin && renderLink(adminItem)}
          {canViewPurchaseCost && renderLink(settingsItem)}
        </nav>
      )}

      {/* Desktop Navigation */}
      <div className="desktop-navigation">
        <div>
          <p className="menu-title">{t(language, 'mainMenu')}</p>

          <nav className="sidebar-nav" aria-label="Main menu">
            {mainItems.map(renderLink)}
          </nav>

          {visibleManagementItems.length > 0 && (
            <>
              <p className="menu-title">{t(language, 'management')}</p>

              <nav className="sidebar-nav" aria-label="Management menu">
                {visibleManagementItems.map(renderLink)}
                {renderLink({
                  label: 'Income',
                  href: '#income',
                  icon: 'income',
                })}
                {isAdmin && renderLink(adminItem)}
              </nav>
            </>
          )}
        </div>

        {canViewPurchaseCost && (
          <div className="sidebar-bottom-nav">
            {renderLink(settingsItem)}
          </div>
        )}
      </div>
    </aside>
  )
}

export default Sidebar
