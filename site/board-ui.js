import { games } from './catalog.js'
import { prompt, sharedPrompt } from './input.js'
import { ruleFor } from './practice.js'
import { teamLabel } from './round-results.js'
import { nodes } from './planet.js'
import { loadout } from './voyage.js'
import { modes, items, forecast, distance, price, cost, shopItem, zone, regions, stores,
  gateOpen, late, standings, awards, exit, kind, tileName } from './circuit.js'

const $ = id => document.getElementById(id)
function write(el,value) {
  if (el.textContent !== value) el.textContent = value
}

const faces = {
  plain:['#1d77de','+'], game:['#de288c','★'], energy:['#ffc71d','ϟ'], setback:['#ef4352','×'],
  fork:['#ffefbb','Y'], start:['#fcfaf3','▲'], boost:['#48db75','»'], sun:['#60ffd9','☀'],
  switch:['#50efdc','!'], cache:['#22c693','□'], theft:['#8943e6','−'], battle:['#b41336','II']
}
const mapText = {
  plain:'Collect credits.', game:'First to land wins credits and a point.', energy:'Add 1 crew fuel.',
  setback:'Lose credits and slide back unless guarded.', fork:'Collect credits. With steps left, choose A for more fuel stops.',
  start:'Pass for a lap, 6 credits and 3 points.', boost:'Jump forward on landing.',
  sun:'Pass for 6 credits and a safe crossing.', switch:'Skip a region in the gate rotation.',
  cache:'Free item or credits if full or on the last turn.', theft:'Take up to 6 credits from a leader.',
  battle:'Everyone puts up to 3 credits in the pot for the next winner.'
}

export function stakes(s,pilots) {
  const c = s.circuit
  const parts = []
  if (c.finder >= 0) parts.push('Win Pip · ' + pilots[c.finder] + ' wins ties')
  if (c.duel.length) parts.push(c.duel.map(i => pilots[i]).join(' vs ') + ' · Up to ' + (s.mode === 'flash' ? 10 : 5) + ' cr')
  if (c.bank) parts.push('Pot ' + c.bank + ' cr')
  if (new Set(c.sides).size>1) parts.push('Red vs Blue · Higher average +3 cr')
  return parts.join('  /  ')
}

export function results(s,pilots,seat,final) {
  const c = s.circuit
  const rows = standings(s)
  $('totals').style.setProperty('--rows',Math.ceil(rows.length/2))
  $('totals').replaceChildren(...rows.map(({seats,cores,credits,points}) => {
    const row = document.createElement('div')
    row.className = 'p' + seats[0]
    row.classList.toggle('mine',seats.includes(seat))
    const gain = seats.reduce((total,i) => total+c.round[i],0)
    const bonus = c.awards.filter(a => seats.some(i => a.seats.includes(i))).length
    const value = document.createElement('b')
    const lead = final ? (s.winners.includes(seats[0]) ? 'VIP  ' : '') : (gain<0?'':'+') + gain + '  /  '
    value.textContent = lead + cores + ' ◆   ' + credits + ' cr' + (final ? '   '+points+' pt' : '')
    if (!final && s.event?.teams) {
      // Mission rank can separate teammates. Wingmates share a single row.
      const team = document.createElement('span')
      team.className = seats.length > 1 ? 'teamName paired' : 'teamName'
      team.textContent = teamLabel(s, seats[0])
      row.append(team)
    }
    row.append(seats.map(i => pilots[i]).join(' + ') + (bonus ? ' ★' : ''),value)
    return row
  }))
  if (final) {
    if (s.mode === 'pairs' && s.winners.length === 2) $('result').textContent = s.winners.map(i => pilots[i]).join(' + ') + ' win!'
    const prizes = c.awards.map(a => awards[a.stat] + ' · ' + (a.seats.length > 2 ? a.seats.length+' tied' : a.seats.map(i => pilots[i]).join(' & ')))
    return prizes.length ? 'Bonus ◆   ' + prizes.join('  /  ') : 'Most cores wins. Credits then points break ties.'
  }
  const details = []
  if (c.paidPot) details.push('Pot +'+c.paidPot+' cr')
  if (c.finder>=0) details.push(pilots[c.carrier]+' won Pip')
  if (c.duel.length) {
    const [winner,loser]=c.duel
    const tied=s.players[winner].score===s.players[loser].score
    details.push(tied?'Duel tied':pilots[winner]+' won duel · +'+c.stake+' cr')
  }
  if (c.sideWin>=0) details.push((c.sideWin?'Red':'Blue')+' side +3 cr')
  if (!details.length) details.push('Most cores wins · Credits break ties')
  if (s.players.some(p => p.bonus)) details.push('Winners roll +1')
  return details.join('  /  ')
}

