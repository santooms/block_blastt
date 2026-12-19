import test from 'node:test'
import assert from 'node:assert/strict'
import {versionFrom,gitVersion} from '../scripts/version.mjs'

test('app version is read from git tags',()=>{
  assert.deepEqual(versionFrom('v1.1.0\n','150\n'),{name:'1.1.0',code:150})
  assert.deepEqual(versionFrom('v1.1.0-3-g0abc123','153'),{name:'1.1.0+3',code:153})
  assert.deepEqual(versionFrom('v1.0.0-1','112'),{name:'1.0.0',code:112})
  assert.deepEqual(versionFrom('v1.0.0-1-35-g7218434','147'),{name:'1.0.0+35',code:147})
  assert.deepEqual(versionFrom('v1.0.0-1-35-g7218434-dirty','147'),{name:'1.0.0+35-dirty',code:147})
  for(const [describe,count] of [['','147'],['S3-verified-2a5e12e','147'],['v1.0','147'],['v1.1.0','0'],['v1.1.0','x']])
    assert.throws(()=>versionFrom(describe,count),/Cannot read a version/)
})

test('this checkout has a readable version',()=>{
  const {name,code}=gitVersion()
  assert.match(name,/^\d+\.\d+\.\d+(\+\d+)?(-dirty)?$/)
  assert.ok(code>1)
})
