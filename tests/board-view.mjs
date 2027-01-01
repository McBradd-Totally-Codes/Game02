import assert from 'node:assert/strict'
import { createParty, stepParty } from '../site/game.js'
import { nodes } from '../site/planet.js'
import { distance, exit, gates, bypass } from '../site/circuit.js'
import { route, focusArea } from '../site/board-view.js'

const game=createParty(true)
stepParty(game,[{choice:0}],1/60)
const {board:b,circuit,players}=game
const pilot=players[0]
assert.equal(b.stage,'roll')
const views=[[1160,500,.705],[310,480,.82],[424,126,.705],[740,730,.82]]
function checkFit(s,seat,ids) {
  for(const [width,height,pitch] of views) {
    const lift=Math.sqrt(1-pitch*pitch)
    const {unit,x,y}=focusArea(s,seat,{width,height,pitch,lift})
    for(const id of ids){
      const n=nodes[id]
      const dx=Math.abs(n.x-x),dy=Math.abs(lift*n.y-pitch*n.z-y)
      assert.ok((dx+1)*unit<=width/2+.01 && (dy+.9)*unit<=height/2+.01,
        'cropped space '+id+' from '+s.players[seat].node+' at '+width)
    }
  }
}

for(const [sun,gate] of gates.entries()){
  circuit.sun=sun
  for(const [node] of nodes.entries()){
    pilot.node=node
    const pads=route(game,0)
    // Independently compare the display against the atlas shortest paths.
    nodes.forEach((_,id)=>{
      const d=distance(game,node,id)
      assert.equal(pads.get(id)?.step,d<=6?d:undefined)
    })
    checkFit(game,0,[node,...pads.keys()])
    if(node===gate) assert.equal(pads.get(bypass[sun]).step,1)
  }
}

pilot.node=2
circuit.sun=1
pilot.bonus=1
assert.ok([...route(game,0).values()].some(p=>p.step===7))
b.gear[0]=2
assert.deepEqual([...route(game,0).keys()],[3,4,5])
pilot.gear=['twin']
b.gear[0]=1
const twin=route(game,0)
checkFit(game,0,[2,...twin.keys()])
assert.ok(twin.size>12)
let end=new Set([2])
for(let j=0;j<13;j++) end=new Set([...end].flatMap(id=>nodes[id].next.map((_,i)=>exit(game,id,i))))
assert.deepEqual(new Set([...twin].filter(([,r])=>r.end).map(([i])=>i)),end)
game.mode='pairs'
game.local=true
players[1].node=16
pilot.gear=players[1].gear=['tow']
b.gear[1]=1
const both=[route(game,0),route(game,1)]
checkFit(game,0,[2,16,...both[0].keys(),...both[1].keys()])
assert.ok([...both[0].values()].some(p=>p.step===11))
game.local=false
b.rolled=true
players[1].node=6
b.remaining[1]=2
b.stage='fork'
assert.deepEqual([...route(game,1).keys()],[7,26,8,11])
b.choices[1]=1
assert.deepEqual([...route(game,1).keys()],[26,11])
b.stage='move'
b.to[1]=7
assert.deepEqual([...route(game,1).keys()],[7,8])
b.stage='land'
b.from[1]=5
players[1].node=5
b.to[1]=8
b.remaining[1]=0
checkFit(game,1,[5,8])
console.log('All 33 starts × four gates × four layouts, modifiers, shared routes, fork, movement and landing passed')
