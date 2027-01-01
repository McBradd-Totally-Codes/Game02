import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { nodes } from '../site/planet.js'
import { route } from '../site/board-view.js'

const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({args:process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:[]})
const url=process.argv[2] || 'http://127.0.0.1:8414/'
const errors=[]
async function exercise(width,height,touch) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error') errors.push(e.text())})
  page.on('requestfailed',r=>errors.push(r.url()))
  page.setDefaultTimeout(9000)
  await page.addInitScript(()=>{
    const pad={connected:true,index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    window.padPress=async index=>{
      for(const state of [true,false]){
        pad.buttons[index].pressed=state
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
      }
    }
  })
  await page.goto(url,{timeout:30000})
  await page.evaluate(async()=>{
    Math.random=()=>.25
    await document.fonts.ready
    window.read=(await import('./main.js')).getParty
    const {Mesh,Vector3}=await import('./vendor/three.js')
    // Sample the actual renderer. Input checks below never drive the camera directly.
    Mesh.prototype.onBeforeRender=function(renderer,scene,camera) {
      window.camera=camera
      window.scene=scene
    }
    window.project=([x,y,z])=>{
      const p=new Vector3(x,y,z).project(camera)
      return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
    }
    window.view=()=>({
      unit:innerWidth/(camera.right-camera.left),left:camera.left,top:camera.top,
      auto:!document.querySelector('#follow.manual')
    })
  })
  const press=selector=>touch?page.tap(selector):page.click(selector)
  const shot=async name=>{
    if(process.env.GAME02_SHOTS)await page.screenshot({path:'local/explore/'+width+'-'+name+'.png',scale:'css'})
  }
  const frame=()=>page.evaluate(async()=>{
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    return view()
  })
  const css=xyz=>page.evaluate(xyz=>project(xyz),xyz)
  const here=()=>page.evaluate(()=>read())
  const tap=async xyz=>{
    const [x,y]=await css(xyz)
    assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]),'stage',String(xyz))
    if(touch)await page.touchscreen.tap(x,y)
    else await page.mouse.click(x,y)
  }
  await press('#solo')
  await page.waitForFunction(()=>window.camera)
  await page.waitForTimeout(1150)
  const start=await frame()
  assert.ok(start.auto)
  await shot('drop')
  await tap([-1.43,.74,.37])
  await page.locator('#greeting').waitFor()
  assert.match(await page.innerText('#greeting'),/Nova/)
  await page.waitForTimeout(340)
  await shot('greet')
  await page.locator('#greeting').waitFor({state:'hidden'})
  const x=Math.round(width*.46),y=Math.round(height*.52)
  if(touch) {
    const session=await page.context().newCDPSession(page)
    const send=(type,...xs)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y,id}))})
    await send('touchStart',x-34,x+34)
    for(const dx of [41,52,63])await send('touchMove',x-dx,x+dx)
    await send('touchEnd')
    const close=await frame()
    assert.ok(close.unit>start.unit*1.45)
    await send('touchStart',x)
    await send('touchMove',x+38)
    await send('touchCancel')
    assert.ok((await frame()).left<close.left-.1)
    await send('touchStart',x-54,x+54)
    await send('touchMove',x-32,x+32)
    await send('touchEnd')
    assert.ok((await frame()).unit<close.unit)
  } else {
    await page.mouse.move(x,y)
    await page.mouse.wheel(0,-180)
    await page.waitForFunction(n=>view().unit>n*1.2,start.unit)
    const close=await frame()
    await page.mouse.down()
    await page.mouse.move(x+100,y+12,{steps:6})
    await page.mouse.up()
    assert.ok((await frame()).left<close.left-.4)
    await page.mouse.wheel(0,120)
    await page.waitForFunction(n=>view().unit<n,close.unit)
    await page.keyboard.press('0')
    await page.waitForFunction(()=>view().auto)
    await page.evaluate(()=>padPress(4))
    assert.ok(!(await frame()).auto)
    await page.evaluate(()=>padPress(13))
    assert.ok((await frame()).auto)
  }
  assert.equal((await here()).board.stage,'drop')
  await press('#follow')
  await page.waitForFunction(v=>view().auto&&Math.abs(view().unit-v.unit)<.25&&Math.abs(view().left-v.left)<.1,start)
  await press('#zoomIn')
  assert.ok((await frame()).unit>start.unit)
  await shot('near')
  for(let i=0;i<14 && await page.isEnabled('#zoomOut');i++){
    await press('#zoomOut')
    await frame()
  }
  await page.waitForTimeout(1050)
  const wide=await frame()
  assert.ok(wide.unit<start.unit*.67 && !wide.auto)
  await shot('planet')
  for(const n of nodes){
    const [u,v]=await css([n.x,n.y,n.z])
    assert.ok(u>0&&u<width&&v>0&&v<height,'planet overview')
  }
  // All four islands and the launch platform react at overview scale.
  for(const [name,xyz] of [
    ['Mango',[-5.35,.34,4.53]],['Coral',[-7.52,.34,2.8]],['Snow',[-7.32,.65,-2.78]],
    ['Ember',[3.99,.65,-3.86]],['Sugar',[6.18,.44,3.92]]
  ]){
    await tap(xyz)
    await page.waitForFunction(n=>!greeting.hidden&&greeting.textContent.includes(n),name)
  }
  if(!touch){
    // A tap on the summit adds an actual particle mesh, then retires it.
    const active=()=>page.evaluate(()=>{
      let count=0
      scene.traverseVisible(o=>{if(o.isMesh&&!o.frustumCulled)count++})
      return count
    })
    const before=await active()
    for(const xyz of [[-6.37,.9,3.89],[-1.87,1.13,-5.39],[6.1,1.42,-3.45],[4.27,.58,4.2]])await tap(xyz)
    await page.waitForTimeout(270)
    assert.equal(await active(),before+4)
    await shot('habitats')
    await page.waitForTimeout(1300)
    assert.equal(await active(),before)
  }
  await press('#chartButton')
  await page.locator('#atlas[open]').waitFor()
  await page.keyboard.press('Equal')
  assert.ok(Math.abs((await frame()).unit-wide.unit)<.02)
  await press('#atlas button')
  await press('#follow')
  await press('[data-choice="0"]')
  await page.waitForFunction(()=>read().board.stage==='roll')
  await page.waitForTimeout(800)
  const roll=await frame()
  assert.ok(roll.unit>wide.unit*1.23 && roll.auto)
  const s=await here()
  const controls=await page.evaluate(()=>({
    top:document.querySelector('#path').getBoundingClientRect().bottom,
    bottom:document.querySelector('#routes').getBoundingClientRect().top,
    right:document.querySelector('#boardCamera').getBoundingClientRect().left
  }))
  for(const id of [s.players[0].node,...route(s,0).keys()]){
    const n=nodes[id]
    const [u,v]=await css([n.x,n.y+.2,n.z])
    assert.ok(u>0&&u<controls.right&&v>controls.top&&v<controls.bottom,'reachable #'+id)
  }
  await shot('roll')
  if(!touch) {
    // Repeated zoom should keep the pilot above the HUD and Enter should
    // still select gear after a mouse click.
    for(let i=0;i<3;i++)await press('#zoomIn')
    await page.waitForTimeout(700)
    const n=nodes[s.players[0].node]
    const [u,v]=await css([n.x,n.y+.8,n.z])
    assert.ok(u>0&&u<controls.right&&v>controls.top&&v<controls.bottom,'pilot after zoom')
    await press('#follow')
    await page.keyboard.press('Enter')
  }else await press('#pilot1 .gear')
  await page.waitForFunction(n=>read().board.gear[0]===1&&view().unit>n,roll.unit)
  await page.waitForTimeout(600)
  await shot('dial')
  await press('#zoomIn')
  await press('#exit')
  await press('#solo')
  assert.ok((await frame()).auto,'new voyage resets inspection')
  await press('#exit')
  if(touch) await press('#local')
  else {
    await page.focus('#local')
    await page.evaluate(()=>padPress(0))
  }
  assert.match(await page.innerText('#rewards'),/\+ \/ − to zoom · 0 to reset/)
  await page.keyboard.press('Equal')
  assert.ok(!(await frame()).auto,'shared keyboard zoom')
  await page.keyboard.press('0')
  assert.ok((await frame()).auto,'shared keyboard reset')
  await page.close()
  console.log(width+'×'+height,'px per unit',...([wide,start,roll].map(v=>v.unit.toFixed(1))))
}
try{
  await exercise(1280,720,false)
  await exercise(390,844,true)
  await exercise(810,1080,true)
  assert.deepEqual(errors,[])
  console.log('Camera framing, interaction, input isolation and new voyage passed')
}finally{
  await browser.close()
}
