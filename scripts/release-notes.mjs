import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

const stable=/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/
const titles={feat:'Features',fix:'Fixes',perf:'Performance'}

function nextTag(previous,sections){
 if(!previous)return 'v1.0.0'
 const [major,minor,patch]=previous.slice(1).split('.').map(BigInt)
 if(sections.get('Breaking changes').length)return `v${major+1n}.0.0`
 if(sections.get('Features').length)return `v${major}.${minor+1n}.0`
 return `v${major}.${minor}.${patch+1n}`
}

export function releasePlan(git){
 const tags=git('tag','--merged','HEAD','--sort=-version:refname','--list','v*')
  .split('\n').filter(tag=>stable.test(tag))
 // A retry can find the tag even if publishing the release failed.
 const atHead=git('tag','--points-at','HEAD').split('\n')
 const current=tags.find(tag=>atHead.includes(tag))
 const previous=tags.find(tag=>!atHead.includes(tag))
 const range=previous?previous+'..HEAD':'HEAD'
 const sections=new Map(['Breaking changes','Features','Fixes','Performance','Other changes'].map(title=>[title,[]]))
 const log=git('log','--no-merges','--format=%h%x00%s%x00%b%x00',range)
 for(const line of log.split(/\x00\n/)){
  if(!line)continue
  const [hash,subject,body='']=line.split('\0')
  const match=subject.match(/^([a-z]+)(?:\(([^)]+)\))?(!)?: (.+)$/)
  const [,type,scope,bang,description]=match||[]
  const breaking=bang||/^BREAKING[ -]CHANGE:/m.test(body)
  const title=breaking?'Breaking changes':Object.hasOwn(titles,type)?titles[type]:'Other changes'
  sections.get(title).push(`- ${scope?'**'+scope+'** — ':''}${description||subject} (${hash})`)
 }
 const notes=['[Railflow](https://railflow.rambutan.hu/)']
 for(const [title,entries] of sections){
  if(entries.length)notes.push('## '+title,entries.join('\n'))
 }
 return {tag:current??nextTag(previous,sections),notes:notes.join('\n\n')}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd()
 const {tag,notes}=releasePlan(git)
 console.log(process.argv.includes('--tag')?tag:notes)
}
