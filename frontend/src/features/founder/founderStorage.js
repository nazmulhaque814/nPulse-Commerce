const FOUNDER_SESSION_KEY = 'npulse-founder-session'
const PLATFORM_BIZ_KEY = 'npulse-platform-businesses-v2'
const PLATFORM_USERS_KEY = 'npulse-platform-users'
const PLATFORM_PLANS_KEY = 'npulse-platform-plans'
const PLATFORM_PAYMENTS_KEY = 'npulse-platform-payments'
const PLATFORM_TICKETS_KEY = 'npulse-platform-tickets'
const PLATFORM_NOTIFS_KEY = 'npulse-platform-announcements'
const PLATFORM_TEAM_KEY = 'npulse-platform-team'
const PLATFORM_SETTINGS_KEY = 'npulse-platform-global-settings'
const AUDIT_LOGS_KEY = 'npulse-platform-audit-logs'

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, data) {
  localStorage.setItem(key, JSON.stringify(data))
}

export function getFounderSession() {
  return readJson(FOUNDER_SESSION_KEY, null)
}

export function setFounderSession(session) {
  if (session) {
    writeJson(FOUNDER_SESSION_KEY, session)
  } else {
    localStorage.removeItem(FOUNDER_SESSION_KEY)
  }
}

export function getAuditLogs() {
  return readJson(AUDIT_LOGS_KEY, [
    {
      id: 'log-1',
      actor: 'Platform Owner',
      action: 'System Initialized',
      target: 'nPulse Commerce Platform',
      reason: 'Founder Control Center active',
      createdAt: new Date().toISOString(),
    },
  ])
}

export function appendAuditLog({ actor, action, target, reason = '' }) {
  const logs = getAuditLogs()
  const entry = {
    id: crypto.randomUUID(),
    actor: actor || 'Platform Owner',
    action,
    target,
    reason,
    createdAt: new Date().toISOString(),
  }
  writeJson(AUDIT_LOGS_KEY, [entry, ...logs].slice(0, 100))
  return entry
}

const DEFAULT_BUSINESSES = [
  {
    id: 'BUS-00125',
    name: 'Demo Store',
    ownerName: 'Rahim Ahmed',
    ownerEmail: 'rahim@demostore.com',
    ownerPhone: '01712345678',
    plan: 'Premium',
    status: 'Active',
    verified: true,
    registeredAt: '2026-11-12',
    expiryDate: '2027-11-12',
    usersCount: 4,
    ordersCount: 142,
  },
  {
    id: 'BUS-00126',
    name: 'Dhaka Threads BD',
    ownerName: 'Nafis Mahmud',
    ownerEmail: 'nafis@dhakathreads.com',
    ownerPhone: '01812345678',
    plan: 'Premium',
    status: 'Active',
    verified: true,
    registeredAt: '2026-11-15',
    expiryDate: '2026-12-15',
    usersCount: 5,
    ordersCount: 230,
  },
  {
    id: 'BUS-00127',
    name: 'Chittagong Mart',
    ownerName: 'Sadia Afrin',
    ownerEmail: 'sadia@ctgmart.com',
    ownerPhone: '01912345678',
    plan: 'Free',
    status: 'Active',
    verified: false,
    registeredAt: '2026-11-20',
    expiryDate: '—',
    usersCount: 1,
    ordersCount: 18,
  },
]

export function getPlatformBusinesses() {
  return readJson(PLATFORM_BIZ_KEY, DEFAULT_BUSINESSES)
}

export function savePlatformBusinesses(list) {
  writeJson(PLATFORM_BIZ_KEY, list)
}

const DEFAULT_USERS = [
  {
    id: 'USR-01',
    name: 'Rahim Ahmed',
    email: 'rahim@demostore.com',
    role: 'Business Owner',
    business: 'Demo Store (BUS-00125)',
    status: 'Active',
    lastLogin: '2026-11-26 10:15 AM',
  },
  {
    id: 'USR-02',
    name: 'Tariqul Islam',
    email: 'tariq@demostore.com',
    role: 'Business Employee',
    business: 'Demo Store (BUS-00125)',
    status: 'Active',
    lastLogin: '2026-11-26 09:40 AM',
  },
  {
    id: 'USR-03',
    name: 'Nafis Mahmud',
    email: 'nafis@dhakathreads.com',
    role: 'Business Owner',
    business: 'Dhaka Threads BD (BUS-00126)',
    status: 'Active',
    lastLogin: '2026-11-25 08:20 PM',
  },
]

