// Rebuilds the content from known fields only, so nothing unexpected is stored.
const text = (v, max = 600) => (typeof v === 'string' ? v.slice(0, max) : '')
const url = (v) => (typeof v === 'string' && /^(https?:\/\/|\/files\/)[^\s"'<>]*$/i.test(v) ? v : '')
const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d)
const list = (v, fn) => (Array.isArray(v) ? v.slice(0, 60).map(fn) : [])
const obj = (v) => (v && typeof v === 'object' ? v : {})
const SECTIONS = ['projects', 'skills', 'journey', 'certificates', 'contact']

export function clean(input) {
  const c = obj(input), p = obj(c.profile), t = obj(c.theme)
  const sections = list(c.sections, (s) => ({ id: s?.id, title: text(s?.title, 80), visible: !!s?.visible }))
    .filter((s, i, all) => SECTIONS.includes(s.id) && all.findIndex((x) => x.id === s.id) === i)
  return {
    profile: { name: text(p.name, 80), first: text(p.first, 40), last: text(p.last, 40), intro: text(p.intro), email: text(p.email, 120), phone: text(p.phone, 30), place: text(p.place, 80), photo: url(p.photo), resume: url(p.resume), contactTitle: text(p.contactTitle, 120) },
    links: list(c.links, (l) => ({ label: text(l?.label, 40), url: url(l?.url) })),
    chat: list(c.chat, (q) => ({ question: text(q?.question, 100), answer: text(q?.answer) })),
    projects: list(c.projects, (x) => ({ name: text(x?.name, 80), what: text(x?.what), when: text(x?.when, 60), color: ['a1', 'a2', 'a3', 'a4'].includes(x?.color) ? x.color : 'a1', points: list(x?.points, (s) => text(s, 200)), tech: list(x?.tech, (s) => text(s, 40)), live: url(x?.live), code: url(x?.code), visible: !!x?.visible })),
    skills: list(c.skills, (s) => text(s, 40)),
    journey: list(c.journey, (j) => ({ title: text(j?.title, 140), when: text(j?.when, 60), note: text(j?.note, 300) })),
    certificates: list(c.certificates, (x) => ({ title: text(x?.title, 120), by: text(x?.by, 80), file: url(x?.file), verify: url(x?.verify) })),
    sections,
    theme: { main: color(t.main, '#2b35d8'), ink: color(t.ink, '#12133d'), paper: color(t.paper, '#f6f7ff'), a1: color(t.a1, '#ffc53d'), a2: color(t.a2, '#5ee0b0'), a3: color(t.a3, '#ff7a66'), a4: color(t.a4, '#c9b8ff') },
  }
}