function choices(s,i) {
  const b=s.board, p=s.players[i]
  if (b.stage==='drop') return [['Palm Bay','Pip · 4 to core'],['Reef Cut','Slip · 2 to core']]
  if (b.stage==='vote') return s.lineup.slice(s.leg,s.leg+2).map(id => [games[id].title,'Vote'])
  if (b.stage==='stop' && b.offers[i]) {
    if (b.offers[i]==='core') {
      const pair = s.circuit.carrier===i && p.credits>=price(s)*2
      return [[pair?'Buy 2 cores':'Buy core',(pair?2:1)*price(s)+' cr'],['Pass','Save credits']]
    }
    const [item,desc] = items[shopItem(s,p.node)]
    return [[item+' · '+cost(s,p.node)+' cr',desc],['Skip','Save credits']]
  }
  if (b.stage==='fork' && b.remaining[i] && nodes[p.node].next.length>1) {
    return [0,1].map(j => {
      const name = p.node===1 ? ['Palm Bay','Reef Cut'][j] :
        j ? gateOpen(s,nodes[p.node].next[1]) ? 'Sun gate' : 'Shortcut' : 'Fuel trail'
      return [name,forecast(s,p.node,j,b.remaining[i],i).detail]
    })
  }
}

function station(s,i,slot,pilots,device) {
  const b=s.board, p=s.players[i], stage=b.stage
  const el=$('pilot'+(slot+1)), picker=el.querySelector('.routes')
  const options=choices(s,i)
  const chosen=stage==='drop'?b.votes[i]:b.choices[i]
  picker.hidden=!options
  if (options) options.forEach(([name,detail],j)=>{
    const button=picker.children[j], label=button.lastElementChild
    if (label.firstChild?.data!==name || label.lastElementChild?.textContent!==detail) {
      const hint=document.createElement('small')
      hint.textContent=detail
      label.replaceChildren(name,hint)
    }
    button.setAttribute('aria-pressed',chosen===j)
    button.disabled=chosen>=0
  })
  const rolling=stage==='roll' && !b.die[i]
  const roll=el.querySelector('.gold'), gear=el.querySelector('.gear')
  const effect=el.querySelector('output')
  const name=(s.local?'P'+(slot+1)+' ':'')+pilots[i]
  roll.hidden=!rolling
  effect.hidden=!!options||rolling
  gear.hidden=true
  const distanceLeft=stage==='roll'?distance(s,p.node,s.circuit.core):0
  const info = stage==='drop' ? 'Init '+b.initiative[i] : stage==='fork' ? b.remaining[i]+' left' :
    stage==='roll' ? distanceLeft+' to core' : stage==='stop' ? 'Init '+b.initiative[i] : 'Spot '+p.node
  write(el.querySelector('p'),name+' · '+p.cores+' ◆ · '+p.credits+' cr · '+info)
  if (rolling) {
    const gearOptions=loadout(p)
    const option=gearOptions[b.gear[i]]
    gear.hidden=gearOptions.length<=1
    if (!gear.hidden) {
      const key=s.local?(slot?'Shift':'F'):device==='gamepad'?'B':device==='keyboard'?'Enter':'Cycle'
      const label=option.item?option.label:'Gear ×'+p.gear.length
      write(gear.firstElementChild,label)
      write(gear.lastElementChild,key)
      gear.title=(option.item?items[option.item][1]:'Choose an item')+' · Roll to use'
    }
    const label=(option.item?'Use & roll':'Roll')+(p.bonus?' +1':'')+' '
    if (roll.firstChild.data!==label) roll.firstChild.data=label
  }
  if (!effect.hidden) {
    const extra=b.bonus[i]+b.extra[i]
    const rolled='Die '+b.die[i]+(extra?' +'+extra:'')
    const text = stage==='land' ? s.circuit.log.filter(([j])=>j===i).map(([,t])=>t).slice(-2).join(' · ')||'Landed' :
      stage==='move' ? rolled+' · '+b.remaining[i]+' left' :
      stage==='roll' && b.rolled ? rolled : b.effects[i]||'Waiting for crew…'
    write(effect,text)
  }
  return !!options && chosen<0
}

