import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const action=process.argv[2]
if(!['dev','build'].includes(action)) throw Error('Use windows:dev or windows:build')
const root=fileURLToPath(new URL('../',import.meta.url))
const env={...process.env}
const tools=join(env.LOCALAPPDATA??'','BurstGridWindows')
// Prefer this workstation's isolated toolchain. Other PCs can use normal Rust + VS.
if(existsSync(join(tools,'lld-link.exe'))){
  const sdk=join(tools,'sdk')
  const bin=join(tools,'bin','10.0.26100.0','x64')
  const pathKey=Object.keys(env).find(k=>k.toUpperCase()==='PATH')
  env.CARGO_HOME=join(tools,'cargo')
  env.RUSTUP_HOME=join(tools,'rustup')
  env[pathKey]=[join(env.CARGO_HOME,'bin'),join(tools,'Contents','VC','Tools','MSVC','14.44.35207','bin','Hostx64','x64'),bin,tools,env[pathKey]].join(';')
  env.CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER='lld-link.exe'
  env.LIB=['crt/lib/x86_64','sdk/lib/um/x86_64','sdk/lib/ucrt/x86_64'].map(p=>join(sdk,p)).join(';')
  env.INCLUDE=['crt/include','sdk/include/um','sdk/include/shared','sdk/include/ucrt'].map(p=>join(sdk,p)).join(';')
  env.RC=join(bin,'rc.exe')
  env.CARGO_BUILD_JOBS='8'
}
const cli=join(root,'node_modules','@tauri-apps','cli','tauri.js')
const result=spawnSync(process.execPath,[cli,action,...process.argv.slice(3)],{cwd:root,env,stdio:'inherit'})
if(result.error) throw result.error
process.exitCode=result.status??1
