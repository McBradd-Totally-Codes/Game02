import { harbor } from './shipyard-world.js'
import { seed, reef, moth, pearl } from './lifelines.js'

const ink=0x152046,steel=0x416d97,teal=0x17878c
const foam=0xfff6df,gold=0xffd348,orange=0xff842b,red=0xff3953
const lime=0xa5e638,mint=0x52ffc8,ice=0x69eaff,pink=0xff80e1
const sides=[-1,1], tau=2*Math.PI
const deck=.03
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))

// Labels stay upright and circular even on a compressed deck.
function plate(base,{T}){
  const c=document.createElement('canvas')
  c.width=512
  c.height=96
  const pen=c.getContext('2d'),map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  tag.renderOrder=21
  base.add(tag)
  let last
  return (value,x,y,z,h,tint=foam)=>{
    tag.visible=!!value
    if(!value)return
    const w=Math.min(512,50+46*value.length)
    tag.position.set(x,y,z)
    tag.scale.set(h*w/96*base.scale.y/base.scale.x,h,1)
    const key=value+tint
    if(last===key)return
    last=key
    pen.clearRect(0,0,512,96)
    pen.beginPath()
    pen.roundRect(5,5,w-10,86,41)
    pen.fillStyle='#101939'
    pen.fill()
    pen.lineWidth=9
    pen.strokeStyle='#'+tint.toString(16).padStart(6,'0')
    pen.stroke()
    pen.font='bold 68px system-ui'
    pen.textAlign='center'
    pen.textBaseline='middle'
    pen.fillStyle='#fff9e6'
    pen.fillText(value,w/2,51,w-30)
    map.repeat.x=w/512
    map.needsUpdate=true
  }
}

function sprout({ball,disk},x,y,z,r){
  disk(ink,x,y,z,.8*r,.35*r)
  disk(orange,x,y+.27*r,z,.65*r,.55*r)
  disk(gold,x,y+.55*r,z,.76*r,.24*r)
  ball(0x26804e,x,y+.98*r,z,.13*r,.62*r,.13*r)
  for(const d of sides){
    ball(d>0?lime:mint,x+d*.49*r,y+(1.5+d*.14)*r,z,.39*r,.76*r,.34*r,-d*.9)
  }
}

// Bow, engine, enclosed cabin, recovery float and paired bumpers.
function cutter(parent,k,x,z,r,angle){
  const boat=k.group(parent,x,0,z)
  boat.rotation.y=angle
  boat.scale.setScalar(r)
  k.build(boat,({ball,box,disk,ring})=>{
    ball(ink,0,.03,0,.97,.32,1.48)
    ball(orange,0,.18,-.06,.93,.26,1.4)
    ball(foam,0,.25,-.1,.82,.22,1.29)
    box(teal,0,.5,.24,1.07,.49,1.06)
    box(ink,0,.72,.18,1.17,.11,1.14)
    box(gold,0,.81,.18,1.09,.13,1.06)
    box(foam,0,.9,.18,.64,.056,.18)
    box(foam,0,.9,.18,.18,.056,.64)
    box(ink,0,.19,1.35,.55,.52,.51)
    box(steel,0,.42,1.37,.47,.12,.44)
    ring(red,0,.47,-.83,.296,.096)
    for(const d of sides){
      box(foam,d*.286,.47,-.83,.185,.179,.18)
      box(foam,0,.47,-.83+d*.286,.18,.179,.185)
      for(const t of sides)ball(ink,d*.86,.22,t*.46,.128,.19,.249)
      disk(ink,d*.61,.6,.89,.029,.65)
      ball(d>0?mint:red,d*.61,.97,.89,.095)
    }
  })
  return boat
}