function previewGames(s,device) {
  const navigation={
    touch:'Tap a space to inspect it · Swipe up for game rules',
    mouse:'Click a space to inspect it · Scroll for game rules',
    gamepad:'D-pad ← / → Inspect · ↑ / ↓ Scroll · B Back',
    keyboard:'← / → Inspect · ↑ / ↓ Scroll · Esc Back'
  }
  write($('mapHint'),navigation[device])
  const ballot=s.mode==='chart' && s.board.stage!=='land' && s.leg+1<s.lineup.length
  const rounds=ballot?s.lineup.slice(s.leg,s.leg+2):[s.round]
  $('chartGames').replaceChildren(...rounds.map((id,j)=>{
    const game=games[id]
    const entry=document.createElement('div')
    const title=document.createElement('h3')
    title.textContent=(ballot?'Option '+(j?'B':'A'):'Up next')+' · '+game.title
    const rule=document.createElement('p')
    rule.textContent=ruleFor(game)
    const controls=document.createElement('span')
    controls.textContent=s.local?[0,1].map(i=>'P'+(i+1)+' · '+sharedPrompt(game,i).replace('\n',' / ')).join('\n'):prompt(game,device)
    entry.append(title,rule,controls)
    return entry
  }))
}

function showMap(s,seat,pilots,device) {
  const c=s.circuit, b=s.board, p=s.players[seat]
  const panel=$('atlas')
  $('chartTitle').textContent=modes[s.mode][0]+' · Turn '+(s.leg+1)
  $('chartCopy').textContent='Buy cores for '+price(s)+' cr at the gold diamond. Most cores wins, then credits, then points.'+
    (s.mode==='flash'&&s.leg===0?' One core purchase per pilot this turn.':'')+
    (s.mode==='chart'?' Most steps earns a bonus core.':'')+(s.solo||s.local?'':' Online timers keep running.')
  const map=$('chartMap')
  const coords=({x,z})=>[184+x*16.7,119+z*16]
  const lines=[], symbols=[]
  const isShop=id=>stores.includes(id)&&s.leg+1<s.lineup.length
  const soldOut=id=>s.mode==='chart'&&c.stock[stores.indexOf(id)]===0
  nodes.forEach((n,id)=>{
    const [x,y]=coords(n)
    n.next.forEach((_,j)=>{
      const [u,v]=coords(nodes[exit(s,id,j)])
      const angle = Math.atan2(v-y,u-x)*180/Math.PI
      const color = gateOpen(s,id)?'#50ffdb':'#718ccb'
      lines.push('<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+color+'" stroke-width="4"/>',
        '<path d="M-3 -4L4 0L-3 4Z" transform="translate('+(x+u)/2+' '+(y+v)/2+') rotate('+angle+')" fill="white"/>')
    })
    const tile=kind(s,id)
    const [color,glyph]=faces[tile]
    const mark=id===c.core?'◆':id===c.drone?'P':c.traps.some(t=>t.id===id)?'!':isShop(id)&&!soldOut(id)?'$':glyph
    const fg=id===c.core?'#111839':['game','plain','theft','setback','battle'].includes(tile)?'white':'#111839'
    symbols.push('<g role="button" tabindex="0" aria-label="Spot '+id+' '+tileName(s,id)+'" transform="translate('+x+' '+y+')" data-spot="'+id+'"><circle r="11" fill="'+(id===c.core?'#ffcc27':color)+'" stroke="'+(id===p.node?'#fff':'#111839')+'" stroke-width="2"/><text y="5" text-anchor="middle" fill="'+fg+'">'+mark+'</text></g>')
  })
  map.innerHTML=lines.join('')+symbols.join('')
  function inspect(id) {
    const traps=c.traps.filter(t=>t.id===id).map(t=>pilots[t.owner]+' snare · ').join('')
    const names=s.players.flatMap((q,j)=>q.node===id&&(b.stage!=='drop'||b.votes[j]>=0)?[pilots[j]]:[])
    const stock=s.mode==='chart'?c.stock[stores.indexOf(id)]:null
    const shop=isShop(id)?
      (soldOut(id)?'Sold out':items[shopItem(s,id)][0]+' '+cost(s,id)+' cr'+(stock?' ×'+stock:''))+' · ':''
    const landmark=(id===c.core?'Core dock · ':id===c.drone?'Pip · ':'')+shop
    const steps=from=>{
      const d=from===id?0:distance(s,from,id)
      return Number.isFinite(d)?d+' steps':'Bypassed'
    }
    const range = b.stage==='drop' && b.votes[seat]<0 ?
      'A '+steps(2)+' / B '+steps(24) :
      id===p.node?'Here':steps(p.node)
    $('spotInfo').textContent='#'+id+' · '+range+' · '+traps+landmark+
      tileName(s,id)+' · '+mapText[kind(s,id)]+' '+names.join(', ')
    map.querySelector('.selected')?.classList.remove('selected')
    map.querySelector('[data-spot="'+id+'"]').classList.add('selected')
  }
  map.onclick=e=>{
    const spot=e.target.closest('[data-spot]')
    if (spot) inspect(Number(spot.dataset.spot))
  }
  map.onkeydown=e=>{
    const focused=e.target.closest('[data-spot]')
    if (focused && ['Enter',' '].includes(e.key)) {
      e.preventDefault()
      inspect(Number(focused.dataset.spot))
    }
  }
  inspect(c.core)
  previewGames(s,device)
  const list=$('chartList')
  list.replaceChildren()
  const line=(text,style='')=>{
    const row=document.createElement('div')
    row.textContent=text
    row.className=style
    list.append(row)
  }
  for (const row of standings(s)) line(row.seats.map(i=>pilots[i]).join(' + ')+'   '+row.cores+' ◆   '+row.credits+' cr   '+row.points+' pt','p'+row.seats[0])
  line('Initiative · '+b.order.map(i=>pilots[i]).join(' › '))
  line('Sun gate · '+zone(s)+' → '+regions[c.nextSun]+' next')
  if (c.flare) line('Crater flare · Orange region pays up to 8 cr this turn')
  line(c.carrier>=0 ? 'Pip · '+pilots[c.carrier]+' · '+(c.expires-s.leg+1)+' turns' : c.finder>=0?'Pip found by '+pilots[c.finder]:'Pass Pip to start a challenge.')
  for (const i of s.local?[0,1]:[seat]) {
    const player = s.players[i]
    line(pilots[i]+' · '+(player.gear.map(id=>items[id][0]+' ('+items[id][1]+')').join(', ')||'No gear')+(player.guard?' · Guard active':''))
  }
  for (const [i,text] of c.log) line(pilots[i]+' · '+text)
  panel.dataset.stage=b.stage
  panel.showModal()
  panel.scrollTop=0
}

