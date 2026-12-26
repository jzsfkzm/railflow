import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:840}})
 p.on('response', r=>{if(r.status()>=400)console.log(r.url())})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,1200))})
 await p.goto('http://localhost:5173')
 await p.click('[data-speed="1"]')
 console.log(await p.evaluate(async()=>{
  const canvas=document.querySelector('#ocean')
  const times=[]
  const start=performance.now()
  let prev=start
  while(performance.now()-start<5500){
   const t=await new Promise(r=>requestAnimationFrame(r))
   times.push(t-prev)
   prev=t
  }
  times.sort((a,b)=>a-b)
  return [canvas.width,canvas.height,'fps',times.length/5.5,'p50',times[Math.floor(times.length*.5)],'p95',times[Math.floor(times.length*.95)]]
 }))
}finally{await b.close()}
