import {execFileSync} from 'node:child_process'
import {readdirSync} from 'node:fs'
for(const file of ['sw.js','server.js',...readdirSync('src').map(f=>'src/'+f)]) execFileSync(process.execPath,['--check',file])