export function mountBoard(pilots,press) {
  let mode='orbit', current, localSeat, currentDevice
  const shortLandscape=matchMedia('(orientation:landscape) and (max-height:385px) and (max-width:550px)')
  const narrow=matchMedia('(max-width:450px)')
  write($('modeName'),'Orbit · '+games.length+' turns')
  write($('tourGameCount'),games.length.toString())
  const rules=$('boardRules')
  const race=$('race')
  let lastRace=''
  function scores(s,seat) {
    const b=s.board
    const rows=standings(s)
    const values=rows.map(row=>{
      const names=row.seats.map(i=>pilots[i]).join(' + ')
      const moving=b.stage==='move' || b.stage==='roll' && b.rolled
      const rolls=moving ? row.seats.map(i=>b.die[i]+b.bonus[i]+b.extra[i]).join('/') : ''
      const info=rolls?'Die '+rolls:row.credits+' cr'
      return [row.seats[0],names,row.cores+'◆',info,row.seats.includes(seat)||s.local&&row.seats.includes(1)]
    })
    const key=values.join('|')
    if (lastRace===key) return
    lastRace=key
    race.replaceChildren(...values.map(([i,n,cores,info,mine])=>{
      const badge=document.createElement('span')
      badge.className='p'+i+(mine?' mine':'')
      const wallet=document.createElement('small')
      wallet.textContent=info
      badge.append(n+' '+cores,wallet)
      return badge
    }))
  }
  const tourHints={
    orbit:'Moving cores, duels and surprise awards',
    chart:'Vote on games · Limited shops · Core for most steps',
    pairs:'Pool scores · Finish a Tow together for +6 cr each'
  }
  for (const [id,[name]] of Object.entries(modes)) {
    const pick=document.createElement('button')
    const desc=document.createElement('small')
    desc.textContent=id==='flash'?'Five turns · Twin dice · One core purchase each on turn 1':
      games.length+' turns · '+tourHints[id]
    pick.append(name,desc)
    pick.onclick=()=>{
      mode=id
      write($('modeName'),name+' · '+(id==='flash'?5:games.length)+' turns')
      rules.close()
    }
    $('variants').append(pick)
  }
  $('openRules').onclick=()=>{
    for (const [j,button] of [...$('variants').children].entries()) button.setAttribute('aria-pressed',Object.keys(modes)[j]===mode)
    rules.showModal()
  }
  $('chartButton').onclick=()=>showMap(current,localSeat,pilots,currentDevice)
  for (const [slot,el] of [...document.querySelectorAll('.station')].entries()) {
    el.querySelector('.gear').onclick=()=>press(slot||localSeat)
  }
  return {
    get mode(){return mode},
    hide(){
      $('atlas').close()
      $('chartButton').hidden=true
    },
    draw(s,seat,device) {
      current=s
      localSeat=seat
      const b=s.board,c=s.circuit
      $('chartButton').hidden=false
      scores(s,seat)
      const pick=station(s,seat,0,pilots,device)
      if (s.local) station(s,1,1,pilots,device)
      const verb={touch:'Tap',mouse:'Click',keyboard:'Keys',gamepad:'Pad'}[device]
      const prompt={drop:'Drop zone',stop:(s.local?b.offers.slice(0,2).includes('core'):b.offers[seat]==='core')?'Core dock':'Supply stop',fork:'Route',vote:'Vote for a game',
        roll:b.rolled?'Dice in!':'Roll to move',move:'On the move',land:'Next · '+games[s.round].title}
      const choice = b.stage==='roll' && !s.local && !b.die[seat] && loadout(s.players[seat])[b.gear[seat]]
      if (choice?.item) prompt.roll = items[choice.item][1]
      const title=!s.local && !pick && ['drop','fork','vote','stop'].includes(b.stage)?'Waiting for crew…':
        prompt[b.stage]+(pick&&!s.local?' · '+verb+' A / B':'')
      const localOffer=b.offers[seat]
      const initiative=b.order.find(i=>b.offers[i]==='core')
      const contested=localOffer==='core' && b.offers.filter(v=>v==='core').length>1
      const task=contested?'Core · '+pilots[initiative]+' picks first':title
      write($('task'),task)
      // On short shared screens the task moves into the turn counter.
      // Leave room for long game titles between the sound and map buttons.
      const turn=$('turn')
      const compact=s.local && shortLandscape.matches
      const label=compact && narrow.matches?
        ({drop:'Drop zone',roll:b.rolled?'Dice in!':'Roll',move:'Moving',fork:'Route',stop:'Stop',vote:'Vote',land:'Up next'})[b.stage]:task
      if (s.local && turn.dataset.task!==label) turn.dataset.task=label
      const prefix=compact?'':modes[s.mode][0]+' · '
      write(turn,prefix+(s.leg+1)+'/'+s.lineup.length)
      write($('brief'),'◆ '+price(s)+' cr · Fuel '+s.fuel+'/'+s.fuelGoal+' · '+(s.launch?'Lap done':'Reach rocket'))
      const atlas=$('atlas')
      if (atlas.open && atlas.dataset.stage!==b.stage) atlas.close()
      if (atlas.open && device!==currentDevice) previewGames(s,device)
      currentDevice=device
      const rival=c.flare?'Crater −8 cr':c.carrier>=0?'Pip · '+pilots[c.carrier]:c.finder>=0?'Win Pip next game':c.drone>=0?'Find Pip':'Last roll'
      const goal=s.mode==='chart'?'Most steps +1 ◆':late(s)?'Final stretch · Sale!':b.stage==='drop'?'Buy cores at ◆':'Most cores wins'
      const hint=s.local?'+ / − to zoom · 0 to reset':device==='gamepad'?'LB / RB to zoom':
        device==='touch'?'Pinch to zoom · Tap a friend':'Scroll to zoom · Click a friend'
      write($('rewards'),b.stage==='drop'?goal+' · '+hint:goal+' · '+zone(s)+' gate · '+rival)
    }
  }
}
