
const INCOME_STORAGE_KEY = 'npulse-other-income'

function readIncomeData() {
  try {
    const data = JSON.parse(
      localStorage.getItem(INCOME_STORAGE_KEY) || '[]',
    )

    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function saveIncomeData(data) {
  localStorage.setItem(
    INCOME_STORAGE_KEY,
    JSON.stringify(data),
  )

  window.dispatchEvent(new Event('npulse-income-updated'))
}

export function getOtherIncome() {
  return readIncomeData()
}

export function addIncome(income) {
  const currentIncome = readIncomeData()

  const newIncome = {
    id: crypto.randomUUID(),
    title: income.title.trim(),
    category: income.category,
    amount: Number(income.amount),
    date: income.date,
    paymentMethod: income.paymentMethod,
    description: income.description || '',
    createdAt: new Date().toISOString(),
  }

  saveIncomeData([...currentIncome, newIncome])

  return newIncome
}

export function updateIncome(id, updatedData) {
  const currentIncome = readIncomeData()

  const updatedIncome = currentIncome.map((item) =>
    item.id === id
      ? {
          ...item,
          ...updatedData,
          title: updatedData.title.trim(),
          amount: Number(updatedData.amount),
        }
      : item,
  )

  saveIncomeData(updatedIncome)
}

export function deleteIncome(id) {
  const currentIncome = readIncomeData()

  saveIncomeData(
    currentIncome.filter((item) => item.id !== id),
  )
}
