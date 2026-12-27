import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 await page.goto(process.env.TURN_URL||'http://localhost:5173')
 await page.waitForSelector('#steps button')
 assert.equal(await page.locator('video,#start,#practice,#history').count(),0)
 await page.click('#settings')
 assert.doesNotMatch(await page.innerText('dialog'),/camera|webcam/i)
 await page.evaluate(()=>localStorage.turnSessions=JSON.stringify([{date:0,reps:3,seconds:20}]))
 await page.reload()
 await page.waitForSelector('#steps button')
 assert.equal(await page.locator('header nav,#practice,#history').count(),0)
 assert.equal(await page.locator('header button').count(),1)
}finally{await browser.close()}