// All movement uses simulation X/Z. The waterline fits between the HUD
// and controls. A taller view gives the pilot rows more breathing room.
export function props(root,id,seats,k){
  const dock=harbor(root,id,k),base=k.group(root)
  const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const make={seedling:caravan,relayreef:relay,mothrun:roundup,chorus}[id]
  const badges=list(id==='chorus'?0:seats,i=>{
    const link=k.build(base,({box})=>box(k.hue[i],0,0,0,1,.032,.086),k.glow)
    const foot=glowRing(base,k,k.hue[i],.129,.043)
    return {link,foot,tag:plate(base,k)}
  })
  let scene
  return (s,t,seat,f)=>{
    if(motion?.matches)t=0
    dock(s,t,f)
    scene??=make(base,k,s)
    if(id==='chorus')return scene.draw(s,t,seat,f)
    const {width,depth,rise}=scene,h=f.ceiling-f.floor,mid=(f.ceiling+f.floor)/2
    const ratio=clamp((h*width/f.width-rise*f.lift)/depth,.48,1.35)
    const unit=Math.min(f.width/width,h/(depth*ratio+rise*f.lift)),px=unit*f.unit
    const sz=unit*ratio/f.pitch,back=(rise*f.lift*unit/2-mid)/f.pitch
    base.scale.set(unit,unit,sz)
    base.position.set(0,0,back)
    for(let i=0;i<seats;i++){
      f.pilots[i]={hidden:true}
      badges[i].tag(null)
      badges[i].foot.visible=badges[i].link.visible=false
    }
    f.pointer={sx:1/unit,sz:1/sz,x:0,z:(deck*unit*f.lift/f.pitch-back)/sz}
    const placed=[],bodies=[]
    const spread=id==='seedling'||id==='relayreef'
    const sideBound=id==='seedling'?seed.x+.18:5.45
    // Local pilots get first pick. Extra models at a crowded tip can
    // shift sideways, tethered to a marker on the real contact point.
    const ownSeat=i=>s.local?i<2:seat===i
    const priority=i=>ownSeat(i)?0:i===(s.event.gardener??s.event.carrier)?1:2
    const order=list(seats,i=>i).sort((a,b)=>priority(a)-priority(b))
    function pilot(i,size,mark='',tint=k.hue[i],y=deck){
      const p=s.players[i],own=ownSeat(i),{tag,link,foot}=badges[i]
      let center=p.x
      if(spread){
        const near=bodies.filter(a=>Math.abs(p.z-a.z)*ratio<(size+a.size)*.69)
        const gap=a=>.72*(size+a.size)
        const spots=[p.x,...near.flatMap(a=>[a.x-gap(a),a.x+gap(a)])]
        center=spots.sort((a,b)=>Math.abs(a-p.x)-Math.abs(b-p.x)).find(x=>
          Math.abs(x)<=sideBound&&near.every(a=>Math.abs(x-a.x)>=gap(a)-.001))??p.x
        bodies.push({x:center,z:p.z,size})
        link.visible=foot.visible=Math.abs(center-p.x)>.085
        if(link.visible){
          link.position.set((p.x+center)/2,.074,p.z)
          link.scale.x=Math.abs(center-p.x)
          foot.position.set(p.x,.074,p.z)
        }
      }
      const pose=f.pilots[i]={x:center*unit,y:y*unit,z:back+p.z*sz,ground:y*unit,
        scale:size*unit,depth:(spread?(own?2.1:1.55):own?.5:0)*unit,noMarker:true}
      const label=own?(s.local?'P'+(i+1):'You'):String(i+1)
      const text=label+mark
      const height=clamp((own?20:15)/px,size*.7,size*1.17)
      const half=(50+46*text.length)*height/192
      const left=clamp(center,-width/2+half,width/2-half)
      const top=y*f.lift+size*(1.35*f.lift+.84)+.52*height
      const level=top-p.z*ratio
      let x=left
      // Fan out helmet numbers while leaving feet and shadows anchored.
      const row=placed.filter(a=>Math.abs(a.level-level)<(height+a.height)*.5)
      const options=[left,...row.flatMap(a=>[a.x-a.half-half-.005,a.x+a.half+half+.005])]
      for(const next of options.sort((a,b)=>Math.abs(a-left)-Math.abs(b-left))){
        x=clamp(next,-width/2+half,width/2-half)
        if(placed.every(a=>Math.abs(a.x-x)>=half+a.half||Math.abs(a.level-level)>=(height+a.height)*.5))break
      }
      placed.push({x,half,level,height})
      tag(text,x,top/f.lift,p.z,height,tint)
      return pose
    }
    scene.draw(s,t,seat,f,pilot,px,order,placed)
  }
}

function glowRing(base,{build,glow},color,r,w=.04){
  return build(base,({ring})=>ring(color,0,0,0,r,w),glow)
}

