import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 // Shader compilation failures reach the WebGL console without throwing.
 page.on('console',message=>{
  if(message.type()==='error' && /WebGL|shader/i.test(message.text()))errors.push(message.text())
 })
 await page.addInitScript(()=>{
  window.scenes=[]
  window.__THREE_DEVTOOLS__=new EventTarget()
  window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{
   if(detail.isScene)window.scenes.push(detail)
  })
  const NativeAudio=window.Audio
  window.Audio=class extends NativeAudio {
   constructor(){super();window.testCoach=this}
  }
 })
 await page.goto(process.env.RAILFLOW_URL||'http://localhost:5173')
 await page.waitForSelector('#steps button')
 assert.match(await page.innerText('#view'),/Deck/)
 const selectedSpeed=()=>page.locator('#speed [aria-pressed=true]').innerText()
 assert.equal(await selectedSpeed(),'1×')
 assert.equal(await page.innerText('#duration'),'0:06.4')
 await page.click('[data-speed="0.25"]')
 await page.click('#sound')
 await page.waitForFunction(()=>window.testCoach.currentTime>0 && !window.testCoach.paused,null,{timeout:4000})
 assert.match(await page.evaluate(()=>window.testCoach.src),/right.mp3$/)
 await page.click('#sound')
 assert.ok(await page.evaluate(()=>window.testCoach.paused))
 assert.deepEqual(await page.locator('[data-wave]').allTextContents(),['Right','Left'])
 for(const name of ['Arena','Chase']){
  await page.click('#view')
  assert.match(await page.innerText('#view'),new RegExp(name))
 }
 let mount
 // Compare rendered SVG landmarks to the actual Three.js objects, with
 // no test-only data or alternate animation path in the application.
 const checkPose=async left=>{
  const result=await page.evaluate(dir=>{
   const scene=window.scenes.find(s=>s.getObjectByName('head'))
   const camera=scene.getObjectByProperty('isPerspectiveCamera',true)
   const board=camera.parent
   if(camera.position.y>2 || camera.position.y<1.4)throw Error('Chase must stay low above the tail')
   const head=scene.getObjectByName('head')
   if(board!==head.parent)throw Error('Chase must be mounted on the board')
   const centerline=[-1.14,0,1.14].map(x=>{
    const v=head.position.clone().set(x,.16*(x/2.28+.5)**6,0)
    return board.localToWorld(v).project(camera).x
   })
   const regular=document.querySelector('[data-stance="regular"]').getAttribute('aria-pressed')==='true'
   for(const top of [true,false]){
    const svg=document.querySelector(top?'#rotation svg':'#sideView svg')
    const check=(point,joint)=>{
     const {x,y,z}=scene.getObjectByName(joint).position
     if(Math.abs(point.x-(100+dir*76*x))>.001 ||
        Math.abs(point.y-(top?94+dir*76*z:136-76*y))>.001){
      throw Error(joint+' differs from 3D pose in '+(top?'top':'side')+' view')
     }
    }
    const ends=(selector,i=0)=>{
     const path=svg.querySelectorAll(selector)[i]
     return [path.getPointAtLength(0),path.getPointAtLength(path.getTotalLength())]
    }
    const gaze=svg.querySelector('[data-gaze]').transform.baseVal.getItem(0).matrix
    check({x:gaze.e,y:gaze.f},'head')
    if(top){
     for(const arm of svg.querySelectorAll('[data-arm-side]')){
      for(const part of svg.querySelectorAll('[data-foot],[data-shin],[data-knee],[data-thigh],[data-hips]')){
       if(!(part.compareDocumentPosition(arm)&Node.DOCUMENT_POSITION_FOLLOWING))
        throw Error('Overhead arm obscured by '+part.outerHTML)
      }
     }
    }else{
     const depth=side=>dir*scene.getObjectByName(side+'-shoulder').position.z
     const near=depth('lead')>depth('rear')?'lead':'rear'
     const far=near==='lead'?'rear':'lead'
     if(svg.firstElementChild.dataset.armSide!==far || svg.lastElementChild.dataset.armSide!==near)
      throw Error('Side view must paint the far arm first and the near arm last')
    }
    for(const [i,side] of ['rear-','lead-'].entries()){
     check(ends('[data-hips]')[i],side+'thigh')
     check(ends('[data-shoulders]')[i],side+'shoulder')
     check(ends('[data-thigh]',i)[1],side+'thigh')
     check(ends('[data-shin]',i)[1],side+'knee')
     check(ends('[data-shin]',i)[0],side+'foot')
     const group='[data-arm-side="'+side.slice(0,-1)+'"]'
     const leftArm=(side==='lead-')===regular
     const color=leftArm?'rgb(21, 84, 184)':'rgb(193, 65, 10)'
     const arm=svg.querySelector(group)
     if(arm.querySelector('title').textContent!==(leftArm?'Left arm':'Right arm'))
      throw Error('Wrong arm label for '+side+'shoulder')
     for(const part of arm.querySelectorAll('[data-arm],[data-elbow],[data-hand]')){
      if(getComputedStyle(part).stroke!==color)throw Error('Wrong arm color for '+side+'shoulder')
     }
     check(ends(group+' [data-arm]')[0],side+'shoulder')
     check(ends(group+' [data-arm]')[1],side+'hand')
     const elbow=svg.querySelector(group+' [data-elbow]')
     check({x:elbow.cx.baseVal.value,y:elbow.cy.baseVal.value},side+'elbow')
    }
   }
   return {centerline,mount:camera.matrix.toArray()}
  },left?1:-1)
  assert.ok(result.centerline.every(x=>Math.abs(x)<1e-10))
  mount??=result.mount
  assert.deepEqual(result.mount,mount)
 }
 const decks=new Map()
 for(const action of ['[data-wave="right"]','[data-stance="goofy"]','[data-wave="left"]','[data-stance="regular"]']){
  await page.click(action)
  let plantedToes
  for(const time of [0,8000,15999,16000,21000,24000,28000,31999]){
   await page.locator('#timeline').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},time)
   await page.waitForFunction(t=>document.querySelector('#time').innerText==='0:'+String(Math.floor(t/1250)).padStart(2,'0'),time)
   const left=await page.getAttribute('[data-wave][aria-pressed=true]','data-wave')==='left'
   for(const selector of ['#course']){
    assert.equal((await page.getAttribute(selector,'transform')).includes('scale(-1 1)'),!left)
   }
   const [tail,,nose]=(await page.getAttribute('#stringer','d')).match(/-?[0-9.]+/g).map(Number)
   assert.equal(nose>tail,left)
   await checkPose(left)
   const toes=await page.locator('#cameraViews [data-foot]').evaluateAll(paths=>paths.map(path=>{
    const {x,y}=path.getPointAtLength(path.getTotalLength())
    return [x,y]
   }))
   assert.equal(toes.length,4)
   plantedToes??=toes
   toes.forEach(([x,y],i)=>assert.ok(Math.hypot(x-plantedToes[i][0],y-plantedToes[i][1])<.001,
    `Toe slipped in diagram ${i} at ${time} after ${action}`))
   const outlines=await page.locator('#deck,#sideDeck').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')))
   assert.equal(outlines.length,2)
   if(!decks.has(left))decks.set(left,outlines)
   assert.deepEqual(outlines,decks.get(left))
   assert.equal(await page.locator('#steps button small:visible').count(),4)
   assert.ok((await page.locator('#steps button small').allTextContents()).every(t=>t.trim()))
   assert.ok(await page.locator('#cameraViews svg').evaluateAll(views=>views.length===2 && views.every(svg=>{
    const {x,y,width,height}=svg.getBBox()
    return x>=0 && y>=0 && x+width<=200 && y+height<=158 &&
      svg.querySelectorAll('[data-knee]').length===2 && svg.querySelectorAll('[data-elbow]').length===2
   })))
   assert.doesNotMatch(await page.getAttribute('#gaze','transform'),/NaN/)
   assert.equal(await page.innerText('h1'),time<16000?'Bottom turn':'Top turn')
   assert.doesNotMatch(await page.innerText('.metrics'),/NaN|—/)
  }
 }
 for(const name of ['Side','Above','Deck']){
  await page.click('#view')
  assert.match(await page.innerText('#view'),new RegExp(name))
 }
 assert.equal(await selectedSpeed(),'0.25×')
 assert.equal(await page.innerText('#duration'),'0:25.6')
 await page.click('[data-speed="1"]')
 await page.click('[data-stance="goofy"]')
 await page.click('[data-wave="left"]')
 await page.reload()
 await page.waitForSelector('#steps button')
 assert.equal(await selectedSpeed(),'1×')
 assert.equal(await page.innerText('#duration'),'0:06.4')
 assert.equal(await page.innerText('#stance [aria-pressed=true]'),'Goofy')
 assert.equal(await page.innerText('[data-wave][aria-pressed=true]'),'Left')
 assert.match(await page.innerText('#foot'),/Frontside.*Right foot forward/)
 await page.click('[data-speed="0.5"]')
 await page.click('[data-stance="regular"]')
 await page.click('[data-wave="right"]')
 await page.reload()
 await page.waitForSelector('#steps button')
 assert.equal(await selectedSpeed(),'0.5×')
 assert.equal(await page.innerText('#stance [aria-pressed=true]'),'Regular')
 assert.equal(await page.innerText('[data-wave][aria-pressed=true]'),'Right')
 // A longer instruction must not push the reference boards down.
 await page.setViewportSize({width:1024,height:820})
 await page.evaluate(()=>document.fonts.ready)
 const positions=await page.evaluate(async()=>{
  const results=[]
  for(let i=0;i<8;i++){
   const timeline=document.querySelector('#timeline')
   timeline.value=4000*i
   timeline.dispatchEvent(new Event('input'))
   await new Promise(resolve=>requestAnimationFrame(resolve))
   results.push(['deck','sideDeck'].map(id=>{
    const {x,y,width,height}=document.getElementById(id).getBoundingClientRect()
    return [x,y,width,height]
   }))
  }
  return results
 })
 for(const position of positions)assert.deepEqual(position,positions[0])
 for(const width of [1280,1024,700,375,320]){
  await page.setViewportSize({width,height:680})
  assert.ok(await page.locator('#stage').evaluate(stage=>{
   const box=selector=>stage.querySelector(selector).getBoundingClientRect()
   const lesson=box('#lesson'),controls=box('.preferences')
   return box('#route').width>0 && box('#cue').width>0 &&
    (lesson.right<=controls.left || lesson.top>=controls.bottom) &&
    stage.querySelector('.overlays').scrollWidth<=stage.querySelector('.overlays').clientWidth
  }), 'Lesson and settings should fit at '+width+'px')
 }
 assert.ok(await page.locator('footer').evaluate(f=>f.scrollWidth<=f.clientWidth))
 assert.equal(await page.locator('#start, video, #history:visible').count(),0)
 assert.ok(await page.locator('#replay').isVisible())
 await page.click('#replay')
 assert.equal(await page.locator('#steps .active').getAttribute('data-index'),'0')
 assert.deepEqual(errors,[])
 console.log('3D lesson checks passed')
}finally{await browser.close()}
