import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const page=await browser.newPage()
page.on('pageerror',console.error)
await page.goto('http://localhost:5173')
await page.waitForTimeout(900)
await page.screenshot({path:'/tmp/turn.png'})
await page.click('#play',{timeout:3000})
await page.click('#start')
await page.waitForTimeout(3500)
console.log(await page.locator('body').innerText())
if(await page.locator('#start').innerText()==='Stop camera'){await page.click('#start');await page.click('#history');console.log(await page.locator('dialog').innerText())}
await browser.close()
