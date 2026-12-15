const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
// Encode using the firmware, then split a packet across two USB reads.
const frames=execFileSync('python3',['-B','-c',`
from firmware.main import frame
from math import radians, sin, cos
def sample(deg):
    a=radians(deg)
    return (0,0,0,0,round(16384*sin(a)),round(16384*cos(a)))
for i in range(300):
    angles= [0]*6 if i<155 else [10,40,70,100,130,160]
    print(frame(i*20,[sample(x) for x in angles]))
`],{encoding:'utf8'})
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e))
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'serial',{value:{
      requestPort:async()=>({
        open:async()=>{},close:async()=>{},
        readable:new ReadableStream({start(c){
          window.send=line=>c.enqueue(new TextEncoder().encode(line))
        }})
      })
    }})
  })
  await page.goto('file://'+process.cwd()+'/index.html')
  await page.click('#usb')
  await page.waitForSelector('#play:disabled')
  await page.evaluate(data=>{
    send('boot\nDG1,invalid\n'+data.slice(0,73))
    send(data.slice(73))
  },frames)
  await page.getByText('USB · 6 sensors active').waitFor({timeout:5000})
  assert.deepEqual(await page.locator('output').allTextContents(),['20°','29°','44°','59°','74°'])
  await page.evaluate(()=>send('IDS,70,70,70,70,70,70\n'))
  await page.getByText('6',{exact:true}).waitFor({timeout:2000})
  const four=frames.trim().split('\n').map(line=>{
    const [,ms,hex]=line.split(',')
    return 'DG4,'+ms+','+hex.slice(24,120)
  }).join('\n')+'\n'
  await page.evaluate(data=>send(data),four)
  await page.getByText('USB · 4 sensors active').waitFor({timeout:5000})
  assert.deepEqual(await page.locator('output').allTextContents(),['88°','49°','34°','20°','0°'])
  assert.equal(await page.locator('#f4').isVisible(),false)
  await page.click('#reset')
  await page.evaluate(()=>send('ERR,2,0x69\r\n'))
  await page.getByText('Bus 2 · No response from 0x69').waitFor({timeout:3000})
  await page.click('#usb')
  await page.waitForSelector('#play:enabled')
  assert.deepEqual(errors,[])
  console.log('USB stream, angles, sensor error and disconnect passed')
}finally{await browser.close()}
})()
