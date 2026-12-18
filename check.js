import {execFileSync} from 'node:child_process'
import {readdirSync} from 'node:fs'
for(const file of ['sw.js','server.js',...readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.js')).map(f=>'src/'+f.replaceAll('\\','/'))]) execFileSync(process.execPath,['--check',file])
