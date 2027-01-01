// All camera coordinates are in the orthographic image plane, Y up.
// Keep the camera local to a canvas. No view state is sent with the voyage.
import { nodes, drops } from './planet.js'
import { exit } from './circuit.js'
import { loadout } from './voyage.js'

const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi))
const mix = (a,b,t) => a+(b-a)*t

function range(s,i) {
  const p=s.players[i], b=s.board
  if (b.stage!=='roll'||b.rolled) return b.remaining[i]
  const option=loadout(p)[b.gear[i]]
  const bonus=b.die[i]?b.bonus[i]:p.bonus
  const partner=i^1
  const tow=s.mode==='pairs' && loadout(s.players[partner])[b.gear[partner]]?.item==='tow'
  const extra=option?.item==='twin'?6:option?.item==='tow'?2:0
  return (b.die[i]||option?.face||6)+bonus+extra+(tow?2:0)
}

// Walk each possible distance separately. Different branches can reach the
// same pad on different dice. Only the first edge is fixed during a step.
export function route(s,i) {
  const b=s.board, steps=range(s,i)
  const start=s.players[i].node
  let layer=new Set([start])
  const pads=new Map()
  for(let step=1;step<=steps;step++){
    const next=new Set()
    for(const id of layer){
      if(step===1 && b.stage==='move') next.add(b.to[i])
      else if(step===1 && b.stage==='fork' && b.choices[i]>=0) next.add(exit(s,id,b.choices[i]))
      else nodes[id].next.forEach((_,lane)=>next.add(exit(s,id,lane)))
    }
    for(const id of next){
      if(!pads.has(id)) pads.set(id,{step,end:false})
      if(step===steps) pads.get(id).end=true
    }
    layer=next
  }
  return pads
}

export function focusArea(s,seat,{pitch,lift,width,height}) {
  const b=s.board
  const seats=s.local?[0,1]:[seat]
  const routes=seats.map(i=>route(s,i))
  const pilots=[]
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
  function include(n,r=1.1,head=.97,foot=1) {
    const y=n.y*lift-n.z*pitch
    left=Math.min(left,n.x-r)
    right=Math.max(right,n.x+r)
    top=Math.max(top,y+head)
    bottom=Math.min(bottom,y-foot)
  }
  function spot(id,endpoint=false) {
    const head=id===s.circuit.core?lift*3.15+.42:endpoint?1.74:1
    include(nodes[id],1.13,head)
  }
  if(b.stage==='drop'){
    pilots.push({x:0,y:lift-.814*pitch})
    include({x:0,y:.15,z:.814},s.local?1.83:1.24,2.53)
    for(const id of drops) spot(id,true)
    spot(3)
    spot(25)
  }else{
    seats.forEach((i,j)=>{
      const id=s.players[i].node
      const start=nodes[id],end=nodes[b.to[i]]
      const f=b.stage==='move'||b.stage==='land'?b.progress[i]:0
      pilots.push({x:mix(start.x,end.x,f),y:mix((start.y+1)*lift-start.z*pitch,(end.y+1)*lift-end.z*pitch,f)})
      const crowd=s.players.filter(p=>p.node===id).length
      const pad=crowd>4?1.95:crowd>1?1.58:1.23
      const head=lift*2.55+(crowd>4?1.24:.81)
      include(nodes[id],pad,head,(id===0?1.22*pitch:0)+pad*.87)
      if(b.stage==='land'&&b.from[i]!==b.to[i]) {
        include(nodes[b.to[i]],1.45,head)
        include(nodes[id],1.45,head+1.4)
      }
      for(const [next,mark] of routes[j])spot(next,b.stage==='fork'&&mark.end)
    })
  }
  // Give short rolls a few neighbouring spaces for context and keep the
  // scale stable while a group splits. Very long Twin rolls can span islands.
  const unit=Math.min(width/Math.max(right-left,6.6),height/Math.max(top-bottom,5.35),145)
  const pilot={x:0,y:0}
  for(const p of pilots) { pilot.x+=p.x/pilots.length;pilot.y+=p.y/pilots.length }
  // Bias spare space toward the pilot and the interior of the planet.
  const x=clamp((left+right)*.38+pilot.x*.08,right-width/(2*unit),left+width/(2*unit))
  const y=clamp((top+bottom)*.39+pilot.y*.22,top-height/(2*unit),bottom+height/(2*unit))
  return {x,y,unit,routes,pilot}
}

