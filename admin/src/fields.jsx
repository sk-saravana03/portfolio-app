import { useState } from 'react'
import { api, fileUrl } from './api.js'

const move = (list, i, by) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; return next }

function Upload({ label, value, accept, onChange }) {
  const [status, setStatus] = useState('')
  const pick = async (e) => {
    const file = e.target.files[0]; e.target.value = ''
    if (!file) return
    const body = new FormData(); body.append('file', file)
    setStatus('Uploading...')
    try { onChange((await api('/api/upload', { method: 'POST', body })).url); setStatus('Uploaded. Press Save to publish.') }
    catch (err) { setStatus(err.message) }
  }
  return (
    <div className="field">
      <span>{label}</span>
      <div className="row">
        <input type="file" aria-label={label} accept={accept} onChange={pick} />
        {value && <><a href={fileUrl(value)} target="_blank" rel="noreferrer">View current</a><button type="button" onClick={() => onChange('')}>Remove</button></>}
      </div>
      <small aria-live="polite">{status}</small>
    </div>
  )
}

// One line per item. Blank lines are dropped on the site.
const Lines = ({ label, value, onChange }) => (
  <label className="field"><span>{label} (one per line)</span><textarea rows={Math.max(3, value.length + 1)} value={value.join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} /></label>
)

export function Field({ field: [key, label, type, options], value, onChange }) {
  if (type === 'file') return <Upload label={label} value={value} accept={options} onChange={onChange} />
  if (type === 'lines') return <Lines label={label} value={value} onChange={onChange} />
  if (type === 'check') return <label className="row"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>
  return (
    <label className="field">
      <span>{label}</span>
      {type === 'long' ? <textarea rows="3" value={value} onChange={(e) => onChange(e.target.value)} />
        : type === 'select' ? <select value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
        : <input value={value} onChange={(e) => onChange(e.target.value)} />}
    </label>
  )
}

export const Group = ({ fields, value, onChange }) =>
  fields.map((f) => <Field key={f[0]} field={f} value={value[f[0]]} onChange={(v) => onChange({ ...value, [f[0]]: v })} />)

export function List({ items, fields, blank, name, onChange }) {
  return (
    <>
      {items.map((item, i) => (
        <details key={i} className="card">
          <summary>{item[fields[0][0]] || `New ${name}`}</summary>
          <Group fields={fields} value={item} onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} />
          <div className="row">
            <button type="button" disabled={i === 0} onClick={() => onChange(move(items, i, -1))}>Move up</button>
            <button type="button" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, 1))}>Move down</button>
            <button type="button" className="danger" onClick={() => confirm(`Delete this ${name}?`) && onChange(items.filter((_, j) => j !== i))}>Delete</button>
          </div>
        </details>
      ))}
      <button type="button" onClick={() => onChange([...items, { ...blank }])}>Add {name}</button>
    </>
  )
}
export { move, Lines }
