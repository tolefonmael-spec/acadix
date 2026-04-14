'use client'
// src/app/chat/page.tsx
import { useEffect, useState, useRef } from 'react'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import { useAuthStore } from '@/store/auth.store'
import { channelApi } from '@/lib/api'
import toast from 'react-hot-toast'

const NAV = [
  { label: 'Tableau de bord', href: '/dashboard/admin', icon: <G /> },
  { label: 'Messages', href: '/chat', icon: <C /> },
]

export default function ChatPage() {
  const { user } = useAuthStore()
  const [channels, setChannels] = useState<any[]>([])
  const [activeChannel, setActiveChannel] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [newMsg, setNewMsg] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const messagesEnd = useRef<HTMLDivElement>(null)

  useEffect(() => {
    channelApi.list()
      .then(r => {
        const chs = r.data.data ?? MOCK_CHANNELS
        setChannels(chs)
        if (chs.length > 0) setActiveChannel(chs[0])
      })
      .catch(() => {
        setChannels(MOCK_CHANNELS)
        setActiveChannel(MOCK_CHANNELS[0])
      })
  }, [])

  useEffect(() => {
    if (!activeChannel) return
    setLoadingMsgs(true)
    channelApi.messages(activeChannel.id, { limit: 50 })
      .then(r => setMessages(r.data.data?.messages ?? MOCK_MESSAGES))
      .catch(() => setMessages(MOCK_MESSAGES))
      .finally(() => setLoadingMsgs(false))
  }, [activeChannel])

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!newMsg.trim() || !activeChannel) return
    setSending(true)
    const optimistic = {
      id: Date.now().toString(),
      content: newMsg.trim(),
      sent_at: new Date().toISOString(),
      sender: { id: user?.id, first_name: user?.first_name, last_name: user?.last_name },
      optimistic: true,
    }
    setMessages(m => [...m, optimistic])
    setNewMsg('')

    try {
      await channelApi.sendMessage({ channel_id: activeChannel.id, content: optimistic.content })
    } catch {
      // Keep optimistic message for demo
    } finally {
      setSending(false)
    }
  }

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  const dashboardHref = user?.role === 'TEACHER' ? '/dashboard/teacher' : user?.role === 'STUDENT' ? '/dashboard/student' : '/dashboard/admin'

  return (
    <AuthGuard>
      <div className="flex h-screen  overflow-hidden">
        {/* Main sidebar */}
        <div className="w-52 bg-secondary flex-shrink-0 flex flex-col">
          <div className="px-4 py-5 border-b border-white/10 flex items-center gap-2.5">
            <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center flex-shrink-0">
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                <path d="M2 16L10 4L18 16H2Z" fill="white" opacity="0.9"/>
                <rect x="7.5" y="11" width="5" height="6" rx="0.8" fill="white" opacity="0.7"/>
              </svg>
            </div>
            <div className="text-white font-bold text-base">Acadix</div>
          </div>
          <div className="p-3 flex-1">
            <a href={dashboardHref} className="flex items-center gap-2 px-3 py-2 rounded-lg text-white/60 hover:bg-white/8 hover:text-white text-sm transition-all mb-1">
              <G /> Tableau de bord
            </a>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/15 text-white text-sm font-medium">
              <C /> Messages
            </div>
          </div>
          <div className="p-3 border-t border-white/10">
            <div className="flex items-center gap-2 px-3 py-2">
              <div className="w-7 h-7 rounded-full bg-brand flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {user?.first_name?.[0]}{user?.last_name?.[0]}
              </div>
              <div className="text-white text-xs font-medium truncate">{user?.first_name} {user?.last_name}</div>
            </div>
          </div>
        </div>

        {/* Channel list */}
        <div className="w-64 bg-white border-r border-gray-100 flex flex-col flex-shrink-0">
          <div className="px-4 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900 text-sm mb-3">💬 Messagerie</h2>
            <input placeholder="Rechercher..." className="input-field text-xs py-1.5" />
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            <div className="px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">Canaux</div>
              {channels.map((ch: any) => (
                <button key={ch.id} onClick={() => setActiveChannel(ch)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all mb-0.5
                    ${activeChannel?.id === ch.id ? 'bg-secondary/10' : 'hover:bg-gray-50'}`}>
                  <div className="w-9 h-9 rounded-xl bg-secondary/10 flex items-center justify-center text-base flex-shrink-0">
                    {ch.type === 'SUBJECT' ? '📐' : ch.type === 'ANNOUNCEMENT' ? '📢' : '💬'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-gray-800 truncate">{ch.name}</div>
                    <div className="text-[10px] text-gray-400 truncate">{ch.messages?.[0]?.content ?? 'Aucun message'}</div>
                  </div>
                  {ch.unread_count > 0 && (
                    <div className="w-4 h-4 bg-brand rounded-full text-white text-[9px] font-bold flex items-center justify-center flex-shrink-0">
                      {ch.unread_count}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          {activeChannel && (
            <div className="h-14 bg-white border-b border-gray-100 flex items-center px-5 gap-3 flex-shrink-0">
              <div className="w-9 h-9 rounded-xl bg-secondary/10 flex items-center justify-center text-lg">📐</div>
              <div>
                <div className="text-sm font-semibold text-gray-900">{activeChannel.name}</div>
                <div className="text-xs text-gray-400">{activeChannel._count?.members ?? 32} membres</div>
              </div>
            </div>
          )}

          {/* Messages area */}
          <div className="flex-1 overflow-y-auto p-5 space-y-1">
            {loadingMsgs ? (
              <div className="flex items-center justify-center h-full">
                <div className="w-6 h-6 border-2 border-secondary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <>
                {messages.map((msg: any, i: number) => {
                  const isMe = msg.sender?.id === user?.id
                  const showAvatar = !isMe && (i === 0 || messages[i-1]?.sender?.id !== msg.sender?.id)
                  return (
                    <div key={msg.id} className={`flex items-end gap-2.5 ${isMe ? 'flex-row-reverse' : ''}`}>
                      {!isMe && (
                        <div className={`w-7 h-7 rounded-full bg-secondary/15 text-secondary text-xs font-bold flex items-center justify-center flex-shrink-0 mb-0.5 ${showAvatar ? 'visible' : 'invisible'}`}>
                          {msg.sender?.first_name?.[0]}{msg.sender?.last_name?.[0]}
                        </div>
                      )}
                      <div className={`max-w-[60%]`}>
                        {showAvatar && !isMe && (
                          <div className="text-[10px] text-gray-400 mb-1 px-1">
                            {msg.sender?.first_name} {msg.sender?.last_name}
                          </div>
                        )}
                        <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${isMe
                          ? 'bg-secondary text-white rounded-br-sm'
                          : 'bg-white border border-gray-100 text-gray-800 rounded-bl-sm shadow-sm'
                        }`}>
                          {msg.content}
                        </div>
                        <div className={`text-[10px] text-gray-400 mt-0.5 px-1 ${isMe ? 'text-right' : ''}`}>
                          {new Date(msg.sent_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEnd} />
              </>
            )}
          </div>

          {/* Input */}
          <div className="bg-white border-t border-gray-100 p-4 flex-shrink-0">
            <div className="flex items-end gap-3 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus-within:border-secondary transition-colors">
              <textarea value={newMsg} onChange={e => setNewMsg(e.target.value)} onKeyDown={handleKey}
                placeholder={`Message dans ${activeChannel?.name ?? 'le canal'}...`}
                rows={1} style={{ resize: 'none' }}
                className="flex-1 bg-transparent text-sm outline-none text-gray-800 placeholder-gray-400 font-sans" />
              <button onClick={sendMessage} disabled={!newMsg.trim() || sending}
                className="w-8 h-8 bg-secondary rounded-lg flex items-center justify-center flex-shrink-0 hover:bg-secondary-dark transition-colors disabled:opacity-40">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path d="M2 8l12-6-6 12V9L2 8z" fill="white"/>
                </svg>
              </button>
            </div>
            <div className="text-[10px] text-gray-400 mt-1.5 text-center">Entrée pour envoyer · Maj+Entrée pour saut de ligne</div>
          </div>
        </div>

        {/* Members */}
        <div className="w-48 bg-white border-l border-gray-100 p-3 flex-shrink-0 overflow-y-auto">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-3 px-2">Membres</div>
          {MOCK_MEMBERS.map((m, i) => (
            <div key={i} className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors">
              <div className="relative flex-shrink-0">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold"
                  style={{ background: COLORS[i % COLORS.length].bg, color: COLORS[i % COLORS.length].text }}>
                  {m.initials}
                </div>
                <div className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white ${m.online ? 'bg-green-400' : 'bg-gray-300'}`} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-gray-700 truncate">{m.name}</div>
                <div className="text-[10px] text-gray-400">{m.role}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AuthGuard>
  )
}

const MOCK_CHANNELS = [
  { id: 'c1', name: 'Mathématiques · Terminale A', type: 'SUBJECT', unread_count: 3, _count: { members: 32 } },
  { id: 'c2', name: 'Physique · Terminale A', type: 'SUBJECT', unread_count: 0, _count: { members: 32 } },
  { id: 'c3', name: 'Annonces générales', type: 'ANNOUNCEMENT', unread_count: 2, _count: { members: 248 } },
]
const MOCK_MESSAGES = [
  { id: '1', content: 'Bonjour à tous ! Rappel : examen de maths demain à 8h30.', sent_at: new Date(Date.now() - 3600000).toISOString(), sender: { id: 't1', first_name: 'Kouassi', last_name: 'Gbagbo' } },
  { id: '2', content: 'Merci Monsieur ! On peut utiliser la calculatrice ?', sent_at: new Date(Date.now() - 3500000).toISOString(), sender: { id: 's1', first_name: 'Amara', last_name: 'Koko' } },
  { id: '3', content: 'Oui, calculatrice scientifique autorisée.', sent_at: new Date(Date.now() - 3400000).toISOString(), sender: { id: 't1', first_name: 'Kouassi', last_name: 'Gbagbo' } },
]
const MOCK_MEMBERS = [
  { initials: 'GB', name: 'M. Gbagbo', role: 'Professeur', online: true },
  { initials: 'AK', name: 'Amara Koko', role: 'Étudiant', online: true },
  { initials: 'FD', name: 'Fatou Dossou', role: 'Étudiant', online: true },
  { initials: 'CM', name: 'Célestin Mido', role: 'Étudiant', online: false },
  { initials: 'KL', name: 'Koffi Lano', role: 'Étudiant', online: false },
]
const COLORS = [
  { bg: '#E8F2F7', text: '#1B4F6B' },
  { bg: '#F9EDE8', text: '#C85C38' },
  { bg: '#EDE7F6', text: '#5E35B1' },
  { bg: '#E8F5E9', text: '#2E7D32' },
  { bg: '#FFF8E7', text: '#E65100' },
]

function G() { return <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="2" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/></svg> }
function C() { return <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M2 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H5l-3 2V4z" stroke="currentColor" strokeWidth="1.5"/></svg> }