// Honey beetles fly around the nest. The exact contact radius appears
// only while the beetle can land. Its path is visible during recovery.
function beetle(base,k){
  const {build,group,glow}=k
  const bug=group(base),body=group(bug,0,.23,0)
  const orbit=build(base,({add})=>{
    const dash=new k.T.BoxGeometry()
    for(let i=0;i<20;i++){
      const a=i*tau/20
      add(dash,gold,Math.sin(a),0,Math.cos(a),.147,.019,.034,0,a)
    }
  },glow)
  build(body,({ball,box})=>{
    ball(ink,0,0,0,.23,.2,.29)
    ball(orange,0,.036,-.075,.216,.19,.164)
    ball(red,0,.025,.16,.228,.204,.18)
    for(const d of sides){
      ball(foam,d*.09,.136,.289,.077)
      ball(ink,d*.09,.167,.329,.048)
      box(ink,d*.092,.203,.14,.033,.215,.03,0,0,-.36*d)
      ball(gold,d*.13,.314,.14,.05)
    }
  })
  const wings=sides.map(d=>{
    const wing=group(body,d*.13,.11,-.08)
    build(wing,({ball})=>ball(foam,d*.148,0,0,.195,.048,.135))
    return wing
  })
  const hit=glowRing(bug,k,red,seed.hit,.043)
  return (b,tick,t,done)=>{
    orbit.position.set(b.cx,.021,b.cz)
    orbit.scale.setScalar(b.r)
    bug.position.set(b.x,.06,b.z)
    body.rotation.y=-(b.phase+b.speed*tick/60)+(b.speed<0?Math.PI:0)
    hit.visible=!done&&tick>=120&&tick>=b.rest&&tick<seed.close
    body.scale.setScalar(hit.visible?1:.66)
    wings.forEach((wing,i)=>wing.rotation.z=sides[i]*(.48+.39*Math.sin(27*t)))
  }
}

function caravan(base,k,s){
  const {build,group,glow}=k
  const {x,z,home}=seed
  // Three mangrove roots support the reed walkway. Flat top planks
  // make both flanking detours visible to the very edge of the deck.
  build(base,({box,ball,add})=>{
    box(ink,0,-.27,0,2*x+.66,.39,2*z+.71)
    box(0x5d3a49,0,-.14,0,2*x+.5,.23,2*z+.43)
    for(let i=-12;i<=12;i++){
      box(i%2?0x218a76:0x279379,i*.417,-.078,0,.411,.156,2*z+.14)
    }
    for(const a of s.event.roots)for(const d of sides){
      add(new k.T.TorusGeometry(1.17,.15,7,20,Math.PI),0xb2693c,a,d>0?-1.11:-.72,d*(z+.2),1,1,1)
      for(const side of sides){
        ball(side<0?0x298042:0x62be58,a+side*.39,d>0?-.12:.24,d*(z+.32),.428,.165,.176,side*.52)
        ball(gold,a+side*.22,d>0?-.04:.35,d*(z+.34),.094)
      }
    }
    for(const d of sides){
      box(mint,0,.008,d*z,x*2-.1,.017,.049)
      for(const a of [1.4,3.94])for(const side of sides)
        box(0x90db9a,a,.014,d*1.69+side*.104,.269,.024,.075,0,side*.74)
    }
    box(0x8fde51,(x+home)/2,.004,0,x-home,.018,2*z)
    for(const d of sides){
      box(ink,home,.344,d*2.15,.36,.79,.34)
      box(orange,home,.55,d*2.15,.38,.25,.36)
    }
  })
  const barriers=s.event.gaps.map((_,i)=>{
    const root=s.event.roots[i],w=2*seed.thorn
    const arrow=build(base,({box})=>{
      for(const d of sides)box(mint,0,0,d*.146,.415,.037,.088,0,d*.82)
    },glow)
    const hedge=sides.map(()=>build(base,({box,add})=>{
      box(ink,0,.098,0,w,.199,1)
      box(red,0,.174,0,w,.075,1)
      const thorn=new k.T.ConeGeometry(1,1,5)
      for(let j=-3;j<=3;j++)add(thorn,gold,0,.293,j*.136,.111,.196,.049)
    }))
    return gap=>{
      arrow.position.set(root,.082,gap)
      // The same world survives Replay, when the route can flip.
      sides.forEach((d,j)=>{
        const edge=gap+d*seed.gap
        const length=z-d*edge
        hedge[j].visible=length>0
        hedge[j].position.set(root,0,(edge+d*z)/2)
        hedge[j].scale.z=length
      })
    }
  })
  const gate=build(base,({box})=>{
    box(ink,0,0,0,.168,.19,z*2)
    for(let j=-6;j<=6;j++)box(gold,0,.015,j*.3,.18,.2,.16)
  })
  gate.position.set(seed.gate,.13,0)
  const light=build(base,({box})=>box(mint,home,.029,0,.117,.033,z*2),glow)
  const status=plate(base,k)
  const bugs=s.event.bugs.map(()=>beetle(base,k))
  const cargo=group(base)
  build(cargo,pieces=>sprout(pieces,0,0,0,.261))
  const crew=s.players.map(()=>{
    const bind=group(base)
    build(bind,({ring,ball})=>{
      for(let n=0;n<3;n++)ring(n%2?red:gold,0,.085+n*.12,0,.378-.036*n,.056)
      ball(orange,.19,.278,.255,.11,.18,.12)
    },glow)
    const reach=glowRing(base,k,gold,seed.reach)
    const meter=build(base,({box})=>box(red,0,0,0,.89,.052,.117),glow)
    const rope=build(base,({box})=>box(mint,0,0,0,.097,.059,1),glow)
    return {bind,reach,meter,rope}
  })
  return {width:11.9,depth:5.54,rise:2.59,draw(s,t,seat,f,pilot,px,order){
    const e=s.event,done=e.decided!=null,tick=e.decided??e.tick
    const open=tick>=seed.open&&tick<seed.close
    const g=s.players[e.gardener]
    gate.visible=!open
    light.visible=open
    const result=g.lost?'Lost':open?'Home':e.tick>=seed.close?'Shut':Math.ceil((seed.open-e.tick)/60)+'s'
    status(result,home,1.98,-2.54,clamp(18/px,.33,.56),g.lost?red:open?mint:gold)
    barriers.forEach((draw,j)=>draw(e.gaps[j]))
    bugs.forEach((draw,i)=>draw(e.bugs[i],tick,done?0:t,done))
    cargo.visible=!g.lost
    order.forEach(i=>{
      const p=s.players[i]
      const {bind,reach,meter,rope}=crew[i]
      const caught=p.bound!=null
      bind.visible=caught
      reach.visible=meter.visible=caught&&!done
      rope.visible=p.target!==-1&&(s.local?i<2:seat===i)
      if(p.lost)return
      if(caught){
        bind.position.set(p.x,.043,p.z)
        reach.position.set(p.x,.045,p.z)
        const remaining=clamp(1-(tick-p.bound)/seed.bind)
        meter.scale.x=remaining
        meter.position.set(p.x,.083,p.z+.45)
      }
      if(rope.visible){
        const q=s.players[p.target],dx=q.x-p.x,dz=q.z-p.z
        rope.position.set(p.x+dx/2,.14,p.z+dz/2)
        rope.scale.z=Math.hypot(dx,dz)
        rope.rotation.y=Math.atan2(dx,dz)
      }
      const mark=caught?'!':p.home&&!g.lost?' ✓':p.target!==-1?'+':''
      const own=s.local?i<2:seat===i
      const pose=pilot(i,own?.412:.319,mark,caught?red:p.home?mint:i===e.gardener?lime:k.hue[i])
      if(i===e.gardener)cargo.position.set(pose.x/base.scale.x-.45,.58,p.z+.17)
      pose.stroke=caught?.85:p.shield>1?.99:0
    })
  }}
}

