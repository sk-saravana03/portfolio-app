import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import fallback from './default.json'

const API = import.meta.env.VITE_API || 'http://localhost:4000'
const fileUrl = (u) => (u?.startsWith('/files/') ? API + u : u)
// Cloudinary needs this flag to download a file instead of opening it.
const downloadUrl = (u) => (u.startsWith('/files/') ? `${API}${u}?download` : u.replace('/image/upload/', '/image/upload/fl_attachment/'))

const saved = () => { try { return JSON.parse(localStorage.getItem('content')) || fallback } catch { return fallback } }
const remember = (c) => { try { localStorage.setItem('content', JSON.stringify(c)) } catch { /* storage may be blocked */ } }

function useContent() {
  const [content, setContent] = useState(saved)
  useEffect(() => {
    const apply = (c) => { setContent(c); remember(c) }
    const load = () => fetch(`${API}/api/content`).then((r) => (r.ok ? r.json() : Promise.reject())).then(apply).catch(() => {})
    const socket = io(API)
    socket.on('connect', load).on('content', apply)
    load()
    return () => socket.close()
  }, [])
  useEffect(() => {
    Object.entries(content.theme).forEach(([k, v]) => document.documentElement.style.setProperty(`--${k}`, v))
    document.title = `${content.profile.name}, MERN stack developer`
  }, [content])
  return content
}

const Resume = ({ url }) => url ? <a className="btn" href={downloadUrl(url)} download>Download resume</a> : null

function Chat({ profile, chat }) {
  const [log, setLog] = useState([{ from: 'me', text: `Hi, I am ${profile.name}. Ask me something.` }])
  const [asked, setAsked] = useState([])
  const [typing, setTyping] = useState(false)
  const timer = useRef()
  const box = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { box.current.scrollTop = box.current.scrollHeight }, [log, typing])

  const ask = ([q, a]) => {
    setAsked((x) => [...x, q]); setLog((x) => [...x, { from: 'you', text: q }]); setTyping(true)
    timer.current = setTimeout(() => { setTyping(false); setLog((x) => [...x, { from: 'me', text: a }]) }, 900)
  }

  return (
    <div className="chat">
      <div className="log" ref={box} aria-live="polite">
        {log.map((m, i) => <p key={i} className={`bubble ${m.from}`}>{m.text}</p>)}
        {typing && <p className="bubble me dots" aria-label="Typing"><i /><i /><i /></p>}
      </div>
      <div className="asks">
        {chat.filter(([q]) => !asked.includes(q)).map((c) => (
          <button key={c[0]} disabled={typing} onClick={() => ask(c)}>{c[0]}</button>
        ))}
        {chat.every(([q]) => asked.includes(q)) && <a href="#contact">Send me a message</a>}
      </div>
    </div>
  )
}

function Certificates({ title, items }) {
  const [open, setOpen] = useState(null)
  const dialog = useRef()
  useEffect(() => { if (open) dialog.current.showModal() }, [open])
  return (
    <section id="certificates" className="wrap">
      <h2>{title}</h2>
      <ul className="certs">
        {items.map((c, i) => {
          const inner = <><strong>{c.title}</strong><span>{c.by}</span></>
          return (
            <li key={i}>
              {c.file ? <button onClick={() => setOpen(c)}>{inner}<em>View</em></button>
                : c.verify ? <a href={c.verify} target="_blank" rel="noreferrer">{inner}<em>Verify</em></a>
                : <div>{inner}</div>}
            </li>
          )
        })}
      </ul>
      <dialog ref={dialog} onClose={() => setOpen(null)} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        {open && (
          <div className="sheet">
            <header><h3>{open.title}</h3><button className="btn" onClick={() => dialog.current.close()}>Close</button></header>
            {open.file.endsWith('.pdf') ? <iframe src={fileUrl(open.file)} title={open.title} /> : <img src={fileUrl(open.file)} alt={`${open.title} certificate`} />}
            <p>
              <a href={fileUrl(open.file)} target="_blank" rel="noreferrer">Open in a new tab</a>
              {open.verify && <a href={open.verify} target="_blank" rel="noreferrer">Verify certificate</a>}
            </p>
          </div>
        )}
      </dialog>
    </section>
  )
}

