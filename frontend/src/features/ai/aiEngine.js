import { getProducts } from '../products/productStorage'
import { getBatches } from '../inventory/batchStorage'
import { getExpenses } from '../finance/expenses/expenseStorage'
import { getEmployees } from '../employees/employeeStorage'
import { getCustomerDirectory } from '../customers/customerStorage'

const CHAT_KEY_PREFIX = 'npulse-ai-chat'
const MEMORY_KEY_PREFIX = 'npulse-ai-memory'

function readArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function getAiChatHistory(businessId, role) {
  const key = `${CHAT_KEY_PREFIX}-${businessId}-${role}`
  const stored = readArray(key)
  if (stored.length > 0) return stored

  return [
    {
      id: 'welcome',
      role: 'assistant',
      text: 'স্বাগতম! আমি আপনার nPulse AI Business Analyst। আপনার ব্যবসার লাভ-ক্ষতি, কোন পণ্য বেশি বিক্রি হচ্ছে, কোন Moderator কেমন কাজ করছে, কিংবা ব্যবসা বাড়াতে কী করবেন—যেকোনো প্রশ্ন করতে পারেন। গুরুত্বপূর্ণ তথ্য আমি Memory-তে সেভ করে রাখব।',
      createdAt: new Date().toISOString(),
    },
  ]
}

export function saveAiChatHistory(businessId, role, messages) {
  const key = `${CHAT_KEY_PREFIX}-${businessId}-${role}`
  localStorage.setItem(key, JSON.stringify(messages.slice(-60)))
}

export function clearAiChatHistory(businessId, role) {
  const key = `${CHAT_KEY_PREFIX}-${businessId}-${role}`
  localStorage.removeItem(key)
}

export function getAiMemories(businessId) {
  return readArray(`${MEMORY_KEY_PREFIX}-${businessId}`)
}

export function addAiMemory(businessId, text, tag = 'Business Note') {
  const clean = text?.trim()
  if (!clean) return null

  const memories = getAiMemories(businessId)
  const exists = memories.some(
    (m) => m.text.toLowerCase() === clean.toLowerCase(),
  )
  if (exists) return null

  const entry = {
    id: crypto.randomUUID(),
    text: clean,
    tag,
    createdAt: new Date().toISOString(),
  }

  localStorage.setItem(
    `${MEMORY_KEY_PREFIX}-${businessId}`,
    JSON.stringify([entry, ...memories]),
  )
  return entry
}

export function deleteAiMemory(businessId, memoryId) {
  const memories = getAiMemories(businessId)
  localStorage.setItem(
    `${MEMORY_KEY_PREFIX}-${businessId}`,
    JSON.stringify(memories.filter((m) => m.id !== memoryId)),
  )
}

function isThisMonth(dateStr) {
  if (!dateStr) return false
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  return (
    d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  )
}

function fmt(amount) {
  return `৳${Number(amount || 0).toLocaleString('en-BD', {
    maximumFractionDigits: 2,
  })}`
}

