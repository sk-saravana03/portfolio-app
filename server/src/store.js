// MongoDB when MONGO_URI is set, otherwise a local JSON file for development.
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
import mongoose from 'mongoose'
import defaults from './default.json' with { type: 'json' }

export async function createStore(uri) {
  if (uri) {
    await mongoose.connect(uri)
    const Content = mongoose.model('Content', new mongoose.Schema({ _id: String, data: Object }, { minimize: false }))
    const Message = mongoose.model('Message', new mongoose.Schema({ name: String, email: String, message: String }, { timestamps: true }))
    return {
      getContent: async () => (await Content.findById('site').lean())?.data ?? defaults,
      saveContent: (data) => Content.findByIdAndUpdate('site', { data }, { upsert: true }),
      addMessage: (m) => Message.create(m),
      listMessages: async () => (await Message.find().sort({ createdAt: -1 }).limit(200).lean()).map((m) => ({ ...m, id: String(m._id) })),
      deleteMessage: (id) => mongoose.isValidObjectId(id) && Message.findByIdAndDelete(id),
    }
  }
  const file = new URL('../local-data.json', import.meta.url)
  const read = async () => {
    try { return JSON.parse(await fs.readFile(file, 'utf8')) } catch (e) {
      if (e.code !== 'ENOENT') throw e
      return { content: defaults, messages: [] }
    }
  }
  const write = async (change) => { const db = await read(); change(db); await fs.writeFile(file, JSON.stringify(db, null, 2)) }
  return {
    getContent: async () => (await read()).content,
    saveContent: (data) => write((db) => { db.content = data }),
    addMessage: (m) => write((db) => db.messages.unshift({ ...m, id: crypto.randomUUID(), createdAt: new Date() })),
    listMessages: async () => (await read()).messages,
    deleteMessage: (id) => write((db) => { db.messages = db.messages.filter((m) => m.id !== id) }),
  }
}
