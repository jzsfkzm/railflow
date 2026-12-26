import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'

const server=await createServer({server:{host:'127.0.0.1',port:5194,open:false}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']})
try{
 const page=await browser.newPage()
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text().slice(0,400))})
 await page.route('**/favicon.ico',route=>route.fulfill({status:204}))
 await page.goto(server.resolvedUrls.local[0]+'package.json')
 const {frames,spray,front}=await page.evaluate(async()=>{
  const {simulatePool}=await import('/pool-physics.js')
  return simulatePool()
 })
 if(!spray.length)throw Error('Missing particle spray')
 await writeFile('spray-samples.json',JSON.stringify({spray,front})+'\n')
 await writeFile('pool-samples.json',JSON.stringify(frames)+'\n')
 console.log('Saved',frames.length,'frames and',spray.length,'spray paths')
}finally{
 await browser.close()
 await server.close()
}