// Three reef crabs telegraph rushes with scalloped ripples. The target
// reticle and leading claws share the host's horizontal contact plane.
function crab(parent,k){
  const {build,group,glow}=k
  const body=group(parent)
  build(body,({ball,box})=>{
    ball(ink,0,.18,0,.316,.193,.26)
    ball(red,0,.218,0,.305,.192,.242)
    for(const d of sides){
      for(let j=-1;j<=1;j++)
        box(orange,d*.244,.12,j*.154,.27,.098,.093,0,d*j*-.36,-d*.52)
      ball(foam,d*.119,.383,.09,.097)
      ball(ink,d*.119,.412,.159,.058)
      ball(red,d*.289,.235,.182,.131,.12,.144)
      for(const a of sides)ball(orange,d*.293+a*.064,.258,.278,.049,.073,.089)
    }
  })
  const hit=glowRing(body,k,red,reef.hit,.044)
  const tip=glowRing(parent,k,orange,reef.hit,.028)
  const trail=group(parent)
  build(trail,({box})=>{
    for(let i=0;i<8;i++)for(const d of sides)
      box(gold,d*.079,0,(i+.5)/8,.18,.024,.015,0,d*.055)
  },glow)
  return (h,e)=>{
    const {aim,x,z}=h,dx=aim.x-x,dz=aim.z-z
    body.position.set(x,.065,z)
    body.rotation.y=Math.atan2(dx,dz)
    hit.visible=e.tick>=h.launch&&e.tick<=h.end
    trail.visible=tip.visible=e.tick<h.end
    tip.position.set(aim.x,.064,aim.z)
    trail.position.set(x,.047,z)
    trail.rotation.y=body.rotation.y
    trail.scale.z=Math.max(.01,Math.hypot(dx,dz))
  }
}

