import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { io } from 'socket.io-client'
import { API, api, token } from './api.js'
import { Group, List, Lines, move } from './fields.jsx'
import './styles.css'

const images = 'image/png,image/jpeg,image/webp'
const profile = [['name', 'Full name'], ['first', 'Big heading, first line'], ['last', 'Big heading, second line'], ['intro', 'Introduction', 'long'], ['email', 'Email'], ['phone', 'Phone'], ['place', 'Location'], ['contactTitle', 'Contact heading'], ['photo', 'Photo', 'file', images], ['resume', 'Resume (PDF)', 'file', 'application/pdf']]
const lists = {
  Projects: ['projects', 'project', [['name', 'Name'], ['what', 'Description', 'long'], ['when', 'Dates'], ['color', 'Colour', 'select', [['a1', 'Accent 1'], ['a2', 'Accent 2'], ['a3', 'Accent 3'], ['a4', 'Accent 4']]], ['points', 'Highlights', 'lines'], ['tech', 'Tech used', 'lines'], ['live', 'Live demo link'], ['code', 'Code link'], ['visible', 'Show on site', 'check']], { name: '', what: '', when: '', color: 'a1', points: [], tech: [], live: '', code: '', visible: true }],
  Certificates: ['certificates', 'certificate', [['title', 'Title'], ['by', 'Issued by'], ['file', 'Certificate file', 'file', images + ',application/pdf'], ['verify', 'Verification link']], { title: '', by: '', file: '', verify: '' }],
  Education: ['journey', 'entry', [['title', 'Title'], ['when', 'Dates'], ['note', 'Note', 'long']], { title: '', when: '', note: '' }],
  Links: ['links', 'link', [['label', 'Label'], ['url', 'Address (https://...)']], { label: '', url: '' }],
  Chat: ['chat', 'question', [['question', 'Question'], ['answer', 'Answer', 'long']], { question: '', answer: '' }],
}
const themes = {
  Original: ['#2b35d8', '#12133d', '#f6f7ff', '#ffc53d', '#5ee0b0', '#ff7a66', '#c9b8ff'],
  Forest: ['#14634a', '#10261f', '#f3f8f4', '#f2c14e', '#8fd694', '#f28c6f', '#a8d5e2'],
  Berry: ['#8b1e6b', '#2a0f27', '#fdf5fb', '#ffd166', '#7bdff2', '#ff6b8a', '#d7b9ff'],
  Ocean: ['#075985', '#082f49', '#f0f9ff', '#fde047', '#67e8f9', '#fda4af', '#bfdbfe'],
}
const colors = [['main', 'Top background'], ['ink', 'Text and dark areas'], ['paper', 'Page background'], ['a1', 'Accent 1'], ['a2', 'Accent 2'], ['a3', 'Accent 3'], ['a4', 'Accent 4']]
const tabs = ['Profile', ...Object.keys(lists), 'Skills', 'Colours', 'Sections', 'Messages']

function Login({ done }) {
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    try { token.set((await api('/api/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) })).token); done() }
    catch (err) { setError(err.message) }
  }
  return (
    <form className="login card" onSubmit={submit}>
      <h1>Portfolio admin</h1>
      <label className="field"><span>Email</span><input name="email" type="email" autoComplete="username" required /></label>
      <label className="field"><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="primary">Log in</button>
      <p role="alert">{error}</p>
    </form>
  )
}

function Messages() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const load = () => api('/api/messages').then(setItems).catch((e) => setError(e.message))
  useEffect(() => { load(); const s = io(API); s.on('message', load); return () => s.close() }, [])
  if (!items) return <p>{error || 'Loading...'}</p>
  if (!items.length) return <p>No messages yet. They appear here when someone uses your contact form.</p>
  return items.map((m) => (
    <article key={m.id} className="card">
      <strong>{m.name}</strong> <a href={`mailto:${m.email}`}>{m.email}</a> <small>{new Date(m.createdAt).toLocaleString()}</small>
      <p className="msg">{m.message}</p>
      <button className="danger" onClick={() => confirm('Delete this message?') && api(`/api/messages/${m.id}`, { method: 'DELETE' }).then(load)}>Delete</button>
    </article>
  ))
}

function Editor() {
  const [content, setContent] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState('')
  const [tab, setTab] = useState('Profile')
  useEffect(() => { api('/api/content').then(setContent).catch((e) => setStatus(e.message)) }, [])
  useEffect(() => {
    const warn = (e) => dirty && e.preventDefault()
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  if (!content) return <p className="pad">{status || 'Loading...'}</p>

  const set = (key, value) => { setContent((c) => ({ ...c, [key]: typeof value === 'function' ? value(c[key]) : value })); setDirty(true); setStatus('') }
  const save = async () => {
    setStatus('Saving...')
    try { setContent(await api('/api/content', { method: 'PUT', body: content })); setDirty(false); setStatus('Saved. Your site is updated.') }
    catch (e) { setStatus(e.message) }
  }
  const list = lists[tab]
  return (
    <>
      <header>
        <strong>Portfolio admin</strong>
        <span aria-live="polite">{status || (dirty && 'Unsaved changes')}</span>
        <button className="primary" disabled={!dirty} onClick={save}>Save</button>
        <button onClick={() => { if (!dirty || confirm('Log out without saving?')) { token.set(null); location.reload() } }}>Log out</button>
      </header>
      <nav>{tabs.map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
      <main key={tab}>
        <h2>{tab}</h2>
        {tab === 'Profile' && <Group fields={profile} value={content.profile} onChange={(v) => set('profile', v)} />}
        {list && <List name={list[1]} fields={list[2]} blank={list[3]} items={content[list[0]]} onChange={(v) => set(list[0], v)} />}
        {tab === 'Skills' && <Lines label="Skills" value={content.skills} onChange={(v) => set('skills', v)} />}
        {tab === 'Colours' && <>
          <div className="row">{Object.entries(themes).map(([n, v]) => <button key={n} onClick={() => set('theme', Object.fromEntries(colors.map(([k], i) => [k, v[i]])))}><i style={{ background: v[0] }} />{n}</button>)}</div>
          {colors.map(([k, n]) => <label key={k} className="row"><input type="color" value={content.theme[k]} onChange={(e) => set('theme', { ...content.theme, [k]: e.target.value })} />{n}</label>)}
        </>}
        {tab === 'Sections' && content.sections.map((s, i) => {
          const change = (patch) => set('sections', content.sections.map((x, j) => (j === i ? { ...x, ...patch } : x)))
          return (
            <div key={s.id} className="card row">
              <input aria-label={`${s.id} heading`} value={s.title} onChange={(e) => change({ title: e.target.value })} />
              <label className="row"><input type="checkbox" checked={s.visible} onChange={(e) => change({ visible: e.target.checked })} />Show</label>
              <button disabled={i === 0} onClick={() => set('sections', move(content.sections, i, -1))}>Move up</button>
              <button disabled={i === content.sections.length - 1} onClick={() => set('sections', move(content.sections, i, 1))}>Move down</button>
            </div>
          )
        })}
        {tab === 'Messages' && <Messages />}
      </main>
    </>
  )
}

function App() {
  const [logged, setLogged] = useState(!!token.get())
  useEffect(() => { const out = () => setLogged(false); window.addEventListener('logout', out); return () => window.removeEventListener('logout', out) }, [])
  return logged ? <Editor /> : <Login done={() => setLogged(true)} />
}
createRoot(document.getElementById('root')).render(<App />)
