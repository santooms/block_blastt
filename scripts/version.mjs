// The app version comes from git, so nobody edits version numbers by hand.
// A tagged commit (v1.1.0) is 1.1.0. Later commits read 1.1.0+3 (three commits past the tag).
// versionCode is the commit count, so every new commit on main is higher than the last upload.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

export function versionFrom(describe,count){
  // The legacy first tag v1.0.0-1 carried the versionCode; newer tags are plain vX.Y.Z.
  const match=/^v(\d+\.\d+\.\d+)(?:-\d+)?(?:-(\d+)-g[0-9a-f]+)?(-dirty)?$/.exec(describe.trim())
  const code=Number(count)
  if(!match||!Number.isInteger(code)||code<1) throw Error(`Cannot read a version from git: "${describe}" / "${count}"`)
  const [,base,ahead,dirty]=match
  return {name:base+(ahead?'+'+ahead:'')+(dirty?'-dirty':''),code}
}

export function gitVersion(cwd=fileURLToPath(new URL('../',import.meta.url))){
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'})
  return versionFrom(git('describe','--tags','--match','v[0-9]*','--dirty'),git('rev-list','--count','HEAD'))
}

if(process.argv[1]===fileURLToPath(import.meta.url)) console.log(JSON.stringify(gitVersion()))