function relay(base,k,s){
  const {build,group,glow}=k,{rocks,pump}=s.event
  build(base,({box,ball,disk})=>{
    rocks.forEach((x,i)=>{
      box(ink,x,-.364,0,2*reef.half+.19,.59,reef.z*2+.22)
      box(i?0x9c5570:0x91543b,x,-.224,0,2*reef.half+.09,.368,reef.z*2+.1)
      box(i?0xffba75:0xe98540,x,-.092,0,2*reef.half,.184,reef.z*2)
      box(i?0x3e938d:0xa66a45,x,-.034,0,2*reef.half-.16,.08,reef.z*2-.17)
      for(const side of sides){
        for(let j=0;j<5;j++)
          box(foam,x+side*(reef.half-.037),.01,.33-j*.233,.065,.035,.138)
        for(let j=0;j<3;j++){
          const cx=x+side*.54+.132*j,cz=-2.085-.05*Math.sin(j)
          ball(j===1?pink:orange,cx,-.021,cz,.117,.196+.062*j,.131,side*.21)
        }
      }
      if(!i)return
      const gap=rocks[i]-rocks[i-1]-2*reef.half,center=x-reef.half-gap/2
      box(ink,center,-.14,reef.path,gap+.2,.25,reef.width*2)
      for(let j=-2;j<=2;j++)
        box(j%2?0xe59d60:0xffbf75,center+gap*j/5,-.033,reef.path,gap*.184,.066,2*reef.width)
    })
    disk(ink,pump.x,.019,pump.z,reef.pump,.087)
    disk(teal,pump.x,.067,pump.z,reef.pump-.1,.05)
    box(ink,5.49,.11,-.48,.184,.261,1.13)
    disk(ink,5.37,.36,-.89,.28,.802)
    disk(orange,5.37,.48,-.89,.285,.308)
    box(foam,5.37,.796,-.89,.75,.14,.19)
  })
  const port=glowRing(base,k,mint,reef.pump,.058)
  port.position.set(pump.x,.111,pump.z)
  const token=group(base),dial=group(token)
  build(dial,({ball,box,add})=>{
    const rim=new k.T.TorusGeometry(.24,.055,6,28)
    ball(ink,0,0,0,.291,.291,.164)
    ball(foam,0,0,.074,.223,.224,.113)
    add(rim,gold,0,0,.099,1,1,1)
    box(red,.035,.047,.187,.051,.216,.045,0,0,-.599)
    box(gold,0,.3,0,.144,.129,.088)
    ball(ink,0,0,.195,.046)
  })
  const crabs=s.event.hunters.map(()=>crab(base,k))
  const aim=glowRing(base,k,ice,reef.catch,.054)
  const shadow=glowRing(base,k,ink,.2,.069)
  const guide=group(base)
  build(guide,({ball})=>{
    for(let j=1;j<12;j++){
      const a=j/12
      ball(j%2?mint:foam,0,.35+reef.height*Math.sin(a*Math.PI),a,.076,.076,.034)
    }
  },glow)
  // A dotted throw envelope becomes a full landing ring as soon as a
  // receiver is selectable. Holding an empty direction spends nothing.
  const arc=build(base,({add})=>{
    const dash=new k.T.BoxGeometry()
    for(let j=-7;j<=7;j++){
      const a=j*reef.angle/7
      add(dash,ice,reef.reach*Math.sin(a),0,reef.reach*Math.cos(a),.102,.021,.051,0,a)
    }
  },glow)
  const pip=plate(base,k)
  return {width:12.36,depth:5.72,rise:2.96,draw(s,t,seat,f,pilot,px,order,labels){
    const e=s.event,{gauge:g,flight}=e
    crabs.forEach((draw,j)=>draw(e.hunters[j],e))
    const from=flight?{x:flight.fromX,z:flight.fromZ}:s.players[e.carrier]
    const to=flight||s.players[e.target]
    const playing=!e.stolen&&!e.delivered
    arc.visible=playing&&!flight&&!!from&&!to&&from.bank!==3
    if(arc.visible){
      arc.position.set(from.x,.058,from.z)
      arc.rotation.y=from.angle
    }
    guide.visible=!!(playing&&from&&to)
    if(guide.visible){
      guide.position.set(from.x,0,from.z)
      guide.rotation.y=Math.atan2(to.x-from.x,to.z-from.z)
      guide.scale.z=Math.hypot(to.x-from.x,to.z-from.z)
    }
    aim.visible=playing&&(!!to||!from)
    if(aim.visible){
      aim.position.set((to||g).x,.092,(to||g).z)
      aim.scale.setScalar(to?1:reef.pickup/reef.catch)
    }
    shadow.position.set(g.x,.079,g.z)
    shadow.visible=!!flight
    port.visible=!e.stolen
    const verdict=e.delivered?'Pumped!':e.stolen?'Stolen':!from?'Pick up':''
    pip(verdict,clamp(g.x,-4.59,4.59),2.31,-2.58,clamp(18/px,.34,.56),e.stolen?red:mint)
    order.forEach(i=>{
      const carry=e.carrier===i,catching=(flight?.to??e.target)===i
      const own=s.local?i<2:seat===i
      const pose=pilot(i,own||carry?.476:.362,carry?' ◆':catching?' ↓':'',carry?gold:catching?mint:k.hue[i])
      pose.stroke=carry||catching?.92:0
    })
    // Keep the carried dial beside a glove. Release and recovery use
    // the simulation position and the exact arc, even on a stretched deck.
    const unit=base.scale.x,aspect=unit/base.scale.z
    let x=g.x
    if(e.carrier>=0){
      const center=f.pilots[e.carrier].x/unit
      const bank=e.rocks[from.bank],side=center<bank?1:-1
      const hands=[center+side*.647,center-side*.647].filter(v=>Math.abs(v)<5.84)
      const level=.35*f.lift-g.z*f.pitch/aspect
      const room=v=>Math.min(.82,...f.pilots.map((p,i)=>i===e.carrier?Infinity:
        Math.hypot(v-p.x/unit,(s.players[i].z-g.z)*f.pitch/aspect)),
        ...labels.map(a=>Math.hypot(Math.max(0,Math.abs(v-a.x)-a.half),
          Math.max(0,Math.abs(level-a.level)-a.height/2))+.31))
      x=hands.sort((a,b)=>room(b)-room(a))[0]
    }
    token.position.set(x,.35+g.y+2.95*f.pitch,g.z+2.95*f.lift*aspect)
    token.scale.z=aspect
    dial.rotation.x=-Math.asin(f.pitch)
  }}
}

