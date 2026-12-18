import {randomBytes} from 'node:crypto'
import fs from 'node:fs'
if(!fs.existsSync('.env.local')) fs.writeFileSync('.env.local','ADMIN_KEY='+randomBytes(24).toString('hex')+'\nTMDB_TOKEN=\n',{mode:0o600})
console.log('Find your private ADMIN_KEY in .env.local. Keep this file private.')
