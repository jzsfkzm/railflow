import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
for(const gpu of [true,false]){
 const p=await b.newPage({reducedMotion:'reduce'})
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{
  const msg=m.text()
  if(msg.startsWith('INFO: Created TensorFlow'))return
  if(m.type()==='error'||msg.includes('Using recorded WebGPU'))issues.push(msg.slice(0,200))
 })
 await p.addInitScript(gpu=>{
  if(!gpu)Object.defineProperty(navigator,'gpu',{value:undefined})
  window.__THREE_DEVTOOLS__=new EventTarget()
  window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{
   if(!detail.isScene)return
   detail.addEventListener('childadded',e=>{
    if(e.child.name==='pool-water'){
     window.water=e.child
     window.first=e.child.geometry
    }
   })
  })
 },gpu)
 await p.goto(process.env.TURN_URL||'http://localhost:5173')
 await p.waitForFunction(()=>window.water&&document.querySelector('#time').innerText)
 if(gpu)await p.waitForFunction(()=>water.geometry!==first,null,{timeout:20000})
 else assert.ok(await p.evaluate(()=>water.geometry===first))
 const samples=await p.evaluate(async()=>{
  const results=[]
  const scene=water.parent
  const lip=scene.getObjectByName('breaking-wave')
  const spray=scene.getObjectByName('pool-spray')
  if(!lip.geometry.attributes.clearance.array.some(v=>v>.15))throw Error('Missing breaking crest')
  for(const time of [8000,24000,8000]){
   const t=document.querySelector('#timeline')
   t.value=time
   t.dispatchEvent(new Event('input'))
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const drops=spray.geometry.attributes.position.array
   if(!drops.every(Number.isFinite))throw Error('Invalid spray geometry')
   results.push({height:scene.getObjectByName('water-surface').position.y,drop:drops.slice(0,3)})
  }
  return results
 })
 assert.ok(samples[1].height-samples[0].height>1.2)
 assert.notDeepEqual(samples[1].drop,samples[0].drop)
 assert.deepEqual(samples[2],samples[0])
 if(!gpu){
  await p.click('#start')
  await p.waitForFunction(()=>document.querySelector('#start').textContent==='Stop camera')
  assert.equal(await p.isVisible('#pool'),false)
  await p.click('#start')
  assert.equal(await p.isVisible('#pool'),true)
 }
 console.log(gpu?'WebGPU solved':'WebGL recording',samples.map(s=>s.height),issues)
 assert.deepEqual(issues,[])
 await p.close()
}
}finally{await b.close()}
