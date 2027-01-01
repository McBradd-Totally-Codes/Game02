import { readyCrew } from './ready-crew.mjs'
import assert from 'node:assert/strict'
import { createParty, stepParty } from '../site/game.js'
import { games } from '../site/catalog.js'
import { familyFor } from '../site/challenges/index.js'
import { standings, champions, gates, bypass, exit, forecast, price, shopItem, cost, pass, raid, settle, newTurn } from '../site/circuit.js'
import { board } from '../site/voyage.js'

const tick = (s,inputs=[]) => stepParty(s,inputs,1/60)
const choose = (...values) => values.map(choice => ({choice}))
function until(s,test,inputs=[],limit=1500) {
  for(let j=0;j<limit;j++) {
    if (test()) return
    tick(s,inputs)
    if (s.phase==='brief') readyCrew(s)
  }
  assert.fail(s.mode + ' timed out at ' + s.phase + ' / ' + s.board.stage)
}
function room(mode='orbit') {
  const s=createParty(false,[],mode,4)
  s.seed=31
  tick(s,choose(0,1,0,1))
  return s
}
// Use the normal ten-credit winner payout for the duel and flare fixtures.
// A shuffled Dew Divers round would pay only for the three banked drops.
function standardPayout(s) {
  const stars=games.findIndex(g=>g.id==='stars')
  const previous=s.lineup.indexOf(stars)
  if (previous>=0) s.lineup[previous]=s.lineup[s.leg]
  s.lineup[s.leg]=s.round=stars
  s.id=games[stars].id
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
for (const activated of [[1],[0,1],[]]) {
  const s=room('pairs')
  s.circuit.secret=-1
  s.players.forEach((_,i)=>{ if (activated.includes(i)) s.board.gear[i]=1 })
  tick(s,Array(4).fill({action:true}))
  const extra=2*activated.length
  assert.deepEqual(s.board.extra,[extra,extra,0,0])
  // Pilot 0 jumps to pilot 1's bolt. The other pair also land together, without Tow.
  move(s,[9,12,2,2])
  until(s,()=>s.phase==='ready',choose(0,0,0,0))
  assert.deepEqual(s.players.map(p=>p.node),[13,13,3,3])
  const wallet=activated.length ? 26 : 20
  assert.deepEqual(s.players.map(p=>p.credits),[wallet,wallet,20,20])
  const bonus=s.circuit.log.filter(([,text])=>text==='Tow together +6 cr')
  assert.deepEqual(bonus.map(([i])=>i).sort(),activated.length ? [0,1] : [])
}
{
  const s=room('pairs')
  s.circuit.secret=-1
  s.players[2].guard=true
  tick(s,[{},{},{alt:true}])
  tick(s,Array(4).fill({action:true}))
  // Same slip, different destinations because only one pilot is guarded.
  move(s,[2,2,24,24])
  until(s,()=>s.phase==='ready')
  assert.deepEqual(s.players.map(p=>p.node),[3,3,25,2])
  assert.deepEqual(s.players.map(p=>p.credits),[20,20,20,17])
  s.leg++
  board(s)
  s.circuit.secret=-1
  move(s,[2,2,2,2])
  until(s,()=>s.phase==='ready')
  assert.deepEqual(s.players.map(p=>p.credits),[20,20,20,17])
}
for (const [mode,leg] of [['flash',0],['flash',1],['orbit',0]]) {
  const s=room(mode)
  if (leg) {
    s.leg=leg
    board(s)
  }
  const limited=mode==='flash' && leg===0
  s.circuit.sun=1
  s.players[0].credits=50
  // Buy at 6, then take the gate through 26 to contest 12 with another pilot.
  move(s,[5,8,2,2],[4,4,1,1])
  until(s,()=>s.board.stage==='stop')
  tick(s,choose(0,1))
  assert.equal(s.circuit.core,12)
  tick(s,choose(1))
  until(s,()=>s.board.stage==='stop')
  assert.deepEqual(s.board.offers,[limited?'':'core','core','',''])
  assert.equal(s.circuit.log.some(([i,text])=>i===0 && text.includes('One core per pilot')),limited)
  tick(s,choose(0,limited?0:1))
  assert.equal(s.circuit.core,16)
  const start=mode==='flash'?1:0
  assert.equal(s.players[0].cores,start+(limited?1:2))
  assert.equal(s.players[1].cores,start+(limited?1:0))
}
{
  const s=room('flash')
  standardPayout(s)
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
{
  const s=room()
  s.players[0].gear=['snare']
  tick(s,[{alt:true}])
  tick(s,Array(4).fill({action:true}))
  assert.deepEqual(s.circuit.traps,[{id:2,owner:0}])
  s.players[1].node=2
  pass(s,1)
  assert.equal(s.circuit.traps.length,0)
  assert.deepEqual(s.players.map(p=>p.credits),[25,15,20,20])
  s.players[1].guard=true
  s.players[1].cores=3
  raid(s,0)
  assert.equal(s.players[1].guard,false)
  assert.equal(s.players[1].credits,15)
}
{
  const s=room()
  s.leg=3
  standardPayout(s)
  board(s)
  assert.ok(s.circuit.flare)
  s.players[1].guard=true
  move(s,[13,13,2,2])
  until(s,()=>s.phase==='ready')
  assert.equal(s.circuit.bank,8)
  assert.equal(s.players[0].credits,12)
  assert.equal(s.players[1].guard,false)
  assert.equal(s.players[1].credits,20)
  s.players[0].score=3
  settle(s,false)
  assert.equal(s.circuit.paidPot,8)
  assert.equal(s.players[0].credits,30)
}
{
  const s=room('pairs')
  s.players[0].credits=1000
  s.players[3].cores=1
  assert.deepEqual(champions(s),[2,3])
  s.players[0].cores=1
  assert.deepEqual(champions(s),[0,1])
  s.players[0].credits=20
  assert.equal(champions(s).length,4)
  s.players[3].points=3
  assert.deepEqual(champions(s),[2,3])
}
{
  const s=room()
  s.local=true
  move(s,[5,5,5,5])
  until(s,()=>s.board.stage==='stop')
  for(let j=0;j<600;j++) tick(s)
  assert.equal(s.board.stage,'stop')
  assert.ok(s.players.every(p=>p.cores===0))
  s.local=false
  until(s,()=>s.phase==='ready')
  assert.equal(s.players[1].cores,1)
}
{
  for (const humans of [5,7]) {
    const s=createParty(false,[humans-1,humans],'pairs',humans)
    assert.equal(s.players.length,humans+1)
    assert.deepEqual(s.players.map(p=>p.badge),s.players.map((_,i)=>i>=humans-1))
  }
}
{
  const s=room()
  s.board.order=[1,0,2,3]
  Object.assign(s.players[0],{gear:['guard','twin'],guard:true,cores:1})
  s.players[1].gear=['magnet']
  tick(s,[{alt:true},{alt:true}])
  tick(s,Array(4).fill({action:true}))
  assert.equal(s.players[0].guard,false)
  assert.deepEqual(s.players[0].gear,['guard'])
  assert.ok(s.board.extra[0]>0)
}
{
  const s=room()
  tick(s,[{alt:true}])
  assert.equal(s.board.gear[0],1)
  until(s,()=>s.board.rolled)
  assert.deepEqual(s.players[0].gear,['dial'])
  assert.equal(s.board.gear[0],0)
}
{
  const s=room('chart')
  assert.equal(forecast(s,6,0,3,0).shop,false)
  s.players[0].gear=[]
  assert.equal(forecast(s,6,0,3,0).shop,true)
  s.circuit.stock[0]=0
  assert.equal(forecast(s,6,0,3).shop,false)
  s.leg=s.lineup.length-1
  assert.equal(forecast(s,12,0,3).shop,false)
}
{
  const s=room('pairs')
  s.circuit.traps=[{id:25,owner:1}]
  s.players[0].guard=true
  assert.equal(forecast(s,1,1,2,0).detail,'Guard')
  assert.match(forecast(s,1,1,2,2).detail,/Trap/)
}
{
  const s=room()
  s.humans=3
  s.players[3].gear=[]
  s.circuit.core=12
  move(s,[2,2,2,8],[1,1,1,4])
  until(s,()=>s.phase==='ready')
  assert.equal(s.players[3].cores,1)
  assert.equal(s.players[3].visits,0)
}
{
  const s=room()
  s.circuit.core=8
  move(s,[6,2,2,2],[2,1,1,1])
  until(s,()=>s.phase==='ready')
  assert.equal(s.players[0].cores,1)
}
for(const mode of ['orbit','chart','pairs','flash']) {
  for(let humans=1;humans<=8;humans++) {
    const s=createParty(humans===1,[],mode,humans)
    const input=Array.from({length:humans},(_,i)=>({choice:i%2,action:true}))
    s.local=humans===2
    s.seed=1337
    const count=mode==='flash'?5:games.length
    assert.equal(s.mode,mode)
    assert.equal(s.lineup.length,count)
    const fullGoal=Math.round((20+2*Math.max(0,humans-4))*games.length/11)
    assert.equal(s.fuelGoal,Math.ceil(fullGoal*count/games.length))
    const played=[]
    for(let n=0;n<count;n++) {
      const before=s.players.map(p=>p.miles)
      until(s,()=>s.phase==='play',input)
      assert.ok(s.players.every((p,i)=>p.miles===before[i]+s.board.arrived[i]))
      assert.equal(s.leg,n)
      // Charted votes can change the next game during the board phase.
      assert.equal(s.id,games[s.lineup[n]].id)
      assert.equal(s.done[s.round],false)
      played.push(s.round)
      const cores=s.players.map(p=>p.cores)
      const fuel=s.fuel
      until(s,()=>s.phase!=='play',input)
      assert.equal(s.fuel-fuel,s.lit[s.round]?2:0,s.id)
      if (familyFor(s.id)==='squads') {
        const teams=s.event.teams
        assert.equal(teams.length,Math.floor(s.players.length/2))
        assert.deepEqual(teams.flatMap(t=>t.seats),s.players.map((_,i)=>i))
        for(const [index,t] of teams.entries()) {
          const trio=index===teams.length-1 && s.players.length%2===1
          assert.equal(t.seats.length,trio?3:2)
          for(const seat of t.seats) {
            const pilot=s.players[seat]
            assert.equal(pilot.crew,index)
            assert.equal(pilot.score,pilot.helped?t.score:0,s.id)
          }
        }
      }
      assert.ok(s.players.every(p=>p.credits>=0&&p.gear.length<=3))
      assert.equal(s.done[s.round],true)
      if(n===count-1) {
        const awards=s.circuit.awards
        assert.equal(awards.length,mode==='flash'||mode==='chart'?1:2)
        assert.equal(new Set(awards.map(a=>a.stat)).size,awards.length)
        for(const {stat,seats} of awards) {
          const record=Math.max(...s.players.map(p=>p[stat]))
          assert.deepEqual(seats,s.players.flatMap((p,i)=>p[stat]===record?[i]:[]))
          for(const i of seats) cores[i]++
        }
      }
      assert.deepEqual(s.players.map(p=>p.cores),cores)
      if(n<count-1) until(s,()=>s.phase==='board')
    }
    assert.equal(s.phase,'final')
    assert.deepEqual(played,s.lineup)
    assert.deepEqual(s.done,games.map((_,i)=>played.includes(i)))
    assert.equal(s.done.filter(Boolean).length,count)
    assert.equal(new Set(s.lineup).size,count)
    assert.equal(s.launch,s.players.some(p=>p.laps>0))
    assert.equal(s.success,s.launch&&s.fuel>=s.fuelGoal)
    assert.deepEqual(s.winners,champions(s))
    assert.deepEqual(JSON.parse(JSON.stringify(s)),s)
    if (mode==='chart') assert.equal(s.circuit.awards[0].stat,'miles')
    if (mode==='pairs') {
      const pairs=standings(s)
      assert.equal(pairs.length,s.players.length/2)
      for(const pair of pairs) {
        const [a,b]=pair.seats
        assert.equal(a%2,0)
        assert.equal(b,a+1)
        for(const stat of ['cores','credits','points']) {
          assert.equal(pair[stat],s.players[a][stat]+s.players[b][stat])
        }
      }
    }
  }
}
console.log('Solar Circuit purchases, paths, challenge, gear, votes, duels and awards passed for 1–8 humans across all full tours and five-turn Flash')
