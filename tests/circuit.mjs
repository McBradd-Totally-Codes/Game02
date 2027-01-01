import assert from 'node:assert/strict'
import { createParty, stepParty } from '../site/game.js'
import { games } from '../site/catalog.js'
import { standings, champions, gates, bypass, exit, forecast, price, shopItem, cost, pass, raid, settle, newTurn } from '../site/circuit.js'
import { board } from '../site/voyage.js'

const tick = (s,inputs=[]) => stepParty(s,inputs,1/60)
const choose = (...values) => values.map(choice => ({choice}))
function until(s,test,inputs=[],limit=1500) {
  for(let j=0;j<limit;j++) {
    if (test()) return
    tick(s,inputs)
  }
  assert.fail(s.mode + ' timed out at ' + s.phase + ' / ' + s.board.stage)
}
function room(mode='orbit') {
  const s=createParty(false,[],mode,4)
  s.seed=31
  tick(s,choose(0,1,0,1))
  return s
}
function move(s,nodes,steps=[1,1,1,1]) {
  s.players.forEach((p,i)=>{p.node=nodes[i]})
  Object.assign(s.board,{die:steps.slice(), remaining:steps.slice(), rolled:true, order:[1,0,2,3]})
  s.remaining=0
  tick(s)
}

{
  const s=room()
  move(s,[5,5,5,5],[2,1,1,1])
  until(s,()=>s.board.stage==='stop')
  assert.deepEqual(s.board.offers,['core','core','core','core'])
  tick(s,choose(0,0,0,1))
  assert.deepEqual(s.players.map(p=>p.cores),[0,1,0,0])
  assert.equal(s.players[1].credits,0)
  assert.equal(s.circuit.core,12)
  assert.equal(s.board.stage,'fork')
  tick(s,choose(0))
  until(s,()=>s.phase==='ready')
  assert.equal(s.players[0].node,7)
  assert.equal(s.players[1].node,6)
  assert.equal(s.fuel,1)
}
{
  const s=room()
  s.players[0].credits=price(s)-1
  move(s,[5,4,4,4])
  until(s,()=>s.phase==='ready')
  assert.equal(s.players[0].cores,0)
  assert.equal(s.circuit.core,6)
  assert.equal(s.circuit.finder,1)
  s.players.forEach(p=>{p.score=2})
  settle(s,false)
  assert.equal(s.circuit.carrier,1)
  assert.equal(s.circuit.expires,3)
  s.players[0].node=s.players[1].node
  pass(s,0)
  assert.equal(s.circuit.carrier,0)
  s.leg=4
  newTurn(s)
  assert.equal(s.circuit.carrier,-1)
}
{
  const s=room()
  s.players[0].credits=40
  s.circuit.carrier=0
  move(s,[5,2,2,2])
  until(s,()=>s.board.stage==='stop')
  tick(s,choose(0))
  assert.equal(s.players[0].cores,2)
  assert.equal(s.players[0].credits,6)
  assert.equal(s.circuit.core,12)
}
{
  const s=room('chart')
  s.players.forEach(p=>{p.gear=[]})
  move(s,[8,8,8,8])
  until(s,()=>s.board.stage==='stop')
  tick(s,choose(0,0,0,1))
  assert.deepEqual(s.players.map(p=>p.gear.length),[1,1,0,0])
  assert.equal(s.circuit.stock[0],0)
  assert.equal(s.players[0].gear[0],shopItem(s,9))
  assert.equal(s.players[0].credits,20-cost(s,9))
  assert.equal(s.board.stage,'vote')
  const original=s.lineup.slice()
  tick(s,choose(1,1,1,0))
  assert.equal(s.round,original[1])
  assert.equal(s.lineup[1],original[0])
  assert.equal(s.id,games[original[1]].id)
}
{
  const s=room()
  for(let j=0;j<4;j++) {
    s.circuit.sun=j
    assert.equal(exit(s,gates[j]),bypass[j])
    const route=forecast(s,[1,6,12,18][j],1,j ? 2 : 3)
    assert.deepEqual(route.path.slice(-2),[gates[j],bypass[j]])
    assert.equal(gates.filter(id=>forecast(s,id,0,1).path.length===1).length,4)
  }
  tick(s,[{alt:true}])
  tick(s,[{alt:true}])
  tick(s,Array(4).fill({action:true}))
  assert.equal(s.board.die[0],2)
  assert.deepEqual(s.players[0].gear,[])
  assert.deepEqual(s.players[1].gear,['dial'])
}
{
  const s=room('pairs')
  tick(s,[{alt:true}])
  tick(s,Array(4).fill({action:true}))
  assert.deepEqual(s.board.extra,[2,2,0,0])
  s.players[1].credits=999
  raid(s,0)
  assert.equal(s.players[1].credits,999)
  assert.deepEqual(champions(s),[0,1])
  s.players[2].cores=1
  assert.deepEqual(champions(s),[2,3])
}
{
  const s=room('flash')
  const p=s.players[0]
  assert.equal(s.lineup.length,5)
  assert.equal(p.cores,1)
  assert.equal(price(s),12)
  move(s,[21,21,24,24])
  until(s,()=>s.phase==='ready')
  assert.equal(s.circuit.bank,12)
  assert.equal(s.circuit.duel.length,2)
  p.score=3
  settle(s,false)
  assert.equal(s.circuit.bank,0)
  assert.equal(s.circuit.stake,10)
  assert.equal(s.circuit.duel[0],0)
  assert.ok(s.circuit.round[0]>=32)
}
{
  const s=room()
  s.circuit.sun=2
  s.players[0].guard=true
  move(s,[24,24,10,13])
  until(s,()=>s.phase==='ready')
  assert.deepEqual(s.players.map(p=>p.node),[25,2,11,14])
  assert.equal(s.players[0].guard,false)
  assert.equal(s.players[1].hits,1)
  assert.equal(s.circuit.nextSun,0)
  assert.equal(s.players[3].gear.length,2)
  s.leg=s.lineup.length-3
  board(s)
  assert.equal(s.players[1].credits,25)
}
for(const mode of ['orbit','chart','pairs','flash']) {
  for(const humans of [1,2,5,8]) {
    const s=createParty(humans===1,[],mode,humans)
    const input=Array.from({length:humans},(_,i)=>({choice:i%2,action:true}))
    s.local=humans===2
    s.seed=1337
    const count=mode==='flash'?5:games.length
    for(let n=0;n<count;n++) {
      const before=s.players.map(p=>p.miles)
      until(s,()=>s.phase==='play',input)
      assert.ok(s.players.every((p,i)=>p.miles===before[i]+s.board.arrived[i]))
      assert.equal(s.leg,n)
      until(s,()=>s.phase!=='play',input)
      assert.ok(s.players.every(p=>p.credits>=0&&p.gear.length<=3))
      if(n<count-1) until(s,()=>s.phase==='board')
    }
    assert.equal(s.phase,'final')
    assert.equal(s.done.filter(Boolean).length,count)
    assert.equal(new Set(s.lineup).size,count)
    assert.deepEqual(s.winners,champions(s))
    assert.deepEqual(JSON.parse(JSON.stringify(s)),s)
    if (mode==='chart') assert.equal(s.circuit.awards[0].stat,'miles')
    if (mode==='pairs') assert.equal(standings(s).length,s.players.length/2)
  }
}
console.log('Solar Circuit purchases, paths, challenge, gear, votes, duels, awards and 16 full voyages passed')