export function getPlatformUsers() {
  return readJson(PLATFORM_USERS_KEY, DEFAULT_USERS)
}

export function savePlatformUsers(list) {
  writeJson(PLATFORM_USERS_KEY, list)
}

const DEFAULT_PLANS = [
  {
    id: 'plan-free',
    name: 'Free Plan',
    monthlyPrice: 0,
    yearlyPrice: 0,
    productLimit: 30,
    orderLimit: 100,
    employeeLimit: 1,
    trialDays: 0,
    features: [
      'Basic Dashboard',
      'Limited Products (30)',
      'Limited Orders (100/mo)',
      'Basic Reports',
    ],
    archived: false,
  },
  {
    id: 'plan-premium',
    name: 'Premium Plan',
    monthlyPrice: 499,
    yearlyPrice: 4990,
    productLimit: 99999,
    orderLimit: 99999,
    employeeLimit: 50,
    trialDays: 14,
    features: [
      'Unlimited Products & Orders',
      'Advanced Profit/Loss & Reports',
      'Additional Employees & Packing Staff',
      'nPulse AI Business Analyst',
      'Priority Support',
    ],
    archived: false,
  },
]

export function getPlatformPlans() {
  return readJson(PLATFORM_PLANS_KEY, DEFAULT_PLANS)
}

export function savePlatformPlans(list) {
  writeJson(PLATFORM_PLANS_KEY, list)
}

const DEFAULT_PAYMENTS = [
  {
    id: 'INV-2026-001',
    business: 'Demo Store',
    plan: 'Premium Yearly',
    amount: 4990,
    method: 'bKash',
    status: 'Successful',
    date: '2026-11-12',
  },
  {
    id: 'INV-2026-002',
    business: 'Dhaka Threads BD',
    plan: 'Premium Monthly',
    amount: 499,
    method: 'Nagad',
    status: 'Successful',
    date: '2026-11-15',
  },
  {
    id: 'INV-2026-003',
    business: 'Sylhet Crafts',
    plan: 'Premium Monthly',
    amount: 499,
    method: 'SSLCommerz',
    status: 'Pending',
    date: '2026-11-25',
  },
]

export function getPlatformPayments() {
  return readJson(PLATFORM_PAYMENTS_KEY, DEFAULT_PAYMENTS)
}

export function savePlatformPayments(list) {
  writeJson(PLATFORM_PAYMENTS_KEY, list)
}

const DEFAULT_TICKETS = [
  {
    id: 'TKT-101',
    business: 'Demo Store',
    category: 'Technical Issue',
    priority: 'High',
    subject: 'Inventory batch deduction question',
    assignedTo: 'Support Admin',
    status: 'Open',
    createdAt: '2026-11-25',
    replies: [
      {
        author: 'Rahim Ahmed',
        text: 'Need help verifying batch T-102 deduction.',
        at: '2026-11-25 04:10 PM',
      },
    ],
  },
]

export function getPlatformTickets() {
  return readJson(PLATFORM_TICKETS_KEY, DEFAULT_TICKETS)
}

export function savePlatformTickets(list) {
  writeJson(PLATFORM_TICKETS_KEY, list)
}

export function getPlatformAnnouncements() {
  return readJson(PLATFORM_NOTIFS_KEY, [
    {
      id: 'ANN-1',
      type: 'Maintenance Notice',
      title: 'Scheduled Maintenance',
      message: 'Friday 12:00 AM - 1:00 AM system upgrade.',
      target: 'All Businesses',
      createdAt: '2026-11-24',
    },
  ])
}

export function savePlatformAnnouncements(list) {
  writeJson(PLATFORM_NOTIFS_KEY, list)
}

export function getPlatformTeam() {
  return readJson(PLATFORM_TEAM_KEY, [
    {
      id: 'TEAM-1',
      name: 'Founder (You)',
      email: 'founder@npulsecommerce.com',
      role: 'Platform Owner',
      access: 'Full Access',
      status: 'Active',
    },
  ])
}

export function savePlatformTeam(list) {
  writeJson(PLATFORM_TEAM_KEY, list)
}

export function getPlatformGlobalSettings() {
  return readJson(PLATFORM_SETTINGS_KEY, {
    platformName: 'nPulse Commerce',
    defaultLanguage: 'en',
    defaultCurrency: 'BDT',
    maintenanceMode: false,
    allowRegistration: true,
    supportEmail: 'support@npulsecommerce.com',
  })
}

export function savePlatformGlobalSettings(settings) {
  writeJson(PLATFORM_SETTINGS_KEY, settings)
}
