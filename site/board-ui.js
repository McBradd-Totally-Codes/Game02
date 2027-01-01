import { games } from './catalog.js'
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
  setback:'Lose credits and slide back unless guarded.', fork:'Collect credits. Choose a route with steps left.',
  start:'Pass for a lap, 6 credits and 3 points.', boost:'Jump forward on landing.',
  sun:'Pass for 6 credits and a safe crossing.', switch:'Skip a region in the gate rotation.',
  cache:'Free item or credits if full or on the last turn.', theft:'Take up to 6 credits from a leader.',
  battle:'Everyone puts up to 3 credits in the pot for the next winner.'
}

export function stakes(s,pilots) {
  const c = s.circuit
  const parts = []
  if (c.finder >= 0) parts.push('Win Pip · ' + pilots[c.finder] + ' wins ties')
  if (c.duel.length) parts.push(c.duel.map(i => pilots[i]).join(' vs ') + ' · ' + (s.mode === 'flash' ? 10 : 5) + ' cr')
  if (c.bank) parts.push('Pot ' + c.bank + ' cr')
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
    row.append(seats.map(i => pilots[i]).join(' + ') + (bonus ? ' ★' : ''),value)
    return row
  }))
  if (final) {
    if (s.mode === 'pairs' && s.winners.length === 2) $('result').textContent = s.winners.map(i => pilots[i]).join(' + ') + ' win!'
    const prizes = c.awards.map(a => awards[a.stat] + ' · ' + (a.seats.length > 2 ? a.seats.length+' tied' : a.seats.map(i => pilots[i]).join(' & ')))
    return prizes.length ? 'Bonus ◆   ' + prizes.join('  /  ') : 'Most cores wins. Credits then points break ties.'
  }
  const details = []
  if (c.finder>=0) details.push(pilots[c.carrier]+' won Pip')
  if (c.duel.length) details.push(c.stake ? pilots[c.duel[0]]+' won '+c.stake+' cr' : 'Duel tied')
  if (c.sideWin>=0) details.push((c.sideWin?'Red':'Blue')+' side +3 cr')
  if (!details.length) details.push('Most cores wins · Credits break ties')
  if (s.players.some(p => p.bonus)) details.push('Winners roll +1')
  return details.join('  /  ')
}

function choices(s,i) {
  const b=s.board, p=s.players[i]
  if (b.stage==='drop') return [['Palm Bay','Pip · 4 to core'],['Reef Cut','Risk · 2 to core']]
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
      const name = j ? gateOpen(s,nodes[p.node].next[1]) ? 'Sun gate' : 'Shortcut' : 'Fuel trail'
      return [name,forecast(s,p.node,j,b.remaining[i]).detail]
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
  const distanceLeft=distance(s,p.node,s.circuit.core)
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

function showMap(s,seat,pilots) {
  const c=s.circuit, b=s.board, p=s.players[seat]
  const panel=$('atlas')
  $('chartTitle').textContent=modes[s.mode][0]+' · Turn '+(s.leg+1)
  $('chartCopy').textContent='Buy cores for '+price(s)+' cr at the gold diamond. Most cores wins, then credits, then points.'+
    (s.mode==='chart'?' Most steps earns a bonus core.':'')+(s.solo||s.local?'':' Online timers keep running.')
  const map=$('chartMap')
  const coords=({x,z})=>[184+x*16.7,119+z*16]
  const lines=[], symbols=[]
  nodes.forEach((n,id)=>{
    const [x,y]=coords(n)
    n.next.forEach((_,j)=>{
      const [u,v]=coords(nodes[exit(s,id,j)])
      lines.push('<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+(gateOpen(s,id)?'#50ffdb':'#718ccb')+'" stroke-width="4"/>')
    })
    const tile=kind(s,id)
    const [color,glyph]=faces[tile]
    const mark=id===c.core?'◆':id===c.drone?'P':stores.includes(id)?'$':glyph
    const fg=['game','plain','theft','setback','battle'].includes(tile)?'white':'#111839'
    symbols.push('<g transform="translate('+x+' '+y+')" data-spot="'+id+'"><circle r="11" fill="'+(id===c.core?'#ffcc27':color)+'" stroke="'+(id===p.node?'#fff':'#111839')+'" stroke-width="2"/><text y="5" text-anchor="middle" fill="'+fg+'">'+mark+'</text></g>')
  })
  map.innerHTML=lines.join('')+symbols.join('')
  function inspect(id) {
    const names=s.players.flatMap((q,j)=>q.node===id?[pilots[j]]:[])
    const shop=stores.includes(id)?items[shopItem(s,id)][0]+' '+cost(s,id)+' cr'+(s.mode==='chart'?' ×'+c.stock[stores.indexOf(id)]:'')+' · ':''
    const landmark=id===c.core?'Core dock · ':id===c.drone?'Pip · ':shop
    $('spotInfo').textContent='#'+id+' · '+(id===p.node?'Here':distance(s,p.node,id)+' steps')+' · '+landmark+
      tileName(s,id)+' · '+mapText[kind(s,id)]+' '+names.join(', ')
    map.querySelector('.selected')?.classList.remove('selected')
    map.querySelector('[data-spot="'+id+'"]').classList.add('selected')
  }
  map.onclick=e=>{
    const spot=e.target.closest('[data-spot]')
    if (spot) inspect(Number(spot.dataset.spot))
  }
  inspect(c.core)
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
  line(c.carrier>=0 ? 'Pip · '+pilots[c.carrier]+' · '+(c.expires-s.leg+1)+' turns' : c.finder>=0?'Pip found by '+pilots[c.finder]:'Pass Pip to start a challenge.')
  line('Gear · '+(p.gear.map(id=>items[id][0]).join(', ')||'Empty')+(p.guard?' · Guard active':''))
  for (const [i,text] of c.log) line(pilots[i]+' · '+text)
  panel.showModal()
  panel.scrollTop=0
}

export function mountBoard(pilots,press) {
  let mode='orbit', current, localSeat
  const rules=$('boardRules')
  for (const [id,[name,description]] of Object.entries(modes)) {
    const pick=document.createElement('button')
    const desc=document.createElement('small')
    desc.textContent=description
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
  $('chartButton').onclick=()=>showMap(current,localSeat,pilots)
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
      const pick=station(s,seat,0,pilots,device)
      if (s.local) station(s,1,1,pilots,device)
      const verb={touch:'Tap',mouse:'Click',keyboard:'Keys',gamepad:'Pad'}[device]
      const prompt={drop:'Drop zone',stop:b.offers.includes('core')?'Core dock':'Supply stop',fork:'Route',vote:'Vote for a game',
        roll:b.rolled?'Dice in!':'Roll to move',move:'On the move',land:'Next · '+games[s.round].title}
      const title=!s.local && !pick && ['drop','fork','vote','stop'].includes(b.stage)?'Waiting for crew…':
        prompt[b.stage]+(pick&&!s.local?' · '+verb+' A / B':'')
      write($('task'),title)
      write($('turn'),modes[s.mode][0]+' · '+(s.leg+1)+'/'+s.lineup.length)
      write($('brief'),'◆ '+price(s)+' cr · Fuel '+s.fuel+'/'+s.fuelGoal+' · '+(s.launch?'Lap done':'Reach rocket'))
      const rival=c.carrier>=0?'Pip · '+pilots[c.carrier]:c.finder>=0?'Win Pip next game':'Find Pip'
      const goal=s.mode==='chart'?'Most steps earns a core':late(s)?'Final stretch · Sale!':'Most cores wins'
      write($('rewards'),goal+' · '+zone(s)+' gate · '+rival)
    }
  }
}
