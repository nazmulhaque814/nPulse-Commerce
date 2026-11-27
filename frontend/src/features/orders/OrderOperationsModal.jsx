import { useState } from 'react'
import './OrderOperationsModal.css'

const ISSUE_TYPES = [
  'Wrong Product',
  'Wrong Quantity',
  'Wrong Address',
  'Packing Delay',
  'Courier Issue',
  'Other',
]

export default function OrderOperationsModal({
  order,
  employees,
  currentActor,
  onClose,
  onSaveOperations,
}) {
  const [activeTab, setActiveTab] = useState('notes')

  const [noteText, setNoteText] = useState('')
  const [mentionStaff, setMentionStaff] = useState('')

  const [issueType, setIssueType] = useState('Wrong Product')
  const [responsibleStaff, setResponsibleStaff] = useState('')
  const [issueDetails, setIssueDetails] = useState('')

  const [resolverName, setResolverName] = useState(currentActor || 'Business Owner')

  const notes = order.notes || []
  const issues = order.issues || []

  function handleAddNote(event) {
    event.preventDefault()
    if (!noteText.trim()) return

    const newNote = {
      id: crypto.randomUUID(),
      author: currentActor,
      mentionedStaff: mentionStaff,
      message: noteText.trim(),
      createdAt: new Date().toISOString(),
    }

    onSaveOperations(order.id, {
      notes: [newNote, ...notes],
    })

    setNoteText('')
    setMentionStaff('')
  }

  function handleReportIssue(event) {
    event.preventDefault()
    if (!issueDetails.trim()) return

    const newIssue = {
      id: crypto.randomUUID(),
      type: issueType,
      responsibleStaff: responsibleStaff || 'Unassigned',
      details: issueDetails.trim(),
      reportedBy: currentActor,
      reportedAt: new Date().toISOString(),
      status: 'Open',
      resolvedBy: '',
      resolvedAt: '',
    }

    onSaveOperations(order.id, {
      issues: [newIssue, ...issues],
    })

    setIssueDetails('')
    setResponsibleStaff('')
  }

  function handleResolveIssue(issueId) {
    const updatedIssues = issues.map((issue) =>
      issue.id === issueId
        ? {
            ...issue,
            status: 'Resolved',
            resolvedBy: resolverName.trim() || currentActor,
            resolvedAt: new Date().toISOString(),
          }
        : issue,
    )

    onSaveOperations(order.id, { issues: updatedIssues })
  }

  return (
    <div
      className="ops-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        className="ops-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ops-modal-title"
      >
        <div className="ops-modal-header">
          <div>
            <p className="ops-eyebrow">ORDER OPERATIONS & TEAM</p>
            <h3 id="ops-modal-title">
              #{order.id} · {order.customer}
            </h3>
            <p>
              {order.product} ({order.items} items) · Priority:{' '}
              <strong>{order.priority || 'Normal'}</strong>
              {order.packedAt
                ? ` · Packed: ${new Date(order.packedAt).toLocaleString()}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            className="ops-close-btn"
            onClick={onClose}
            aria-label="Close operations modal"
          >
            ×
          </button>
        </div>

        <div className="ops-tabs">
          <button
            type="button"
            className={activeTab === 'notes' ? 'active' : ''}
            onClick={() => setActiveTab('notes')}
          >
            Team Notes & @Mentions ({notes.length})
          </button>
          <button
            type="button"
            className={activeTab === 'issues' ? 'active' : ''}
            onClick={() => setActiveTab('issues')}
          >
            Mistakes & Delay Reports ({issues.length})
          </button>
        </div>

        {activeTab === 'notes' && (
          <div className="ops-tab-body">
            <form className="ops-form" onSubmit={handleAddNote}>
              <div className="ops-form-row">
                <label>
                  Mention Staff (Optional)
                  <select
                    value={mentionStaff}
                    onChange={(e) => setMentionStaff(e.target.value)}
                  >
                    <option value="">No specific mention</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.name}>
                        @{emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                Instruction / Note *
                <textarea
                  rows="2"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Write delivery, packing, or customer instruction..."
                  required
                />
              </label>

              <button type="submit" className="ops-primary-btn">
                Send Instruction
              </button>
            </form>

            <div className="ops-history-list">
              {notes.length === 0 ? (
                <p className="ops-empty">No instructions or notes yet.</p>
              ) : (
                notes.map((note) => (
                  <div className="ops-history-item" key={note.id}>
                    <div className="ops-item-top">
                      <strong>{note.author}</strong>
                      {note.mentionedStaff && (
                        <span className="ops-mention-badge">
                          @{note.mentionedStaff}
                        </span>
                      )}
                      <small>
                        {new Date(note.createdAt).toLocaleString()}
                      </small>
                    </div>
                    <p>{note.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'issues' && (
          <div className="ops-tab-body">
            <form className="ops-form" onSubmit={handleReportIssue}>
              <div className="ops-form-grid">
                <label>
                  Issue / Mistake Type
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                  >
                    {ISSUE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Responsible Staff (Optional)
                  <select
                    value={responsibleStaff}
                    onChange={(e) => setResponsibleStaff(e.target.value)}
                  >
                    <option value="">Select staff</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.name}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                Mistake / Delay Reason *
                <textarea
                  rows="2"
                  value={issueDetails}
                  onChange={(e) => setIssueDetails(e.target.value)}
                  placeholder="Describe wrong product, quantity, address, or delay reason..."
                  required
                />
              </label>

              <button type="submit" className="ops-danger-btn">
                Report Mistake / Delay
              </button>
            </form>

            {issues.some((i) => i.status === 'Open') && (
              <div className="ops-resolver-bar">
                <label>
                  Resolved By:
                  <input
                    type="text"
                    value={resolverName}
                    onChange={(e) => setResolverName(e.target.value)}
                    placeholder="Name of person resolving"
                  />
                </label>
              </div>
            )}

            <div className="ops-history-list">
              {issues.length === 0 ? (
                <p className="ops-empty">No mistakes or delays reported.</p>
              ) : (
                issues.map((issue) => (
                  <div
                    className={`ops-history-item ${
                      issue.status === 'Resolved' ? 'is-resolved' : 'is-open'
                    }`}
                    key={issue.id}
                  >
                    <div className="ops-item-top">
                      <strong>{issue.type}</strong>
                      <span
                        className={`ops-issue-status ${
                          issue.status === 'Resolved' ? 'resolved' : 'open'
                        }`}
                      >
                        {issue.status}
                      </span>
                      <small>
                        {new Date(issue.reportedAt).toLocaleString()}
                      </small>
                    </div>
                    <p>{issue.details}</p>
                    <div className="ops-item-meta">
                      <span>
                        Staff: <strong>{issue.responsibleStaff}</strong> ·
                        Reported by: {issue.reportedBy}
                      </span>
                      {issue.status === 'Open' ? (
                        <button
                          type="button"
                          className="ops-resolve-btn"
                          onClick={() => handleResolveIssue(issue.id)}
                        >
                          Mark Resolved
                        </button>
                      ) : (
                        <span className="ops-resolved-by">
                          Resolved by {issue.resolvedBy}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
