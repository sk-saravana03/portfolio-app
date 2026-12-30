import bcrypt from 'bcryptjs'
import readline from 'node:readline/promises'
const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const p = await rl.question('New admin password (10 characters or more): ')
rl.close()
if (p.length < 10) { console.error('Too short.'); process.exit(1) }
console.log(`ADMIN_PASSWORD_HASH=${await bcrypt.hash(p, 12)}`)