function glass(k,alpha){
  return new k.T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:alpha,
    depthWrite:false,side:k.T.DoubleSide})
}

function roundup(base,k){
  const {group,build,glow}=k
  const {x,z,touch,block}=moth
  build(base,({box})=>{
    box(ink,0,-.244,0,2*x+.68,.368,2*z+.68)
    box(0x6673bb,0,-.106,0,2*x+.6,.151,2*z+.6)
    box(0x315083,0,-.066,0,2*x+.2,.132,2*z+.2)
    for(const d of sides){
      box(ice,0,.007,d*z,2*x,.016,.036)
      box(ice,d*x,.007,0,.036,.016,2*z)
      for(let i=-6;i<=6;i++)
        box(0x84bed4,i*.49,.015,d*(z+.183),.224,.028,.07)
      for(let i=-5;i<=5;i++)box(0x527095,i*.53,.005,d*1.31,.177,.015,.041)
    }
  })
  const hulls=sides.map(d=>{
    const pad=group(base)
    build(pad,({disk,ring})=>{
      disk(ink,0,.045,0,1,.09)
      disk(teal,0,.092,0,.91,.06)
      ring(foam,0,.081,0,.96,.041)
    })
    cutter(pad,k,0,0,.61,-d*.374)
    return pad
  })
  const spot=group(base)
  const fan=group(spot)
  build(fan,({add})=>{
    add(new k.T.CircleGeometry(block,24,-Math.PI/2-moth.fan,2*moth.fan),gold,0,.012,0,1,1,1,-Math.PI/2)
  },glass(k,.32))
  build(fan,({box})=>{
    for(const d of sides){
      box(gold,d*Math.sin(moth.fan)*block*.5,.023,Math.cos(moth.fan)*block*.5,
        .034,.019,block,0,d*moth.fan)
      box(foam,d*.116,.041,.953,.075,.027,.337,0,-d*.79)
    }
  },glow)
  const radii=build(spot,({ring,add})=>{
    ring(mint,0,.028,0,touch,.026)
    const dash=new k.T.BoxGeometry()
    for(let i=0;i<24;i++){
      const a=tau*i/24
      add(dash,ice,block*Math.sin(a),.027,block*Math.cos(a),.14,.019,.027,0,a)
    }
  },glow)
  const insect=group(spot,0,.282,0)
  build(insect,({ball,box})=>{
    ball(ink,0,0,-.052,.112,.118,.243)
    ball(foam,0,.026,.116,.132)
    for(const d of sides){
      box(gold,d*.084,.059,.235,.029,.026,.217,0,d*.45)
      ball(gold,d*.139,.059,.328,.046)
      ball(ink,d*.048,.119,.178,.033)
    }
  })
  const wings=sides.map(d=>{
    const wing=group(insect)
    build(wing,({ball})=>{
      ball(pink,d*.188,0,-.133,.159,.051,.148)
      ball(orange,d*.231,0,.085,.223,.064,.181)
      ball(gold,d*.213,.039,.085,.179,.05,.157)
      ball(foam,d*.259,.069,.084,.073,.039,.074)
      ball(ink,d*.255,.095,.084,.039,.026,.041)
    },glow)
    return wing
  })
  const jar=group(spot)
  build(jar,({disk,ring})=>{
    disk(ink,0,.015,0,.449,.093)
    ring(mint,0,.094,0,.417,.044)
    ring(gold,0,.617,0,.351,.049)
  })
  build(jar,({ball})=>ball(ice,0,.309,0,.417,.381,.417),glass(k,.22))
  const result=plate(base,k)
  return {width:7.91,depth:5.52,rise:2.67,draw(s,t,seat,f,pilot,px){
    const team=s.event.teams[s.players[seat].crew],m=team.moth
    hulls.forEach((pad,i)=>{
      const hull=team.hulls[i]
      pad.position.set(hull.x,0,hull.z)
      pad.scale.setScalar(hull.r)
    })
    const caught=team.finish!=null
    spot.position.set(m.x,.038,m.z)
    fan.rotation.y=m.fan
    radii.visible=fan.visible=!caught
    insect.rotation.y=m.angle
    jar.visible=caught
    wings.forEach((wing,i)=>wing.rotation.z=sides[i]*(caught||m.fold?1.24:.33+.29*Math.sin(19*t)))
    result(caught?'Caught!':'',0,1.21,-2.27,clamp(22/px,.36,.58),mint)
    for(const i of team.seats){
      const p=s.players[i],d=Math.hypot(p.x-m.x,p.z-m.z)
      const pose=pilot(i,.419,caught&&p.helped?' ✓':'',d<=touch?mint:k.hue[i])
      pose.stroke=clamp((block-d)/(block-touch))
    }
  }}
}