export function buildBusinessSnapshot(businessId) {
  const orders = readArray('npulse-orders')
  const extraIncome = readArray('npulse-income')
  const expenses = getExpenses()
  const products = getProducts(businessId)
  const batches = getBatches(businessId)
  const employees = getEmployees(businessId)
  const customers = getCustomerDirectory(businessId)
  const memories = getAiMemories(businessId)

  const completedOrders = orders.filter((o) => o.status === 'Completed')
  const cancelledOrders = orders.filter((o) => o.status === 'Cancelled')
  const activeOrders = orders.filter(
    (o) => o.status !== 'Completed' && o.status !== 'Cancelled',
  )

  const monthlyCompleted = completedOrders.filter((o) => isThisMonth(o.date))
  const monthlyExpenses = expenses.filter((e) =>
    isThisMonth(e.date || e.createdAt),
  )

  const calcFinance = (ordList, expList, incList) => {
    const sales = ordList.reduce((s, o) => s + Number(o.amount || 0), 0)
    const inc = incList.reduce((s, i) => s + Number(i.amount || 0), 0)
    const cogs = ordList.reduce((s, o) => {
      const c = Number(o.unitCostSnapshot ?? o.costPrice)
      return Number.isFinite(c) && c >= 0
        ? s + c * Number(o.items || o.quantity || 1)
        : s
    }, 0)
    const ops = expList.reduce((s, e) => s + Number(e.amount || 0), 0)
    return {
      sales,
      otherIncome: inc,
      cogs,
      opsExpenses: ops,
      netProfit: sales + inc - (cogs + ops),
    }
  }

  const allTimeFinance = calcFinance(completedOrders, expenses, extraIncome)
  const monthlyFinance = calcFinance(
    monthlyCompleted,
    monthlyExpenses,
    extraIncome.filter((i) => isThisMonth(i.date)),
  )

  // Expense breakdown by category
  const expenseByCategory = new Map()
  for (const exp of expenses) {
    const cat = exp.category || 'Other'
    expenseByCategory.set(
      cat,
      (expenseByCategory.get(cat) || 0) + Number(exp.amount || 0),
    )
  }
  const topExpenseCategories = [...expenseByCategory.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)

  // Product sales ranking
  const productMap = new Map()
  for (const order of completedOrders) {
    const name = order.product || 'Unknown'
    const cur = productMap.get(name) || {
      name,
      units: 0,
      revenue: 0,
      cogs: 0,
    }
    const qty = Number(order.items || 1)
    const unitCost = Number(order.unitCostSnapshot ?? order.costPrice)
    cur.units += qty
    cur.revenue += Number(order.amount || 0)
    if (Number.isFinite(unitCost) && unitCost >= 0) {
      cur.cogs += unitCost * qty
    }
    productMap.set(name, cur)
  }
  const topProducts = [...productMap.values()].sort(
    (a, b) => b.revenue - a.revenue,
  )

  // Stock status
  const stockList = products
    .filter((p) => p.status === 'Active')
    .map((p) => {
      const qty = batches
        .filter((b) => b.productId === p.id)
        .reduce((s, b) => s + Number(b.remainingQty || 0), 0)
      return { ...p, qty }
    })
  const lowStock = stockList.filter(
    (p) => p.qty <= Number(p.lowStockAlertQty ?? 20),
  )

  // Staff performance
  const staffMap = new Map()
  for (const emp of employees) {
    staffMap.set(emp.name, {
      name: emp.name,
      role: emp.role,
      orders: 0,
      completed: 0,
      mistakes: 0,
      lateCount: 0,
    })
  }
  for (const o of orders) {
    for (const staffName of [o.moderatorName, o.packingStaffName]) {
      if (!staffName) continue
      if (!staffMap.has(staffName)) {
        staffMap.set(staffName, {
          name: staffName,
          role: staffName === o.packingStaffName ? 'Packing Staff' : 'Moderator',
          orders: 0,
          completed: 0,
          mistakes: 0,
          lateCount: 0,
        })
      }
      const entry = staffMap.get(staffName)
      entry.orders += 1
      if (o.status === 'Completed') entry.completed += 1
      if (
        o.deadline &&
        o.status !== 'Completed' &&
        o.status !== 'Cancelled' &&
        new Date(o.deadline).getTime() < Date.now()
      ) {
        entry.lateCount += 1
      }
    }
    for (const issue of o.issues || []) {
      if (issue.responsibleStaff && staffMap.has(issue.responsibleStaff)) {
        staffMap.get(issue.responsibleStaff).mistakes += 1
      }
    }
  }
  const staffStats = [...staffMap.values()].map((s) => ({
    ...s,
    accuracy:
      s.orders > 0
        ? Math.max(0, Math.round(((s.orders - s.mistakes) / s.orders) * 100))
        : 100,
  }))

  // Late, Urgent & Open Issues
  const lateOrders = activeOrders.filter(
    (o) => o.deadline && new Date(o.deadline).getTime() < Date.now(),
  )
  const urgentOrders = activeOrders.filter((o) => o.priority === 'Urgent')
  const openIssues = orders.flatMap((o) =>
    (o.issues || [])
      .filter((i) => i.status === 'Open')
      .map((i) => ({ orderId: o.id, ...i })),
  )

  // Customer Dues
  const totalDue = customers.reduce((s, c) => s + Number(c.totalDue || 0), 0)
  const dueCustomers = customers
    .filter((c) => c.totalDue > 0)
    .sort((a, b) => b.totalDue - a.totalDue)

  return {
    orders,
    completedOrders,
    cancelledOrders,
    activeOrders,
    allTimeFinance,
    monthlyFinance,
    topExpenseCategories,
    topProducts,
    lowStock,
    staffStats,
    lateOrders,
    urgentOrders,
    openIssues,
    totalDue,
    dueCustomers,
    memories,
  }
}

