import { useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import {
  getSettings,
  saveSettings,
  exportBusinessBackup,
  importBusinessBackup,
} from './settingsStorage'
import './SettingsPage.css'

export default function SettingsPage() {
  const { businessId } = useBusiness()
  const [form, setForm] = useState(() => getSettings(businessId))
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setStatusMessage('')
    setErrorMessage('')
  }

  function handleSaveProfile(event) {
    event.preventDefault()
    setErrorMessage('')
    try {
      const saved = saveSettings(businessId, form)
      setForm(saved)
      setStatusMessage('Business settings saved successfully.')
    } catch (err) {
      setErrorMessage(err.message || 'Could not save settings.')
    }
  }

  function handleSelectPlan(plan) {
    const saved = saveSettings(businessId, { ...form, plan })
    setForm(saved)
    setStatusMessage(
      plan === 'premium'
        ? 'Switched to Premium Plan (Preview).'
        : 'Switched to Free Plan.',
    )
  }

  function handleDownloadBackup() {
    setErrorMessage('')
    try {
      const backup = exportBusinessBackup(businessId)
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `npulse-backup-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      URL.revokeObjectURL(url)
      setStatusMessage('Backup JSON downloaded.')
    } catch (err) {
      setErrorMessage(err.message || 'Could not export backup.')
    }
  }

  async function handleRestoreBackup(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setErrorMessage('')
    setStatusMessage('')

    if (
      !window.confirm(
        'Restore data from this backup file? Current browser data for this business will be replaced.',
      )
    ) {
      return
    }

    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      importBusinessBackup(businessId, parsed)
      setForm(getSettings(businessId))
      setStatusMessage('Backup restored successfully.')
    } catch (err) {
      setErrorMessage(err.message || 'Invalid backup file.')
    }
  }

  return (
    <section className="settings-page">
      <div className="settings-heading">
        <div>
          <p className="settings-eyebrow">WORKSPACE CONFIGURATION</p>
          <h2>Settings & Subscription</h2>
          <p>
            Manage your business profile, language, plan, and data backups.
          </p>
        </div>
      </div>

      {statusMessage && (
        <p className="settings-banner success" role="status">
          {statusMessage}
        </p>
      )}

      {errorMessage && (
        <p className="settings-banner error" role="alert">
          {errorMessage}
        </p>
      )}

      <div className="settings-grid">
        <form className="settings-card" onSubmit={handleSaveProfile}>
          <h3>Business Profile & Preferences</h3>

          <div className="settings-form-grid">
            <label>
              Business Name
              <input
                name="businessName"
                value={form.businessName}
                onChange={handleChange}
                placeholder="e.g. Dhaka Fashion House"
              />
            </label>

            <label>
              Owner Name
              <input
                name="ownerName"
                value={form.ownerName}
                onChange={handleChange}
                placeholder="Your name"
              />
            </label>

            <label>
              Phone Number
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="01712345678"
              />
            </label>

            <label>
              Business Email
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="owner@business.com"
              />
            </label>

            <label className="settings-full-width">
              Business Address
              <input
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Shop / Office address"
              />
            </label>

            <label>
              Language
              <select
                name="language"
                value={form.language}
                onChange={handleChange}
              >
                <option value="en">English</option>
                <option value="bn">বাংলা (Bangla)</option>
              </select>
            </label>

            <label>
              Currency
              <select
                name="currency"
                value={form.currency}
                onChange={handleChange}
              >
                <option value="BDT">BDT (৳)</option>
              </select>
            </label>
          </div>

          <div className="settings-actions">
            <button type="submit" className="settings-primary-btn">
              Save Settings
            </button>
          </div>
        </form>

        <div className="settings-card">
          <h3>Subscription Plan</h3>
          <p className="settings-subtext">
            Current Plan:{' '}
            <strong>
              {form.plan === 'premium' ? 'Premium Plan' : 'Free Plan'}
            </strong>
          </p>

          <div className="settings-plans-grid">
            <div
              className={`settings-plan-card ${
                form.plan === 'free' ? 'is-active' : ''
              }`}
            >
              <div className="plan-header">
                <h4>Free Plan</h4>
                <strong>৳0 / mo</strong>
              </div>
              <ul>
                <li>1 Owner + 1 Moderator</li>
                <li>Up to 30 Products & Batches</li>
                <li>Basic Orders & Local Backup</li>
              </ul>
              <button
                type="button"
                className="settings-secondary-btn"
                onClick={() => handleSelectPlan('free')}
                disabled={form.plan === 'free'}
              >
                {form.plan === 'free' ? 'Current Plan' : 'Switch to Free'}
              </button>
            </div>

            <div
              className={`settings-plan-card premium ${
                form.plan === 'premium' ? 'is-active' : ''
              }`}
            >
              <div className="plan-header">
                <h4>Premium Plan</h4>
                <strong>৳499 / mo</strong>
              </div>
              <ul>
                <li>Unlimited Moderators, Packing Staff & Permissions</li>
                <li>Unlimited Products, Orders & Cloud Photos</li>
                <li>Profit/Loss (COGS), Performance & AI Assistant</li>
                <li>Cloud Sync, Alerts & Mobile App Access</li>
              </ul>
              <button
                type="button"
                className="settings-primary-btn"
                onClick={() => handleSelectPlan('premium')}
                disabled={form.plan === 'premium'}
              >
                {form.plan === 'premium'
                  ? 'Current Plan'
                  : 'Upgrade to Premium'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="settings-card settings-backup-card">
        <div>
          <h3>Backup & Restore</h3>
          <p className="settings-subtext">
            Export all products, batches, orders, customers, employees, and
            finance records to JSON, or restore from a saved backup.
          </p>
        </div>

        <div className="settings-backup-actions">
          <button
            type="button"
            className="settings-primary-btn"
            onClick={handleDownloadBackup}
          >
            Download Backup (.json)
          </button>

          <label className="settings-secondary-btn settings-upload-btn">
            Restore from Backup
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreBackup}
              hidden
            />
          </label>
        </div>
      </div>
    </section>
  )
}