// Face the chamber toward the lens so changing the playfield aspect never
// shifts a pearl across the marked band. One tick always moves one division.
function chorus(base,k,s){
  const {build,group,glow,T}=k
  const n=s.players.length,spacing=Math.min(1.6,9/n)
  const step=.14,band=pearl.band*step
  const size=10.35,height=6.48
  const chamber=base
  build(chamber,({box,add,ball})=>{
    box(ink,0,-2.92,-.1,9.77,.46,.87)
    box(steel,0,-2.87,.14,9.61,.254,.65)
    box(ink,0,-.274,-.41,9.57,.272,.62)
    box(orange,0,-.172,-.26,9.37,.153,.56)
    box(ink,0,1.14,-.67,9.36,2.52,.57)
    box(0x155886,0,1.14,-.58,9.22,2.32,.48)
    box(0x18769a,0,1.09,-.45,8.94,2.05,.23)
    for(const d of sides){
      box(ink,4.61*d,1.064,-.18,.42,2.71,.83)
      for(let j=0;j<3;j++)box(j===1?gold:steel,d*4.61,j+.08,.071,.47,.472,.52)
      box(foam,d*4.61,1.48,.064,.47,.074,.54)
      box(ink,d*band,1.11,-.176,.16,2.45,.28)
      box(gold,d*band,1.11,-.125,.093,2.42,.27)
      add(new T.ConeGeometry(.18,.24,3),gold,d*band,2.08,.05,1,1,1,0,0,Math.PI)
      add(new T.ConeGeometry(.18,.24,3),gold,d*band,.125,.05,1,1,1)
      for(let i=0;i<5;i++){
        ball(0x52bad2,d*(1.28+.67*i),.33+1.61*(i%2),-.288,.049+.013*(i%3))
      }
    }
    box(ink,0,2.398,-.32,9.66,.327,.67)
    box(teal,0,2.436,-.136,9.51,.19,.482)
  })
  build(chamber,({box})=>{
    box(mint,0,1.1,-.18,2*band,2.3,.036)
    box(ice,0,1.13,.54,8.85,2.27,.042)
  },glass(k,.14))
  build(chamber,({box})=>{
    for(let j=-30;j<=30;j++)box(ice,j*step,.101,-.275,.034,j%5?.094:.186,.048)
    box(mint,0,.01,.059,2*band,.07,.094)
    box(mint,0,2.256,.059,2*band,.07,.094)
  },glow)
  const puff=group(chamber,0,.115,.517)
  build(puff,({ball,box})=>{
    for(const d of sides){
      box(foam,d*.146,.31,0,.114,.461,.077,0,0,.753*d)
      for(let j=0;j<3;j++)ball(ice,d*(.26+j*.076),.49+.35*j,0,.093-.014*j)
    }
  },glow)
  const token=plate(chamber,k),wave=plate(chamber,k),preview=plate(chamber,k)
  const ruler=build(chamber,({box})=>{
    box(ink,0,2.88,-.252,4.62,.54,.51)
    box(steel,0,2.88,.03,4.37,.067,.058)
    for(let j=-5;j<=5;j++)box(ice,j*.412,2.726,.026,.037,.08,.067)
  })
  const beads=list(s.event.shoal.length,j=>{
    const bead=group(chamber)
    build(bead,({ball})=>{
      ball(0xffa3e7,0,0,0,.264)
      ball(foam,-.015,.028,.026,.242)
      ball(0xffffff,-.095,.131,.208,.062)
    })
    const ribs=build(bead,({add})=>{
      for(const d of sides)
        add(new T.TorusGeometry(.253,.04,6,24),orange,d*.082,0,0,1,1,1,0,Math.PI/2)
    })
    const next=build(chamber,({ball})=>ball(gold,0,0,0,.076),glow)
    return (e,tick,stretch)=>{
      const p=e.shoal[j],q=e.next?.[j]
      const x=(tick-p.tick)*step
      bead.visible=Math.abs(x)<4.33
      bead.scale.x=1/stretch
      ribs.visible=p.value===2
      bead.position.set(x,1.1+[0,.386,-.29,.386][j],.038)
      next.visible=!!q
      if(q)next.position.set((q.tick/pearl.live-.5)*4.12,2.904+(q.value-1)*.086,.089)
    }
  })
  const pistons=s.players.map((_,i)=>{
    const ram=group(chamber),cap=group(ram)
    build(ram,({box})=>{
      box(ink,0,-2.68,0,1.062,.774,.82)
      box(k.hue[i],0,-2.56,.042,.94,.46,.87)
      box(steel,0,-2.257,.015,.83,.154,.788)
    })
    build(cap,({box})=>{
      box(foam,0,-2.493,.03,.616,.993,.53)
      box(ink,0,-2.01,.084,1.051,.153,.951)
      box(k.hue[i],0,-1.962,.071,.968,.134,.92)
    })
    const signal=build(ram,({box})=>{
      for(const d of sides)box(mint,d*.126,-.554,.07,.108,.381,.063,0,0,d*.79)
    },glow)
    return {ram,cap,signal,tag:plate(chamber,k)}
  })
  return {draw(s,t,seat,f){
    const {wave:j,last,phase,age}=s.event
    const scale=Math.min(f.width/size,(f.ceiling-f.floor)/height)
    const cy=(f.ceiling+f.floor)/2
    // On short landscape screens widen the pump and lanes, preserving
    // spherical pearls and keeping the cylinder directly under each pilot.
    const stretch=clamp(f.width/(size*scale),1,1.55)
    base.scale.set(scale*stretch,scale,scale)
    base.position.set(0,cy*f.lift,-cy*f.pitch)
    base.rotation.x=-Math.asin(f.pitch)
    const px=scale*f.unit
    const h=clamp(19/px,.39,.637)
    const reveal=last?.wave===j
    const overlap=reveal&&last.tick!=null
    const tick=overlap?last.tick:Math.min(pearl.live-1,Math.floor(age*60+1e-8))
    for(const update of beads)update(s.event,tick,stretch)
    puff.visible=overlap
    puff.position.y=.115+(overlap?clamp((age*60-162)/6)*.41:0)
    const result=last?(last.tick!=null?'+'+last.catch:'Miss'):''
    token(result,3.57,2.871,0,h,last?.catch?mint:orange)
    wave((j+1)+'/5',-4.25,2.871,0,h,gold)
    ruler.visible=!!s.event.next
    preview(ruler.visible?'Next':'',-2.99,2.885,0,Math.min(h,.5),ice)
    pistons.forEach(({ram,cap,signal,tag},i)=>{
      const p=s.players[i],own=s.local?i<2:i===seat
      const start=reveal?last.presses[i]:own?p.liftTick:null
      const lifting=start!=null&&tick>=start&&tick<start+pearl.duration&&(overlap||phase==='live')
      const x=(p.slot-(n-1)/2)*spacing
      ram.position.x=x
      signal.visible=lifting
      cap.position.y=lifting?.445:0
      const y=-1.893+cap.position.y,d=.1
      const ground=(cy+y*scale)*f.lift+d*scale*f.pitch
      f.pilots[i]={x:x*scale*stretch,y:ground,z:-(cy+y*scale)*f.pitch+d*scale*f.lift,ground,
        scale:(.435+.09*(stretch-1))*scale,noMarker:true,stroke:lifting?1.05:0}
      const name=own?(s.local?'P'+(i+1):'You'):String(i+1)
      tag(name,x,-2.622,.566,Math.min(h,.51*stretch),lifting?mint:k.hue[i])
    })
  }}
}
