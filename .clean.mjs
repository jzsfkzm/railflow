import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:Number(process.env.WIDTH||1280),height:840}})
p.on('pageerror',e=>console.log(e.message))
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,1200))})
await p.clock.setFixedTime(new Date(2026,11,26,Number(process.argv[3]||12),0))
await p.goto('http://localhost:5173')
await p.waitForSelector('#steps button',{timeout:5000})
if(process.env.GOOFY)await p.click('[data-stance=goofy]');if(process.argv[4])await p.click('[data-wave="left"]')
await p.addStyleTag({content:".overlays,footer,#turnLabel {visibility:hidden!important}#stage:after{display:none!important}"})
for(const view of (process.env.VIEWS||'Deck').split(',')) {
 await p.locator('#view').evaluate((button,name)=>{
  for(let i=0;i<5;i++){
   if(button.textContent.startsWith(name+' '))return
   button.click()
  }
  throw Error('Unknown view '+name)
 },view)
 for(const v of process.env.TIMES?process.env.TIMES.split(",").map(Number):(view==='Above'?[8000,24000]:[0,4000,8000,12000,16000,21000,24000,26000,28000,30000,31999])){
 await p.locator('#timeline').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},v)
 await p.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));await p.waitForTimeout(160)
 if(false)await p.locator('article').screenshot({path:'/tmp/'+process.argv[2]+view+'panel'+v+'.png'});if(view==='Chase' && v===21000)await p.screenshot({path:'/tmp/'+process.argv[2]+'full.png',fullPage:true});await p.locator('#stage').screenshot({path:'/tmp/'+process.argv[2]+view+v+'.png'})
 }}
}finally{await b.close()}