export function boardCamera(canvas,residents) {
  const byId=id=>document.getElementById(id)
  const rail=byId('boardCamera'), greeting=byId('greeting')
  const plus=byId('zoomIn'), minus=byId('zoomOut'), reset=byId('follow')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const pointers=new Map()
  let current,viewport,time,phase,zoom,free,dragged,hello
  function clear(){
    current=phase=zoom=free=null
    cancel()
  }
  function cancel() {
    hello=null
    greeting.hidden=true
    pointers.clear()
    canvas.style.cursor=''
  }
  function active() {
    return current && !byId('party').hidden && !byId('board').hidden && !document.querySelector('dialog[open]')
  }
  function constrain(x,y,unit) {
    const {width,height,min}=viewport
    // At overview both axes centre exactly. Allow some overscan near shores.
    const travel=clamp((unit/min-1)*2.25,0,1)
    const dx=travel*Math.max(0,12.5-width/unit*.23)
    const dy=travel*Math.max(0,8-height/unit*.23)
    return {x:clamp(x,-dx,dx),y:clamp(y,-dy,dy),unit}
  }
  // Project the old point under the fingers onto their new midpoint.
  function adjust(factor,from,to=from){
    if(!active()) return
    const {cx,cy,min,max}=viewport
    const unit=clamp(current.unit*factor,min,max)
    const x=current.x+(from.x-cx)/current.unit-(to.x-cx)/unit
    const y=current.y-(from.y-cy)/current.unit+(to.y-cy)/unit
    zoom=unit/min
    current=constrain(x,y,unit)
    free=unit===min?null:current
  }
  function change(factor) {
    if(!active()) return
    const {cx,cy,min,max}=viewport
    if(free) adjust(factor,{x:cx,y:cy})
    else zoom=clamp((zoom??current.unit/min)*factor,1,max/min)
  }
  // A pointer click must not take Enter away from Gear on the next press.
  rail.addEventListener('click',e=>{
    if(e.detail) e.target.closest('button')?.blur()
  })
  plus.onclick=()=>change(1.3)
  minus.onclick=()=>change(1/1.3)
  reset.onclick=()=>{free=zoom=null}
  canvas.addEventListener('wheel',e=>{
    if(!active()) return
    e.preventDefault()
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)
    adjust(Math.exp(-clamp(delta,-200,200)*(e.ctrlKey?.009:.0024)),{x:e.clientX,y:e.clientY})
  },{passive:false})

  function gesture(){
    const [a,b]=pointers.values()
    if(!b) return {...a,d:1}
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  function pick(e){
    let nearest, distance=Infinity
    for(const resident of residents) {
      const v=resident.object.matrixWorld.elements
      const px=viewport.cx+(v[12]-current.x)*current.unit
      const py=viewport.cy-(v[13]*viewport.lift-v[14]*viewport.pitch-current.y)*current.unit
      const d=Math.hypot(e.clientX-px,e.clientY-py)
      if(d<Math.max(20,resident.radius*current.unit) && d<distance) {
        nearest=resident
        distance=d
      }
    }
    return nearest
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active() || e.button!==0 || pointers.size>=2)return
    dragged=pointers.size>0
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!active())return
    if(!pointers.has(e.pointerId)){
      if(!pointers.size && e.pointerType==='mouse')canvas.style.cursor=pick(e)?'pointer':''
      return
    }
    const from=gesture()
    if(!dragged && Math.hypot(e.clientX-from.x,e.clientY-from.y)<5)return
    dragged=true
    canvas.style.cursor='grabbing'
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const to=gesture()
    adjust(to.d/from.d,from,to)
  })
  function release(e){
    if(!pointers.delete(e.pointerId)) return
    if(e.type==='pointerup' && !dragged && active()){
      const friend=pick(e)
      if(friend){
        friend.greet()
        if(friend.name){
          greeting.textContent=friend.name+' ♥'
          hello={friend,start:time}
        }
      }
    }
    if(!pointers.size)canvas.style.cursor=''
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,release)
  // A new voyage can begin on the same drop screen as the last one.
  canvas.addEventListener('voyagestart',clear)
  window.addEventListener('blur',cancel)

  function frame(state,seat,{w,h,top,bottom,pitch,lift},t) {
    const bar=rail.getBoundingClientRect()
    const width=Math.max(80,bar.left-12), height=Math.max(80,bottom-top)
    const min=Math.min(width/25.6,height/17.7)
    const max=Math.max(min*2.6,Math.min(width/3.35,height/2.85,260))
    const cx=width/2+3,cy=top+height/2
    const resized=viewport&&(w!==viewport.w||h!==viewport.h)
    viewport={w,h,width,height,min,max,cx,cy,pitch,lift}
    const focus=focusArea(state,seat,viewport)
    const stage=state.board.stage
    if(resized||stage!==phase){
      cancel()
      free=null
    }
    const auto=zoom==null
    const manual=clamp((zoom??1)*min,min,max)
    const close=clamp((manual/focus.unit-1)*1.4,0,1)
    const target=free || (auto?focus:constrain(mix(focus.x,focus.pilot.x,close),mix(focus.y,focus.pilot.y,close),manual))
    const blend=!current||resized||reduced.matches||free?1:1-Math.exp(-Math.max(0,t-time)*9)
    const settled=current && Math.abs(current.unit-target.unit)<.001 &&
      Math.abs(current.x-target.x)+Math.abs(current.y-target.y)<.001
    current=settled||blend===1 ? target : {
      x:mix(current.x,target.x,blend),
      y:mix(current.y,target.y,blend),
      unit:mix(current.unit,target.unit,blend)
    }
    phase=stage
    time=t
    const {x,y,unit}=current
    if(hello){
      const age=t-hello.start
      const v=hello.friend.object.matrixWorld.elements
      const px=cx+(v[12]-x)*unit,py=cy-(v[13]*lift-v[14]*pitch-y)*unit
      greeting.hidden=age>1.4 || px<0 || px>w || py<top || py>bottom
      if(age>1.4)hello=null
      else {
        greeting.style.left=clamp(px,52,w-52)+'px'
        greeting.style.top=Math.max(top,py-1.05*unit-28-(reduced.matches?0:age*12))+'px'
      }
    }
    if(minus.disabled!==(target.unit<=min+.01)) minus.disabled=target.unit<=min+.01
    if(plus.disabled!==(target.unit>=max-.01)) plus.disabled=target.unit>=max-.01
    reset.classList.toggle('manual',!auto)
    return {unit,dieX:(bar.left+bar.width/2-cx)/unit+x,dieY:(cy-bar.top)/unit+y,left:x-cx/unit,top:y+cy/unit,ceiling:y+height/(2*unit),
      floor:y-height/(2*unit),routes:focus.routes}
  }
  return {frame,cancel}
}
