import { useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import {
  getAiChatHistory,
  saveAiChatHistory,
  clearAiChatHistory,
  getAiMemories,
  addAiMemory,
  deleteAiMemory,
  generateAiResponse,
} from './aiEngine'
import './AIAssistant.css'

function AIAssistantInner({ businessId, role, canViewPurchaseCost }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('chat')
  const [input, setInput] = useState('')
  const [memoryInput, setMemoryInput] = useState('')

  const [messages, setMessages] = useState(() =>
    getAiChatHistory(businessId, role),
  )
  const [memories, setMemories] = useState(() => getAiMemories(businessId))

  const quickPrompts = [
    'আজ কী কী অর্ডার পাঠাতে হবে / লেট আছে?',
    'কোনটা বেশি বিক্রি হয়েছে?',
    ...(canViewPurchaseCost
      ? [
          'এই মাসে profit কম কেন?',
          'কোন Moderator কেমন কাজ করেছে?',
          'কী কী করলে business আরও grow করবে?',
        ]
      : ['কোন পণ্যের স্টক কম?']),
  ]

  function sendQuery(text) {
    const trimmed = text.trim()
    if (!trimmed) return

    const reply = generateAiResponse(trimmed, businessId, canViewPurchaseCost)

    const nextMessages = [
      ...messages,
      {
        id: crypto.randomUUID(),
        role: 'user',
        text: trimmed,
        createdAt: new Date().toISOString(),
      },
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: reply,
        createdAt: new Date().toISOString(),
      },
    ]

    setMessages(nextMessages)
    saveAiChatHistory(businessId, role, nextMessages)
    setMemories(getAiMemories(businessId))
    setInput('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendQuery(input)
  }

  function handlePinMessage(text) {
    const added = addAiMemory(businessId, text.slice(0, 220), 'Pinned Insight')
    if (added) {
      setMemories(getAiMemories(businessId))
    }
  }

  function handleAddMemory(event) {
    event.preventDefault()
    if (!memoryInput.trim()) return
    addAiMemory(businessId, memoryInput, 'Owner Goal / Note')
    setMemories(getAiMemories(businessId))
    setMemoryInput('')
  }

  function handleDeleteMemory(id) {
    deleteAiMemory(businessId, id)
    setMemories(getAiMemories(businessId))
  }

  function handleClearChat() {
    clearAiChatHistory(businessId, role)
    setMessages(getAiChatHistory(businessId, role))
  }

  return (
    <div className="ai-assistant-root">
      {open && (
        <section
          className="ai-panel"
          role="dialog"
          aria-label="nPulse AI Assistant"
        >
          <div className="ai-panel-head">
            <div>
              <strong>✨ nPulse AI Analyst</strong>
              <small>Live Data Intelligence & Persistent Memory</small>
            </div>
            <div className="ai-head-actions">
              <button
                type="button"
                className="ai-clear-btn"
                onClick={handleClearChat}
                title="Clear chat history"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Assistant"
              >
                ×
              </button>
            </div>
          </div>

          <div className="ai-tabs">
            <button
              type="button"
              className={tab === 'chat' ? 'active' : ''}
              onClick={() => setTab('chat')}
            >
              AI Chat
            </button>
            <button
              type="button"
              className={tab === 'memory' ? 'active' : ''}
              onClick={() => setTab('memory')}
            >
              Memory Vault ({memories.length})
            </button>
          </div>

          {tab === 'chat' ? (
            <>
              <div className="ai-quick-prompts">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendQuery(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div className="ai-messages">
                {messages.map((msg) => (
                  <div key={msg.id} className={`ai-msg ${msg.role}`}>
                    {msg.text.split('\n').map((line, idx) => (
                      <p key={idx}>{line}</p>
                    ))}
                    {msg.id !== 'welcome' && (
                      <button
                        type="button"
                        className="ai-pin-btn"
                        onClick={() => handlePinMessage(msg.text)}
                      >
                        📌 Save to Memory
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form className="ai-input-bar" onSubmit={handleSubmit}>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder='যেকোনো প্রশ্ন করুন বা "মনে রাখো: ..." লিখুন'
                />
                <button type="submit">Ask</button>
              </form>
            </>
          ) : (
            <div className="ai-memory-tab">
              <form className="ai-memory-form" onSubmit={handleAddMemory}>
                <input
                  type="text"
                  value={memoryInput}
                  onChange={(e) => setMemoryInput(e.target.value)}
                  placeholder="গুরুত্বপূর্ণ সিদ্ধান্ত বা টার্গেট লিখে রাখুন..."
                />
                <button type="submit">Save</button>
              </form>

              <div className="ai-memory-list">
                {memories.length === 0 ? (
                  <p className="ai-memory-empty">
                    এখনো কোনো মেমরি সেভ করা হয়নি। চ্যাট থেকে 📌 Save to Memory
                    চাপুন অথবা উপরে নতুন নোট যোগ করুন।
                  </p>
                ) : (
                  memories.map((m) => (
                    <div className="ai-memory-item" key={m.id}>
                      <div>
                        <small>{m.tag}</small>
                        <p>{m.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMemory(m.id)}
                        aria-label="Delete memory"
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        className="ai-fab"
        onClick={() => setOpen((prev) => !prev)}
      >
        ✨ AI Assistant
      </button>
    </div>
  )
}

export default function AIAssistant() {
  const { businessId, role, canViewPurchaseCost } = useBusiness()

  return (
    <AIAssistantInner
      key={`${businessId}-${role}`}
      businessId={businessId}
      role={role}
      canViewPurchaseCost={canViewPurchaseCost}
    />
  )
}
