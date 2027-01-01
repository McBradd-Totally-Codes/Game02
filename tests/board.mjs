import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { createParty, stepParty } from '../site/game.js'
import { games } from '../site/catalog.js'
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch({args:process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:[]})
const url=process.argv[2]||'http://127.0.0.1:8208/'
const errors=[]
const shots='local/board/'
await mkdir(shots,{recursive:true})
async function openPage(options) {
  const page=await browser.newPage(options)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error') errors.push(e.text())})
  page.on('requestfailed',r=>errors.push(r.url()))
  page.setDefaultTimeout(12000)
  await page.goto(url,{timeout:30000})
  await page.evaluate(async()=>{
    window.read=(await import('./main.js')).getParty
    Math.random=()=>26/64
    await document.fonts.ready
  })
  return page
}
let page=await openPage({viewport:{width:1280,height:720}})
const choose=i=>page.locator('#pilot1 [data-choice="'+i+'"]').tap()
const stage=name=>page.waitForFunction(name=>read().board.stage===name,name)
const capture=async name=>{
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame)})
  const issues=await page.evaluate(()=>{
    const issues=[]
    const modal=document.querySelector('dialog[open]')
    const elements=modal?[modal]:document.querySelectorAll('button:enabled,#task,#status1,#status2,#rewards,#race,#next,#totals,#inputHint,#stakes')
    for (const el of elements) {
      const {left,right,top,bottom,width,height}=el.getBoundingClientRect()
      if(!width || !height || getComputedStyle(el).visibility==='hidden'||getComputedStyle(el).clipPath!=='none') continue
      if (left<-.9 || top<-.9 || right>innerWidth+.9 || bottom>innerHeight+.9 || el.scrollWidth>el.clientWidth+2) issues.push('clipped '+el.outerHTML.slice(0,100))
      if(el.matches('button')&&!el.contains(document.elementFromPoint(left+width/2,top+height/2))) issues.push('obstructed '+el.id)
    }
    return issues
  })
  if (process.env.GAME02_SHOTS||issues.length) await page.screenshot({path:shots+name+'.png'})
  assert.deepEqual(issues,[],name)
  assert.deepEqual(errors,[])
}
const select=async i=>{
  await page.tap('#openRules')
  await page.locator('#variants button').nth(i).tap()
}
// Find a first turn with both routes after the current catalog shuffle.
// Only the seed is passed to Chromium. All decisions there use real controls.
function firstTurn(seed,face) {
  const random=Math.random
  Math.random=()=>seed
  const s=createParty(true)
  Math.random=random
  const tick=input=>stepParty(s,[input],1/60)
  tick({choice:1})
  for(let i=0;i<face;i++) tick({alt:true})
  tick({action:true})
  const stops=[]
  for(let i=0;i<600 && s.board.stage!=='land';i++) {
    const {stage,offers,choices}=s.board
    const stop=offers[0] || (stage==='fork' && choices[0]<0 && 'fork')
    if(stop) stops.push(stop)
    tick(stop?{choice:Number(face===6 && stop==='core')}:{})
  }
  return {stops,pilot:s.players[0],core:s.circuit.core}
}
function boardSeed() {
  for(let n=1;n<256;n++) {
    const seed=n/256
    const buy=firstTurn(seed,2)
    if(buy.stops.join()!=='core'||buy.pilot.cores!==1||buy.core!==12) continue
    const shop=firstTurn(seed,6)
    if(shop.stops.join()==='core,fork,shop' && shop.pilot.gear[0]==='twin') return seed
  }
  assert.fail('No Reef Cut seed with a core purchase and a Twin shop route')
}
async function checkLineup() {
  const lineup=await page.evaluate(()=>read().lineup)
  assert.deepEqual([...lineup].sort((a,b)=>a-b),games.map((_,i)=>i))
}
try {
  await capture('menu')
  const seed=boardSeed()
  await page.evaluate(seed=>{Math.random=()=>seed},seed)
  await page.click('#solo')
  await checkLineup()
  await capture('drop')
  await page.keyboard.press('g')
  await page.locator('#atlas[open]').waitFor()
  await page.locator('[data-spot="9"]').click()
  assert.match(await page.innerText('#spotInfo'),/Twin/)
  await page.locator('[data-spot="27"]').click()
  assert.match(await page.innerText('#spotInfo'),/Bypassed/i)
  await capture('map')
  await page.keyboard.press('Escape')
  await page.keyboard.press('2')
  await stage('roll')
  for (let n=1;n<=2;n++) {
    await page.keyboard.press('Enter')
    await page.waitForFunction(n=>read().board.gear[0]===n,n)
  }
  await capture('gear')
  await page.keyboard.press('Space')
  await stage('stop')
  await capture('core')
  assert.match(await page.innerText('#pilot1'),/Buy core/i)
  await page.keyboard.press('a')
  await stage('land')
  const purchase=await page.evaluate(()=>{
    const {players,circuit}=read()
    return [players[0].cores,players[0].credits,circuit.core]
  })
  // The fork pays three credits after the 20-credit purchase.
  assert.deepEqual(purchase,[1,3,12])
  assert.match(await page.innerText('#pilot1'),/1 ◆ · 3 cr/)
  await page.keyboard.press('g')
  await page.locator('#atlas[open]').waitFor()
  assert.match(await page.innerText('#spotInfo'),/#12 .*Core dock/)
  await page.keyboard.press('Escape')
  await page.click('#exit')
  await page.click('#solo')
  await page.keyboard.press('2')
  await stage('roll')
  for (let n=1;n<=6;n++) {
    await page.keyboard.press('Enter')
    await page.waitForFunction(n=>read().board.gear[0]===n,n)
  }
  await page.keyboard.press('Space')
  await stage('stop')
  // Save credits for the shop even when Cat has first pick at the core.
  await page.keyboard.press('b')
  await stage('fork')
  await capture('gate')
  await page.keyboard.press('a')
  await stage('stop')
  await page.getByRole('button',{name:/Twin.*8 cr/i}).waitFor()
  await capture('shop')
  const credits=await page.evaluate(()=>read().players[0].credits)
  await page.keyboard.press('a')
  await stage('land')
  const p=await page.evaluate(()=>read().players[0])
  assert.equal(p.credits,credits-8)
  assert.deepEqual(p.gear,['twin'])
  // An idle solo pilot gets all 30 seconds in a real, unscaled browser.
  await page.waitForFunction(()=>read().phase==='brief')
  const opened=await page.evaluate(()=>({time:performance.now(),remaining:read().remaining}))
  assert.ok(opened.remaining>29 && opened.remaining<=30)
  await page.waitForFunction(()=>read().phase==='ready',null,{timeout:35000})
  const elapsed=await page.evaluate(start=>performance.now()-start,opened.time)
  assert.ok(elapsed>=opened.remaining*1000-100,'The briefing ended early at '+elapsed+' ms')
  await page.waitForFunction(()=>read().phase==='play')
  await page.close()
  page=await openPage({hasTouch:true,isMobile:true})
  for (const [width,height] of [[320,568],[360,640],[480,275],[568,320],[810,1080]]) {
    await page.setViewportSize({width,height})
    await capture('menu'+width)
    await select(2)
    await page.tap('#local')
    await checkLineup()
    assert.equal(await page.evaluate(()=>read().mode),'pairs')
    await capture('pairs'+width)
    if (height<=385) {
      const label=await page.evaluate(()=>{
        const turn=document.querySelector('#turn')
        return [getComputedStyle(turn,'::after').content,turn.getBoundingClientRect().left-document.querySelector('#mute').getBoundingClientRect().right]
      })
      assert.match(label[0],/Drop zone/)
      assert.ok(label[1]>0,'Compact task overlaps sound control')
    }
    await page.keyboard.press('a')
    await page.keyboard.press('9')
    await stage('roll')
    await page.keyboard.press('f')
    await page.waitForFunction(()=>read().board.gear[0]===1)
    await capture('tow'+width)
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
    await page.waitForFunction(()=>read().board.rolled)
    assert.deepEqual(await page.evaluate(()=>read().board.extra.slice(0,2)),[2,2])
    await page.tap('#exit')
  }
  await page.setViewportSize({width:360,height:640})
  await select(1)
  await page.tap('#solo')
  await checkLineup()
  await choose(0)
  await stage('roll')
  await page.tap('#pilot1 .gear')
  await page.waitForFunction(()=>read().board.gear[0]===1)
  await page.tap('#roll')
  await stage('vote')
  await capture('vote')
  const options=await page.evaluate(async()=>{
    const {games}=await import('./catalog.js')
    return read().lineup.slice(0,2).map(id=>({id,title:games[id].title}))
  })
  for (const [i,option] of options.entries()) {
    assert.ok((await page.locator('#pilot1 [data-choice="'+i+'"]').textContent()).includes(option.title))
  }
  await choose(1)
  await stage('land')
  // The shuffle changes how bots vote. Ties follow the captain's ballot.
  const {choices,captain}=await page.evaluate(()=>read().board)
  assert.equal(choices[0],1)
  assert.ok(choices.every(n=>n===0||n===1))
  const a=choices.filter(n=>n===0).length, b=choices.length-a
  const {id:voted,title}=options[a===b?choices[captain]:Number(b>a)]
  assert.equal(await page.evaluate(()=>read().round),voted)
  assert.equal(await page.locator('#task').textContent(),'Next · '+title)
  await page.waitForFunction(()=>read().phase==='brief')
  assert.equal(await page.textContent('#briefTitle'),title)
  assert.deepEqual(await page.evaluate(()=>read().readySeats),[false,true,true,true])
  await capture('charted-guide')
  await page.tap('#ready')
  await page.waitForFunction(()=>read().phase==='ready')
  await page.waitForFunction(()=>read().phase==='play')
  assert.equal(await page.evaluate(()=>read().round),voted)
  await page.waitForFunction(()=>read().phase==='board'&&read().leg===1,undefined,{timeout:30000})
  await stage('roll')
  assert.ok(await page.evaluate(id=>read().done[id],voted))
  await page.tap('#exit')
  await select(3)
  await page.tap('#solo')
  await capture('flash')
  await page.tap('#chartButton')
  await capture('phone-map')
  await page.tap('#atlas button')
  assert.equal(await page.evaluate(()=>read().lineup.length),5)
  // Speed up only idle phases of this local, non-networked browser match.
  await page.evaluate(()=>{
    const now=performance.now.bind(performance)
    let t=now(), prev=t
    performance.now=()=>{
      const n=now()
      t+=(n-prev)*(['board','brief','ready'].includes(read()?.phase)?1:18)
      prev=n
      return t
    }
  })
  await choose(1)
  for(let leg=0;leg<5;leg++) {
    await page.waitForFunction(leg=>read().leg===leg&&read().board.stage==='roll',leg)
    await page.tap('#roll')
    const decisions=new Set()
    while(true) {
      const next=await page.waitForFunction(({leg,seen})=>{
        const s=read(),b=s.board
        if (s.phase!=='board'||s.leg!==leg) return 'done'
        const key=b.stage+'-'+b.arrived[0]
        return !seen.includes(key)&&!document.querySelector('#pilot1 .routes').hidden&&key
      },{leg,seen:[...decisions]})
      const key=await next.jsonValue()
      if (key==='done') break
      decisions.add(key)
      await choose(0)
    }
    await page.waitForFunction(n=>read().leg===n&&read().phase==='brief',leg)
    const round=await page.evaluate(()=>read().round)
    assert.equal(await page.textContent('#briefTitle'),games[round].title)
    await page.tap('#ready')
    await page.waitForFunction(()=>read().phase==='ready')
    await page.waitForFunction(()=>read().phase==='play')
  }
  await page.locator('#finish:visible').waitFor()
  await capture('final')
  assert.equal(await page.locator('#totals div').count(),4)
  assert.ok(await page.evaluate(()=>read().done.filter(Boolean).length===5&&read().winners.length))
  await page.tap('#again')
  await stage('drop')
  const replay=await page.evaluate(()=>read())
  assert.equal(replay.leg,0)
  assert.equal(replay.fuel,0)
  assert.equal(replay.launch,false)
  assert.equal(replay.circuit.core,6)
  assert.equal(replay.circuit.bank,0)
  assert.deepEqual(replay.winners,[])
  assert.equal(replay.board.votes[0],-1)
  assert.ok(replay.board.votes.slice(1).every(v=>[-1,0,1].includes(v)))
  assert.ok(!replay.done.some(Boolean))
  assert.ok(replay.players.every(p=>p.cores===1&&p.credits===42&&p.points===0&&p.laps===0&&p.score===0&&p.gear.join()==='twin'))
  await capture('rematch')
  assert.deepEqual(errors,[])
  console.log('Board UI passed on desktop and touch, all modes, map, core purchase and relocation, gear, forks, vote, timed continuation, Flash results and rematch')
} catch (e) {
  console.error(errors,await page.innerText('body'))
  await page.screenshot({path:shots+'error.png'})
  throw e
} finally {
  await browser.close()
}
