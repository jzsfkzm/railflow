import {test} from 'node:test'
import assert from 'node:assert/strict'
import {releasePlan} from './release-notes.mjs'

function plan(messages,tags=['v2.10.9'],head=[]){
 return releasePlan((cmd,...args)=>{
  if(cmd==='tag')return (args.includes('--points-at')?head:tags).join('\n')
  assert.equal(cmd,'log')
  assert.equal(args.at(-1),tags.includes('v2.10.9')?'v2.10.9..HEAD':'HEAD')
  return messages.map(message=>'abc1234\0'+message+'\0').join('\0\n')
 })
}

test('First deployment starts at v1.0.0 and ignores unrelated and prerelease tags',()=>{
 assert.equal(plan(['feat: initial ride'],['v2.0.0-rc.1','deploy-1','v01.0.0']).tag,'v1.0.0')
})

test('Every maintenance deployment increments the patch version',()=>{
 for(const subject of ['fix: adjust stance','perf(pool): cache frames','docs: setup','Legacy subject']){
  assert.equal(plan([subject]).tag,'v2.10.10')
 }
})

test('A feature outranks fixes and resets patch',()=>{
 const {tag,notes}=plan(['fix: correct timing','feat(pool): add foam'])
 assert.equal(tag,'v2.11.0')
 assert.match(notes,/## Features\n\n- \*\*pool\*\* — add foam/)
 assert.match(notes,/## Fixes/)
})

test('Breaking subjects and footers take precedence over features',()=>{
 for(const message of ['fix(api)!: remove option','feat!: replace UI','refactor: change API\0BREAKING CHANGE: new arguments','fix: rename\0BREAKING-CHANGE: removed alias']){
  assert.equal(plan(['feat: add foam',message]).tag,'v3.0.0')
 }
})

test('Retrying a tagged deployment reuses its version and changelog range',()=>{
 assert.equal(plan(['feat: release'],['v2.11.0','v2.10.9'],['v2.11.0']).tag,'v2.11.0')
})