export function generateAiResponse(query, businessId, canViewPurchaseCost) {
  const q = query.trim().toLowerCase()
  const snap = buildBusinessSnapshot(businessId)

  // 1. Save to memory command
  if (
    q.startsWith('remember:') ||
    q.startsWith('মনে রাখো:') ||
    q.startsWith('save:') ||
    q.includes('মনে রাখো') ||
    q.includes('remember this')
  ) {
    const cleaned = query
      .replace(/^(remember:|মনে রাখো:|save:|মনে রাখো)/i, '')
      .trim()
    if (cleaned) {
      addAiMemory(businessId, cleaned, 'User Instruction')
      return `✅ আমি এটি আমার **Memory Vault**-এ সংরক্ষণ করেছি:\n"${cleaned}"\nভবিষ্যতে বিশ্লেষণ ও পরামর্শ দেওয়ার সময় আমি এই তথ্য মনে রাখব।`
    }
  }

  // 2. View memory
  if (
    q.includes('memory') ||
    q.includes('মেমরি') ||
    q.includes('কী মনে') ||
    q.includes('ki mone')
  ) {
    if (snap.memories.length === 0) {
      return '🧠 আমার Memory Vault এখনো খালি। আপনি `"মনে রাখো: ..."` লিখে অথবা যেকোনো মেসেজের নিচে **📌 Save to Memory** ক্লিক করে গুরুত্বপূর্ণ তথ্য সেভ করতে পারেন।'
    }
    return [
      `🧠 **আমার সেভ করা Business Memory (${snap.memories.length}টি):**`,
      ...snap.memories.slice(0, 8).map((m) => `• ${m.text}`),
    ].join('\n')
  }

  // 3. Moderator guard for financial/cost/profit/staff insights
  if (
    !canViewPurchaseCost &&
    (q.includes('profit') ||
      q.includes('লাভ') ||
      q.includes('kom') ||
      q.includes('কম') ||
      q.includes('cost') ||
      q.includes('খরচ') ||
      q.includes('expense') ||
      q.includes('grow') ||
      q.includes('আয়') ||
      q.includes('income'))
  ) {
    return '🔒 দুঃখিত, Moderator মোডে Profit, Purchase Cost, Expenses বা Financial Analytics দেখা অনুমোদিত নয়। আপনি Orders, Urgent/Late ডেলিভারি ও Stock সম্পর্কে জিজ্ঞাসা করতে পারেন।'
  }

  // 4. Why is profit low / Profit analysis
  if (
    canViewPurchaseCost &&
    (q.includes('profit') ||
      q.includes('লাভ') ||
      q.includes('loss') ||
      q.includes('লস') ||
      q.includes('কম কেন') ||
      q.includes('kom kno') ||
      q.includes('খরচ') ||
      q.includes('expense'))
  ) {
    const f = snap.monthlyFinance
    const allF = snap.allTimeFinance
    const topExp = snap.topExpenseCategories[0]
    const cancelRate =
      snap.orders.length > 0
        ? Math.round((snap.cancelledOrders.length / snap.orders.length) * 100)
        : 0

    const reasons = []
    if (f.cogs > f.sales * 0.65 && f.sales > 0) {
      reasons.push(
        `• **পণ্যের ক্রয়মূল্য (COGS) বেশি:** এই মাসে বিক্রির ${Math.round((f.cogs / f.sales) * 100)}% খরচ হয়েছে ক্রয়মূল্যে।`,
      )
    }
    if (topExp) {
      reasons.push(
        `• **সবচেয়ে বড় অপারেটিং খরচ:** "${topExp.category}" খাতে ${fmt(topExp.amount)} খরচ হয়েছে।`,
      )
    }
    if (cancelRate >= 10) {
      reasons.push(
        `• **অর্ডার ক্যান্সেলেশন বেশি:** মোট অর্ডারের ${cancelRate}% (${snap.cancelledOrders.length}টি) Cancelled হয়েছে।`,
      )
    }
    if (snap.totalDue > 0) {
      reasons.push(
        `• **বকেয়া আটকে আছে:** কাস্টমারদের কাছে ${fmt(snap.totalDue)} বকেয়া (Due) আটকে আছে।`,
      )
    }
    if (reasons.length === 0) {
      reasons.push(
        '• এখনো Completed অর্ডার বা পর্যাপ্ত Expense ডেটা কম থাকায় বড় কোনো অস্বাভাবিকতা পাওয়া যায়নি।',
      )
    }

    return [
      `📊 **Profit & Cost বিশ্লেষণ:**`,
      `• **এই মাসের Net Profit:** ${fmt(f.netProfit)} (Sales: ${fmt(f.sales)}, COGS: ${fmt(f.cogs)}, Ops Expense: ${fmt(f.opsExpenses)})`,
      `• **সর্বমোট (All-Time) Net Profit:** ${fmt(allF.netProfit)}`,
      `\n🔍 **লাভ কম হওয়ার / প্রভাব ফেলার মূল কারণসমূহ:**`,
      ...reasons,
    ].join('\n')
  }

  // 5. Best selling products
  if (
    q.includes('sell') ||
    q.includes('বিক্রি') ||
    q.includes('বেশি') ||
    q.includes('best') ||
    q.includes('top') ||
    q.includes('konta') ||
    q.includes('কোনটা')
  ) {
    if (snap.topProducts.length === 0) {
      return '📦 এখনো কোনো Completed অর্ডার নেই। অর্ডার Completed হলেই আমি কোন পণ্য সবচেয়ে বেশি বিক্রি হয়েছে তা বিশ্লেষণ করে জানাব।'
    }
    return [
      `🏆 **সবচেয়ে বেশি বিক্রি হওয়া পণ্য (Top Selling):**`,
      ...snap.topProducts.slice(0, 5).map((p, i) => {
        const profitPart = canViewPurchaseCost
          ? ` · Profit: ${fmt(p.revenue - p.cogs)}`
          : ''
        return `${i + 1}. **${p.name}** — ${p.units} পিস · বিক্রি: ${fmt(p.revenue)}${profitPart}`
      }),
    ].join('\n')
  }

  // 6. Moderator & Employee performance
  if (
    q.includes('moderator') ||
    q.includes('staff') ||
    q.includes('employee') ||
    q.includes('packing') ||
    q.includes('কর্মী') ||
    q.includes('response') ||
    q.includes('রেসপন্স') ||
    q.includes('ভুল') ||
    q.includes('mistake')
  ) {
    if (!canViewPurchaseCost) {
      return '🔒 কর্মীদের বিস্তারিত পারফরম্যান্স ও ভুলের রিপোর্ট শুধু Business Owner দেখতে পারবেন।'
    }
    if (snap.staffStats.length === 0) {
      return '👤 এখনো কোনো Employee যোগ করা হয়নি বা অর্ডারে Moderator/Packing Staff অ্যাসাইন করা হয়নি।'
    }
    return [
      `👥 **Moderator ও Packing Staff পারফরম্যান্স রিপোর্ট:**`,
      ...snap.staffStats.map(
        (s) =>
          `• **${s.name}** (${s.role}): ${s.orders} অর্ডার (${s.completed} Completed) · Accuracy: ${s.accuracy}% · ভুল: ${s.mistakes} · Late: ${s.lateCount}`,
      ),
    ].join('\n')
  }

  // 7. Business growth recommendations
  if (
    canViewPurchaseCost &&
    (q.includes('grow') ||
      q.includes('উন্নতি') ||
      q.includes('গ্রো') ||
      q.includes('বাড়াতে') ||
      q.includes('পরামর্শ') ||
      q.includes('advice') ||
      q.includes('ki ki korle') ||
      q.includes('কী কী করলে'))
  ) {
    const tips = []
    if (snap.lowStock.length > 0) {
      tips.push(
        `1. **দ্রুত রি-স্টক করুন:** ${snap.lowStock.slice(0, 3).map((p) => p.name).join(', ')}-এর স্টক শেষের দিকে—ভালো বিক্রিত পণ্য স্টক আউট হলে সেল মিস হবে।`,
      )
    }
    if (snap.totalDue > 0) {
      tips.push(
        `2. **বকেয়া আদায় করুন:** কাস্টমারদের কাছে ${fmt(snap.totalDue)} বকেয়া আছে—ফলোআপ করলে ক্যাশ-ফ্লো দ্রুত বাড়বে।`,
      )
    }
    if (snap.lateOrders.length > 0 || snap.openIssues.length > 0) {
      tips.push(
        `3. **ডেলিভারি ও ভুল কমান:** বর্তমানে ${snap.lateOrders.length}টি Late অর্ডার ও ${snap.openIssues.length}টি Open Issue আছে—এগুলো দ্রুত সমাধান করলে কাস্টমার রিপিট অর্ডার বাড়বে।`,
      )
    }
    if (snap.topProducts[0]) {
      tips.push(
        `4. **Best-Seller-এ ফোকাস করুন:** "${snap.topProducts[0].name}" আপনার সেরা পণ্য—এটির কম্বো অফার বা অ্যাড ক্যাম্পেইন চালালে সেল বাড়বে।`,
      )
    }
    if (snap.memories.length > 0) {
      tips.push(
        `5. **আপনার সেভ করা লক্ষ্য মনে রাখুন:** "${snap.memories[0].text}"`,
      )
    }
    if (tips.length === 0) {
      tips.push(
        '• নিয়মিত অর্ডার, ব্যাচ কস্ট ও খরচ এন্ট্রি করুন—পর্যাপ্ত ডেটা জমলে আমি আরও নির্ভুল গ্রোথ প্ল্যান দিতে পারব।',
      )
    }
    return [`🚀 **ব্যবসা গ্রো করার জন্য ডেটা-ভিত্তিক পরামর্শ:**`, ...tips].join(
      '\n',
    )
  }

  // 8. Stock / Inventory
  if (
    q.includes('stock') ||
    q.includes('স্টক') ||
    q.includes('inventory') ||
    q.includes('ব্যাচ')
  ) {
    if (snap.lowStock.length === 0) {
      return '✅ সব Active পণ্যের স্টক বর্তমানে নিরাপদ পর্যায়ে আছে।'
    }
    return [
      `⚠️ **Low Stock / Out of Stock Alert (${snap.lowStock.length}টি):**`,
      ...snap.lowStock
        .slice(0, 6)
        .map((p) => `• ${p.name} (${p.sku}): ${p.qty} ${p.unit} বাকি`),
    ].join('\n')
  }

  // 9. Orders / Late / Urgent / Packing
  if (
    q.includes('order') ||
    q.includes('অর্ডার') ||
    q.includes('late') ||
    q.includes('urgent') ||
    q.includes('পাঠাতে') ||
    q.includes('প্যাকিং')
  ) {
    return [
      `📦 **Order Operations সারসংক্ষেপ:**`,
      `• Active অর্ডার: ${snap.activeOrders.length}টি (Urgent: ${snap.urgentOrders.length}টি, Late: ${snap.lateOrders.length}টি)`,
      `• Open Mistake/Delay: ${snap.openIssues.length}টি`,
      snap.lateOrders.length > 0
        ? `⚠️ দ্রুত পাঠান: ${snap.lateOrders.slice(0, 4).map((o) => `#${o.id}`).join(', ')}`
        : '✅ কোনো অর্ডার সময়সীমা পার করেনি।',
    ].join('\n')
  }

  // 10. Smart Holistic Overview Fallback
  const lines = [
    `🤖 **nPulse Business Snapshot:**`,
    `• মোট অর্ডার: ${snap.orders.length}টি (Active: ${snap.activeOrders.length}, Completed: ${snap.completedOrders.length}, Late: ${snap.lateOrders.length})`,
    `• Low/Out of Stock পণ্য: ${snap.lowStock.length}টি`,
  ]
  if (canViewPurchaseCost) {
    lines.push(
      `• এই মাসের Net Profit: ${fmt(snap.monthlyFinance.netProfit)} | মোট বকেয়া: ${fmt(snap.totalDue)}`,
    )
  }
  if (snap.memories.length > 0) {
    lines.push(`• 🧠 সেভ করা মেমরি: ${snap.memories.length}টি`)
  }
  lines.push(
    `\nআপনি নির্দিষ্ট করে জিজ্ঞাসা করতে পারেন: *"এই মাসে লাভ কম কেন?"*, *"কোনটা বেশি বিক্রি হয়েছে?"*, *"কোন Moderator কেমন কাজ করেছে?"*, বা *"ব্যবসা গ্রো করতে কী করব?"*`,
  )
  return lines.join('\n')
}