function Contact({ profile: me, links }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async (e) => {
    e.preventDefault()
    const form = e.target
    setBusy(true); setStatus('Sending...')
    try {
      const r = await fetch(`${API}/api/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error)
      form.reset(); setStatus('Message sent.')
    } catch (err) { setStatus(`${err.message && err.name === 'Error' ? err.message : 'Could not send.'} You can also email ${me.email}.`) }
    setBusy(false)
  }
  return (
    <section id="contact" className="contact">
      <div className="wrap two">
        <div>
          <h2>{me.contactTitle}</h2>
          <p><a href={`mailto:${me.email}`}>{me.email}</a><br /><a href={`tel:${me.phone.replaceAll(' ', '')}`}>{me.phone}</a><br />{me.place}</p>
          <p className="links">{links.filter((l) => l.url).map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}</p>
        </div>
        <form onSubmit={send}>
          <label>Your name<input name="name" maxLength="80" required /></label>
          <label>Your email<input name="email" type="email" maxLength="120" required /></label>
          <label>Message<textarea name="message" rows="4" maxLength="2000" required /></label>
          <button className="btn" disabled={busy}>Send message</button>
          <p role="status">{status}</p>
        </form>
      </div>
    </section>
  )
}

export default function App() {
  const c = useContent()
  const me = c.profile
  const shown = c.sections.filter((s) => s.visible)
  const projects = c.projects.filter((p) => p.visible)
  const skills = c.skills.filter(Boolean)
  const half = Math.ceil(skills.length / 2)

  const render = {
    projects: (title) => (
      <section id="projects" key="projects">
        <h2 className="wrap">{title}</h2>
        {projects.map((p, i) => (
          <article key={i} className={`band ${p.color}`}>
            <div className="wrap two">
              <div>
                <h3>{p.name}</h3>
                <p className="what">{p.what}</p>
                <p className="when">{p.when}</p>
                <p className="row">
                  {p.live && <a className="btn" href={p.live} target="_blank" rel="noreferrer">Live demo</a>}
                  {p.code && <a className="btn" href={p.code} target="_blank" rel="noreferrer">Code</a>}
                </p>
              </div>
              <div>
                <ul>{p.points.filter(Boolean).map((x, j) => <li key={j}>{x}</li>)}</ul>
                <p className="tech">{p.tech.filter(Boolean).map((t, j) => <span key={j}>{t}</span>)}</p>
              </div>
            </div>
          </article>
        ))}
      </section>
    ),
    skills: (title) => (
      <section id="skills" key="skills" className="skills">
        <h2 className="wrap">{title}</h2>
        {[skills.slice(0, half), skills.slice(half)].map((row, i) => (
          <div className="marquee" key={i}>
            <div className={i ? 'track back' : 'track'}>
              {[0, 1].map((n) => <ul key={n} aria-hidden={n === 1}>{row.map((s, j) => <li key={j}>{s}</li>)}</ul>)}
            </div>
          </div>
        ))}
      </section>
    ),
    journey: (title) => (
      <section id="journey" key="journey" className="wrap">
        <h2>{title}</h2>
        <ol className="journey">
          {c.journey.map((j, i) => <li key={i}><span>{j.when}</span><div><h3>{j.title}</h3><p>{j.note}</p></div></li>)}
        </ol>
      </section>
    ),
    certificates: (title) => <Certificates key="certificates" title={title} items={c.certificates} />,
    contact: () => <Contact key="contact" profile={me} links={c.links} />,
  }

  const chat = c.chat.filter((q) => q.question).map((q) => [q.question, q.answer])
  return (
    <>
      <header className="hero">
        <nav className="wrap">{shown.map((s) => <a key={s.id} href={`#${s.id}`}>{s.title}</a>)}</nav>
        <div className="wrap two">
          <div>
            {me.photo && <img className="photo" src={fileUrl(me.photo)} alt={me.name} />}
            <h1><span>{me.first}</span><span>{me.last}</span></h1>
            <p className="lead">{me.intro}</p>
            <p className="row"><Resume url={me.resume} />{shown.some((s) => s.id === 'projects') && <a className="btn ghost" href="#projects">See projects</a>}</p>
          </div>
          <Chat key={me.name} profile={me} chat={chat} />
        </div>
      </header>
      <main>{shown.map((s) => render[s.id](s.title))}</main>
    </>
  )
}
