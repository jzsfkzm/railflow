import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']})
try{
for(const gpu of [true,false]){
 const p=await b.newPage({reducedMotion:'reduce'})
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{
  const msg=m.text()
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
 await p.goto(process.env.RAILFLOW_URL||'http://localhost:5173')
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
 // Check the foam shader's contact depths and the visible rail droplets
 // together, without counting spray from the breaking wave.
 await p.click('[data-stance=regular]')
 for(const wave of ['right','left']){
  await p.click('[data-wave="'+wave+'"]')
  const contact=await p.evaluate(async()=>{
   const mist=water.parent.getObjectByName('pool-spray')
   const {style}=mist.geometry.attributes
   const {railCount,wakeEnd}=mist.userData
   const profile=water.material.uniforms.railProfile.value
   const t=document.querySelector('#timeline')
   const readings=[]
   for(const time of [8000,16000,24000,0]){
    t.value=time
    t.dispatchEvent(new Event('input'))
    await new Promise(resolve=>requestAnimationFrame(resolve))
    const depths=['x','y'].map(key=>Math.max(...profile.map(point=>point[key])))
    let visible=0
    for(let i=0;i<railCount;i++)if(style.getY(i)>.01)visible++
    let wake=0
    for(let i=railCount;i<wakeEnd;i++)if(style.getY(i)>.01)wake++
    const foam=water.material.uniforms.wakeSources.value.map(s=>s.z)
    const wet=profile.flatMap(({x,y},j)=>Math.max(x,y)>0?[j/(profile.length-1)]:[])
    readings.push({depths,visible,wake,foam,wet})
   }
   return readings
  })
  const bottom=wave==='right'?1:0
  for(const [i,{depths,visible,wake,foam,wet}] of contact.entries()){
   assert.ok(wake>100)
   assert.ok(foam.length===4 && foam.every(power=>power>0))
   if(i%2===0){
    const edge=i===0?bottom:1-bottom
    assert.ok(depths[edge]>.03 && depths[1-edge]<0)
    assert.ok(visible>100)
   }else if(i===3 && wave==='left'){
    assert.ok(depths[bottom]>.025 && visible>100)
    assert.ok(wet.includes(.5))
   }else{
    // With less pitch, the nose can skim the climb and the tail can
    // skim the drop. The middle of both rails still clears the water.
    assert.ok(wet.every(station=>i===1?station>.5:station<.5))
    if(!wet.length)assert.equal(visible,0)
    if(Math.max(...depths)>.01)assert.ok(visible>0)
   }
  }
 }
 assert.equal(await p.isVisible('#pool'),true)
 console.log(gpu?'WebGPU solved':'WebGL recording',samples.map(s=>s.height),issues)
 assert.deepEqual(issues,[])
 await p.close()
}
}finally{await b.close()}
