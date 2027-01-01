// Palm Bay rescue launches. X is lateral in all four games. Travel is
// toward -Z, including on the canal, to keep left and right consistent.
import { harbor } from './shipyard-world.js'
import { controlsFor, reedAt, reedHalf, lock, driftAt, jawOffset, jawHalf, jawDepth,
  reefAt, reefHalf, cutLine, cutDepth, chuteAt, keeperHalf, fanHalf, fanFront, fanOpen } from './pursuit.js'

const ink=0x122042, steel=0x345581, sea=0x137995, pool=0x279fae, shoal=0x46c6b7
const cream=0xfff7df, foam=0xaffffd, gold=0xffda32, brass=0xff8c25, red=0xff415f
const mint=0x64ffb6, lilac=0xb593ff, jade=0x218759
const X=4.6, sides=[-1,1], tau=2*Math.PI
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const css=c=>'#'+c.toString(16).padStart(6,'0')

// A pilot's contribution survives capture. The small check on the number
// pin belongs to this round, separate from the astronaut's permanent badge.
function pin(root,{T}){
  const c=document.createElement('canvas')
  c.width=256
  c.height=96
  const pen=c.getContext('2d'),map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,depthTest:false}))
  root.add(tag)
  tag.renderOrder=21
  let last
  return (text,color,x,y,z,h,checked=false,local=false)=>{
    tag.position.set(x,y,z)
    tag.renderOrder=local?23:21
    const w=Math.min(256,56+48*text.length+(checked?54:0))
    tag.scale.set(h*w/96*root.scale.y/root.scale.x,h,1)
    const key=[text,color,checked,local].join()
    if(key===last)return
    last=key
    pen.clearRect(0,0,256,96)
    pen.fillStyle=local?'#fff9df':'#101d3b'
    pen.strokeStyle=css(color)
    pen.lineWidth=10
    pen.beginPath()
    pen.roundRect(6,6,w-12,84,38)
    pen.fill()
    pen.stroke()
    pen.font='900 68px system-ui'
    pen.textAlign='center'
    pen.textBaseline='middle'
    pen.fillStyle=local?'#101d3b':'#fff9df'
    pen.fillText(text,w*.5-(checked?24:0),50,w-(checked?84:30))
    if(checked){
      pen.strokeStyle=local?'#098153':css(mint)
      pen.lineCap='round'
      pen.beginPath()
      pen.moveTo(w-62,49)
      pen.lineTo(w-46,64)
      pen.lineTo(w-24,31)
      pen.stroke()
    }
    map.repeat.x=w/256
    map.needsUpdate=true
  }
}

export function props(root,id,seats,k){
  const seaView=harbor(root,id,k),base=k.group(root)
  const draw={wake,glimmer,reefway,sluice}[id](base,k,seats)
  const marks=list(seats,()=>pin(root,k))
  return (s,t,seat,f)=>{
    seaView(s,t,f)
    const height=f.ceiling-f.floor, center=(f.ceiling+f.floor)/2
    const zFit=clamp(height/f.width*1.5,.78,1.23)
    const scale=Math.min(f.width/12,height/(11.6*zFit*f.pitch+1.9*f.lift))
    const sx=scale*clamp(f.width/(12*scale),1,1.44),sz=scale*zFit
    const origin=(.66*scale*f.lift-center)/f.pitch
    base.position.z=origin
    base.scale.set(sx,scale,sz)
    const own=i=>s.local?i<2:i===seat
    const labels=[]
    function pilot(i,x,y,z,size,lean=0,below=false){
      const p=s.players[i],local=own(i)
      const pose=f.pilots[i]={x:x*sx,y:y*scale,z:origin+z*sz,scale:size*scale,
        ground:y*scale,depth:local?.9:0,noMarker:true,lean}
      const h=clamp((local?.69:.56)*scale,(local?15:12)/f.unit,33/f.unit)
      const top=(pose.y+2.14*pose.scale)*f.lift-pose.z*f.pitch
      const level=below?pose.y*f.lift-pose.z*f.pitch-.55*h:top+.67*h
      labels.push({i,x:pose.x,z:pose.z,level,h,local,p})
    }
    function aim(x,span=X){
      const p=s.players[seat]
      // main.js subtracts the displayed pilot coordinates. Operators move
      // their tool instead of their feet, so anchor to the tool's setting.
      f.pointer={sx:1/(span*sx),x:p.x-x/span,sz:0,z:p.z}
    }
    draw(s,t,pilot,aim,seat)
    const used=[]
    for(const a of labels.sort((a,b)=>b.local-a.local)){
      const {i,x,z,h,p,local}=a
      const text=local?s.local?'P'+(i+1):'YOU':String(i+1)
      const w=h*Math.min(2.67,(56+48*text.length+(p.helped?54:0))/96)
      const cx=clamp(x,(w-f.width)/2,(f.width-w)/2)
      const levels=[0,1,-1,2,-2].map(n=>clamp(a.level+n*h,f.floor+h/2,f.ceiling-h/2))
      const y=levels.find(y=>!used.some(b=>Math.abs(b.cx-cx)<(w+b.w)/2&&Math.abs(b.y-y)<(h+b.h)*.48))??levels[0]
      used.push({cx,y,w,h})
      marks[i](text,i===s.event.solo?gold:k.hue[i],cx,(y+z*f.pitch)/f.lift,z,h,p.helped,local)
    }
  }
}

// Enamel lock walls, submerged ribs, rubber fenders and a copper feed pipe.
function basin(root,{build,T,glow},front,water){
  const back=-5.02,mid=(front+back)/2,len=front-back
  build(root,({box,disk,add})=>{
    const slab=new T.BoxGeometry()
    box(ink,0,-.54,mid,10.62,.86,len+.45)
    box(steel,0,-.25,mid,10.49,.46,len+.31)
    add(slab,water,0,-.13,mid,9.64,.26,len)
    for(const d of sides){
      box(ink,4.98*d,.026,mid,.56,.34,len+.3)
      box(brass,5.14*d,.17,mid,.14,.18,len)
      box(cream,4.79*d,.16,mid,.12,.15,len)
      for(let j=0;j<5;j++){
        const z=back+(j+.5)*len/5
        box(steel,d*5,.205,z,.63,.21,.58)
        disk(ink,d*5,.33,z,.19,.15)
        disk(gold,d*5,.422,z,.13,.05)
      }
    }
  })
  build(root,({add})=>{
    const chip=new T.BoxGeometry()
    for(let j=0;j<63;j++){
      const x=((j*43)%61-30)*.153,z=back+len*((j*37)%71+.5)/71
      add(chip,j%5?pool:shoal,x,.008,z,.075,.014,.1+.077*(j%4))
    }
  },glow)
}

function launch(root,{group,build,glow},color){
  const boat=group(root)
  build(boat,({ball,box})=>{
    ball(ink,0,.074,0,.53,.25,.74)
    ball(color,0,.18,-.025,.48,.21,.68)
    box(ink,0,.27,0,.66,.18,.8)
    for(const d of sides){
      box(cream,d*.46,.22,0,.17,.19,.92)
      box(steel,d*.38,.21,.47,.23,.28,.34)
      box(foam,d*.38,.21,.652,.16,.14,.05)
    }
  })
  const stripes=build(boat,({box,ball})=>{
    ball(gold,0,.19,-.62,.24,.16,.23)
    for(const d of sides){
      box(gold,d*.57,.22,0,.17,.23,1.16)
      for(const z of [-.31,.31])box(ink,d*.57,.27,z,.183,.16,.13,0,.33)
    }
  },glow)
  const jet=build(boat,({ball})=>{
    for(const d of sides)ball(foam,d*.38,.045,.95,.087,.04,.33)
  },glow)
  const hit=build(boat,({box})=>{
    for(let j=0;j<8;j++){
      const a=tau*j/8
      box(red,.84*Math.sin(a),.28,.84*Math.cos(a),.145,.17,.48,0,a)
    }
  },glow)
  return (x,z,r,solo,t,scrape=0,parked=false)=>{
    boat.visible=r>0
    if(!boat.visible)return
    boat.position.set(x,.018*Math.sin(t*4+x),z)
    boat.scale.setScalar(r)
    stripes.visible=solo
    jet.visible=!parked
    jet.scale.z=1+.117*Math.cos(t*15+x)
    hit.visible=scrape>0
    hit.scale.setScalar(1.5-scrape*.5)
  }
}

function lockLine(root,{build,T}){
  const line=build(root,({box,add,disk})=>{
    const tile=new T.BoxGeometry()
    for(let i=0;i<24;i++)for(let j=0;j<2;j++)
      add(tile,(i+j)%2?cream:ink,(i-11.5)*X/12,.026,(j-.5)*.21,X/12,.04,.21)
    for(const d of sides){
      disk(ink,X*d,.34,0,.076,.68)
      box(gold,(X-.2)*d,.57,0,.47,.34,.12)
    }
  })
  return z=>{
    line.visible=z>=-4.94&&z<3.83
    line.position.z=z
  }
}

// Gate ends are the simulation's legal edges, including narrow outer lips.
// The prototype courses mirror at setup. Reuse the same geometry either way.
function pass(root,{build,T},reef){
  const gate=reef?reefAt({side:1},0):reedAt({side:1},0)
  const gaps=reef?[gate.left,gate.right]:[gate.x],half=reef?reefHalf:reedHalf
  const ends=[-1,...gaps.flatMap(x=>[x-half,x+half]),1].map(x=>x*X)
  const shape=build(root,({box,add})=>{
    const bud=new T.SphereGeometry(1,8,6)
    for(let j=0;j<ends.length;j+=2){
      const x=ends[j],w=ends[j+1]-x,n=Math.ceil(w/.39)
      box(ink,x+w/2,.067,0,w,.134,.49)
      box(reef?red:jade,x+w/2,.15,0,w,.16,.38)
      for(let a=0;a<n;a++){
        const r=Math.min(.22,w*.5),u=x+(a+.5)*w/n,h=.26+.053*((a*7)%5)
        if(reef){
          add(bud,a%2?0xff8358:red,u,.23,0,r,h*.84,.23)
          add(bud,0xffabd0,u-r*.38,.39,.07,r*.49,h*.63,.13,0,0,.36)
        }else{
          add(bud,a%2?0x94db49:0x61b74a,u,.31,0,r*.68,h,.17,0,0,.26)
          add(bud,brass,u,.36,.08,r*.31,h,.064,0,0,-.11)
        }
      }
    }
    for(const u of gaps){
      for(const d of sides){
        const x=(u+half*d)*X
        box(cream,x,.34,0,.117,.63,.18)
        box(gold,x,.646,0,.24,.222,.27)
        box(mint,u*X+d*.18,.065,.16,.119,.061,.56,0,d*.755)
      }
      if(!reef)for(const z of [.12,.48])for(const d of sides)
        box(gold,.862*X+d*.111,.073,z,.109,.078,.37,0,d*.79)
    }
  })
  return (gate,z)=>{
    shape.position.z=z
    shape.visible=z>-4.9&&z<3.35
    shape.scale.x=Math.sign(reef?gate.left+gate.right:gate.x)
  }
}

function nozzle(root,{build,group,glow}){
  const pump=group(root),cannon=group(pump,0,.42,-.33)
  build(pump,({box,disk})=>{
    box(ink,0,-.05,0,1.38,.36,1.91)
    box(steel,0,.14,0,1.27,.11,1.79)
    disk(ink,0,.23,-.33,.51,.18)
    disk(brass,0,.329,-.33,.43,.084)
    for(const d of sides)box(cream,.53*d,.23,.4,.072,.05,.46)
  })
  build(cannon,({box,ball})=>{
    box(ink,0,.02,-.35,.38,.37,.88)
    box(cream,0,.075,-.42,.29,.295,.54)
    box(brass,0,.065,-.746,.422,.35,.19)
    ball(steel,0,.08,0,.244)
  })
  const target=build(pump,({box})=>{
    for(const d of sides)box(mint,.49,.219,-1.03+d*.122,.094,.07,.35,0,-d*.784)
  },glow)
  const ready=build(cannon,({ball})=>ball(mint,0,.30,0,.144),glow)
  const jet=[red,foam].map(c=>build(cannon,({ball})=>{
    for(let j=0;j<6;j++)ball(c,.065*Math.sin(7*j),.16+.65*Math.sin(j*.59),-.92-j*.31,.105,.12,.21)
  },glow))
  return (e,p,x)=>{
    pump.position.set(x,0,4.66)
    cannon.rotation.y=-p.x*.96
    const active=e.wave<4&&p.vent!==e.wave&&!e.decided
    target.visible=active
    target.scale.x=e.low
    ready.visible=active&&p.x*e.low>=.5
    const age=e.tick-p.spray
    jet.forEach((m,i)=>{
      m.visible=p.vent>=0&&Number(p.hit)===i&&age<29
      m.position.z=-.026*age
    })
  }
}

function wake(root,k,seats){
  const {build,group,glow}=k
  basin(root,k,3.78,sea)
  const finish=lockLine(root,k),gates=list(5,()=>pass(root,k,false))
  const courier=launch(root,k,brass),pumps=list(seats-1,()=>nozzle(root,k))
  const crest=group(root)
  crest.name='Wake front'
  build(crest,({ball,box})=>{
    box(0x2954bd,0,.09,.21,9.54,.47,.66)
    for(let j=0;j<15;j++){
      const x=(j-7)*.615
      ball(0x4989fb,x,.17,.15,.49,.39+(j%3)*.052,.32)
      ball(cream,x,.47,.132,.417,.17,.18)
    }
  })
  const low=build(crest,({box,ball})=>{
    for(let j=0;j<3;j++)for(const d of sides)
      box(gold,2.5+j*.61,.76,d*.18,.13,.1,.55,0,-d*.79)
    ball(ink,4.16,.67,0,.38,.16,.37)
    ball(mint,4.16,.77,0,.239,.15,.236)
  },glow)
  const ruler=pin(root,k)
  return (s,t,pilot,aim,seat)=>{
    const e=s.event,p=s.players[e.solo],z=-.26
    const compression=Math.min(.39,3.36/Math.max(1,e.gap))
    const at=d=>z+(e.d-d)*(d<e.d?compression:.39)
    finish(at(lock))
    gates.forEach((draw,j)=>{
      const gate=reedAt(e,j)
      draw(gate,at(gate.d))
    })
    // Fit even a large lead inside the canal without changing contact at z.
    crest.position.z=z+e.gap*compression
    crest.scale.y=1+.34*e.surges.length/e.rivals.length
    low.scale.x=e.low
    low.visible=e.wave<4&&!e.decided
    ruler(Math.max(0,e.gap).toFixed(1),gold,(e.wave<4?-e.low:1)*3.74,.97,crest.position.z,.65)
    courier(p.x*X,z,1,true,t,clamp(1-(e.tick-e.scrape)/(30+12*Math.max(0,e.scrapes-1))))
    pilot(e.solo,p.x*X,.34,z,.67,p.vx/3)
    if(seat===e.solo)aim(p.x*X)
    e.rivals.forEach((i,j)=>{
      const q=s.players[i],x=(j-(seats-2)/2)*Math.min(2.54,10.41/(seats-1))
      pumps[j](e,q,x)
      pilot(i,x,.22,5.09,.53,q.x*.47,true)
      if(i===seat)aim(x+q.x*.71,.71)
    })
  }
}

// The berth is cosmetic. When launches coincide, fan out their pilots and
// draw a tow cord to each actual contact dot. Parked boats stay at the pier.
function fleet(root,k,n,berth){
  const {build,group,hue,glow}=k
  const boats=list(n,i=>{
    const hull=launch(root,k,hue[i]),mark=group(root)
    build(mark,({disk})=>{
      disk(ink,0,.12,0,.201,.078)
      disk(hue[i],0,.17,0,.142,.063)
    },glow)
    const cord=build(mark,({box})=>box(hue[i],0,.098,0,1,.059,.066),glow)
    const cage=build(root,({box})=>{
      for(const d of sides)box(red,d*.36,.44,0,.126,.76,.118)
      box(red,0,.81,0,.84,.133,.143)
    })
    return {hull,mark,cord,cage}
  })
  build(root,({box})=>{
    box(ink,0,-.16,berth,10.16,.34,1.04)
    box(steel,0,.019,berth,10.02,.062,.89)
    for(let j=0;j<n-1;j++)box(cream,(j-(n-2)*.5)*1.34,.078,berth,1.02,.053,.13)
  })
  return (s,t,pilot,atZ)=>{
    const {rivals,solo,tick}=s.event
    boats[solo].mark.visible=boats[solo].cage.visible=false
    boats[solo].hull(0,0,0)
    const poses=rivals.map((i,j)=>{
      const p=s.players[i],parked=p.parked||p.caught
      const x=parked?(j-(n-2)*.5)*1.34:p.x*X,z=parked?berth:atZ(p)
      return {i,p,x,z,parked,left:x,right:x}
    }).sort((a,b)=>a.x-b.x)
    // Keep x order stable inside a pack, even on the very first frame.
    for(const a of poses)for(const b of poses){
      if(b===a)break
      if(Math.abs(a.z-b.z)<.83)a.right=Math.max(a.right,b.right+1.07)
    }
    for(let j=poses.length-1;j>=0;j--){
      const a=poses[j]
      for(let l=j+1;l<poses.length;l++)if(Math.abs(a.z-poses[l].z)<.83)
        a.left=Math.min(a.left,poses[l].left-1.07)
    }
    for(const a of poses){
      a.slot=Math.max(-X,(a.left+a.right)/2)
      for(const b of poses){
        if(b===a)break
        if(Math.abs(a.z-b.z)<.83)a.slot=Math.max(a.slot,b.slot+1.07)
      }
    }
    for(let j=poses.length-1;j>=0;j--){
      const a=poses[j]
      a.slot=Math.min(a.slot,X)
      for(let l=j+1;l<poses.length;l++)if(Math.abs(a.z-poses[l].z)<.83)
        a.slot=Math.min(a.slot,poses[l].slot-1.07)
      const {i,p,x,z,parked,slot}=a
      const {hull,mark,cord,cage}=boats[i]
      hull(slot,z,.75,false,t,clamp(1-(tick-(p.scrape??-60))/18),parked)
      cage.visible=!!p.caught
      cage.position.set(slot,0,z+.28)
      mark.visible=Math.abs(x-slot)>.04
      mark.position.set(x,.052,z)
      cord.scale.x=Math.abs(slot-x)
      cord.position.x=(slot-x)/2
      pilot(i,slot,.275,z,parked?.411:.49,parked?0:p.vx/3,!!parked)
    }
  }
}

function glimmer(root,k,seats){
  const {build,group,glow,T}=k,D=3.26
  basin(root,k,4.89,0x285288)
  const scouts=fleet(root,k,seats,-4.43),trapper=launch(root,k,brass)
  const path=(stream,tick)=>driftAt({stream,offset:0,crossing:168},tick)
  build(root,({add,box})=>{
    const tile=new T.BoxGeometry()
    for(const d of sides){
      for(let i=0;i<42;i++){
        const a=path(d,108+i*2.5),b=path(d,110.5+i*2.5)
        const dx=(b.x-a.x)*X,dz=(b.z-a.z)*D
        add(tile,d<0?0x287cac:0x435fbc,(a.x+b.x)*X/2,.023,(a.z+b.z)*D/2,
          1.13,.012,Math.hypot(dx,dz)+.15,0,Math.atan2(dx,dz))
      }
      box(ink,0,.043,d*jawDepth*D,9.46,.04,.106)
      box(steel,0,.11,4.44+d*.28,9.56,.22,.129)
    }
  },glow)
  const bubbles=sides.map(d=>list(5,()=>build(root,({ball})=>{
    ball(foam,0,.065,0,.122,.033,.19)
    ball(foam,.133,.06,.245,.051,.031,.056)
  },glow)))
  const log=build(root,({box,ball})=>{
    box(ink,0,.105,0,1.14,.247,.436)
    box(0xaf5d34,0,.192,0,1.12,.265,.381)
    for(const d of sides)ball(0xffcb80,.51*d,.193,0,.062,.156,.168)
    box(0xad6736,.21,.32,0,.167,.38,.17,0,0,-.45)
    ball(jade,.34,.51,0,.171,.073,.119)
  })
  const pods=list(6,j=>build(root,({ball})=>{
    ball(gold,3.68+.48*(j%3),.28,4.28+Math.floor(j/3)*.45,.169)
  },glow))
  const link=build(root,({box})=>box(brass,0,.117,0,jawOffset*X*2,.149,.14))
  const mouths=sides.map(()=>{
    const rootJaw=group(root),w=jawHalf*X,l=jawDepth*D
    rootJaw.name='Vent mouth'
    const rims=[steel,gold,red,mint].map(c=>build(rootJaw,({box,ball})=>{
      for(const d of sides){
        box(c,0,.149,d*l,2*w,.132,.117)
        box(c,w*d,.149,0,.117,.132,2*l)
        for(const a of sides)ball(c,w*d,.192,a*l,.165)
      }
    },glow))
    const spray=build(rootJaw,({ball})=>{
      for(const d of sides)for(let j=-3;j<=3;j++)
        ball(foam,j*w/3,.49,d*l,.091,.53,.086)
    },glow)
    const clampers=sides.map(d=>build(rootJaw,({box})=>box(red,0,.285,0,w*1.94,.164,.173),glow))
    return (x,status,lift)=>{
      rootJaw.position.x=x
      rims.forEach((r,i)=>r.visible=status===i)
      spray.visible=lift>0
      spray.scale.y=lift
      clampers.forEach((m,i)=>{
        m.visible=status===2
        m.position.z=sides[i]*l*(1-lift)
      })
    }
  })
  return (s,t,pilot,aim,seat)=>{
    const e=s.event,p=s.players[e.solo],tick=e.decided??e.tick
    const burst=e.burst&&tick-e.burst.due<21?e.burst:null
    const center=(e.trap??burst??p).x
    link.position.x=center*X
    mouths.forEach((show,j)=>{
      const charged=controlsFor(s,e.solo).control==='move'
      const state=e.trap?2:burst?(burst.hits[j]!==null?3:0):charged?1:0
      const lift=e.trap?1-(e.trap.due-tick)/48:burst?1-(tick-burst.due)/21:0
      show((center+sides[j]*jawOffset)*X,state,lift)
    })
    bubbles.forEach((row,j)=>row.forEach((b,i)=>{
      const a=path(sides[j],108+(tick+21*i)%105)
      b.position.set(a.x*X,0,a.z*D)
    }))
    log.visible=e.wood.active
    log.position.set(e.wood.x*X,0,e.wood.z*D)
    log.rotation.y=.37*Math.cos(t*2)
    pods.forEach((m,i)=>m.visible=i<e.charges)
    scouts(s,t,pilot,p=>p.z*D)
    trapper(p.x*X,4.42,.95,true,t,0,true)
    pilot(e.solo,p.x*X,.36,4.42,.61,p.vx/3,true)
    aim(s.players[seat].x*X)
  }
}

// Distance is in host ticks. A fixed trailing offset covers the entire
// 240-tick approach, including the cutter's return through a missed pass.
function reefway(root,k,seats){
  const {build,group,glow}=k,D=.0184
  basin(root,k,4.95,0x197b88)
  const finish=lockLine(root,k),gates=list(3,()=>pass(root,k,true))
  const skiffs=fleet(root,k,seats,4.53),cutter=launch(root,k,brass)
  const bar=group(root),half=cutDepth*D
  bar.name='Tow bar'
  build(bar,({box,ball})=>{
    box(ink,0,.226,0,2,.226,half*2)
    for(const d of sides){
      box(cream,d*.56,.343,0,.79,.12,half*1.19)
      for(let j=0;j<3;j++)box(ink,d*(.28+j*.24),.411,0,.11,.049,half*1.21,0,-.35)
      ball(brass,d*.93,.27,0,.07,.21,half)
    }
  })
  const danger=build(bar,({box})=>{
    for(const d of sides){
      box(red,0,.414,d*half,2,.085,.107)
      box(red,d,.389,0,.089,.166,half*2)
    }
  },glow)
  const line=build(root,({box})=>{
    for(let j=0;j<5;j++)box(gold,0,.151,(j+.5)/5,.142,.076,.131)
  },glow)
  const reach=build(root,({box})=>{
    box(gold,0,.165,0,2,.087,.123)
    for(const d of sides)box(gold,d,.164,0,.111,.101,2*half)
  },glow)
  return (s,t,pilot,aim,seat)=>{
    const e=s.event,p=s.players[e.solo],tick=e.decided??e.tick
    const at=d=>.21+(tick-d)*D
    const x=p.x*X,z=at(p.d)
    gates.forEach((show,i)=>{
      const gate=reefAt(e,i)
      show(gate,at(gate.d))
    })
    finish(at(780))
    skiffs(s,t,pilot,q=>at(q.d))
    cutter(x,z-.41,.96,true,t)
    pilot(e.solo,x,.33,z-.41,.61,p.vx/3)
    bar.position.set(x,0,z)
    bar.scale.x=e.bar*X
    danger.visible=!!e.cut&&tick-e.cut.start<72
    line.visible=reach.visible=controlsFor(s,e.solo).control==='move'||danger.visible
    const path=cutLine(s),dx=path.endX*X-x,dz=at(path.endD)-z
    line.position.set(x,0,z)
    line.scale.z=Math.hypot(dx,dz)
    line.rotation.y=Math.atan2(dx,dz)
    reach.position.set(path.endX*X,0,at(path.endD))
    reach.scale.x=e.bar*X
    aim(s.players[seat].x*X)
  }
}

function pearl(root,{build,group,glow},tint){
  const pod=group(root)
  build(pod,({ball})=>{
    ball(ink,0,0,0,.297)
    ball(tint,0,.045,.024,.279)
    ball(cream,-.035,.111,.079,.233)
  })
  build(pod,({ball})=>ball(0xffffff,-.106,.29,.152,.077),glow)
  return pod
}

function chute(root,k){
  const {build,group,glow}=k
  const base=group(root),pivot=group(base,0,.297,0)
  build(base,({disk,box})=>{
    box(ink,0,-.02,.65,1.31,.47,2.04)
    box(steel,0,.158,.68,1.19,.22,1.86)
    disk(ink,0,.26,0,.51,.16)
    disk(brass,0,.36,0,.415,.12)
  })
  build(pivot,({box})=>{
    box(ink,0,.176,-.36,.63,.205,1.12,.14)
    for(const d of sides)box(cream,d*.274,.21,-.38,.12,.27,1.09,.14)
    box(brass,0,.265,-.854,.693,.267,.18)
  })
  const loaded=pearl(pivot,k,lilac)
  loaded.position.set(0,.48,-.26)
  const ready=build(base,({box})=>{
    for(const d of sides)box(mint,d*.56,.26,.66,.113,.144,1.71)
  },glow)
  const next=build(base,({box})=>{
    for(const z of [.57,.97])for(const d of sides)
      box(gold,d*.46,.28,z,.217,.104,.207,0,.785)
  },glow)
  return (e,p,i,x,z,target)=>{
    const live=e.loaded.includes(i)&&p.fired!==e.wave&&e.tick%192<102
    base.position.set(x,0,z)
    pivot.rotation.y=-Math.atan2(target-x,z+3.3)
    loaded.visible=live
    ready.visible=live&&p.aimed
    next.visible=!live&&e.next.includes(i)
    return live
  }
}

// Every pearl's shadow follows the collision path. Its vertical arc is
// cosmetic. The two chutes on duty keep separate dashed landing guides.
function sluice(root,k,seats){
  const {build,group,glow,hue,T}=k,near=3.19,lip=-3.3,span=near-lip
  const fanDepth=span*(1-fanFront)
  basin(root,k,4.75,sea)
  build(root,({box})=>{
    box(ink,0,.134,lip-.61,9.58,.23,1.19)
    box(cream,0,.051,lip,9.49,.092,.113)
    for(let j=-5;j<=5;j++){
      box(steel,j*.821,.246,lip-.61,.55,.06,1.02)
      box(pool,j*.821,.018,0,.058,.019,6.2)
    }
    for(let j=-10;j<=10;j++)box(0x67bac7,j*.448,.039,lip+fanDepth,.242,.023,.074)
  })
  const goals=list(8,j=>build(root,({ball,box})=>{
    const x=(j-3.5)*.794
    box(ink,x,.155,-4.71,.626,.226,.578)
    ball(j<4?gold:mint,x,.337,-4.71,.223)
  },glow))
  const keeper=launch(root,k,brass),guard=group(root)
  // A shallow sheet of air meets a pearl at its shadow, even before the lip.
  // Both sides slide with the keeper. Stop the sheet at the canal walls.
  const canopy=group(root,0,0,lip),width=fanHalf*X
  canopy.name='Keeper fan'
  build(canopy,({add})=>add(new T.BoxGeometry(),mint,0,.093,fanDepth/2,
    2*width,.016,fanDepth),new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,opacity:.25,depthWrite:false
    }))
  build(canopy,({box,ball})=>{
    box(mint,0,.19,fanDepth,width*2,.104,.143)
    for(const d of sides){
      box(foam,d*width,.132,fanDepth/2,.085,.109,fanDepth)
      ball(cream,d*width,.202,fanDepth,.142)
    }
    for(let j=-3;j<=3;j++)box(foam,j*width/4,.148,fanDepth-.21,.064,.067,.37)
  },glow)
  const shields=[steel,cream,mint].map((c,i)=>build(guard,({box,ball})=>{
    const r=X*(i===2?fanHalf:keeperHalf)
    box(ink,0,.24,0,r*2,.31,.34)
    box(c,0,.397,0,r*2,.158,.262)
    for(const d of sides){
      ball(c,d*(r-.117),.398,0,.117,.242,.238)
      if(i===2)for(let j=1;j<5;j++)box(foam,d*(.29+j*.31),.315,-.35,
        .183,.18,.91,0,-d*j*.226)
    }
  },glow))
  const stations=list(seats-1,()=>chute(root,k))
  const guides=list(seats,i=>{
    const dash=build(root,({box})=>{
      for(let j=1;j<=10;j++)box(hue[i],0,.098,j/11,.106,.054,.054)
    },glow)
    const land=build(root,({ring})=>ring(hue[i],0,.204,0,.284,.061),glow)
    return (show,x,target)=>{
      dash.visible=land.visible=show
      dash.position.set(x,0,near)
      dash.rotation.y=Math.atan2(target-x,-span)
      dash.scale.z=Math.hypot(target-x,span)
      land.position.set(target,0,lip)
    }
  })
  const shots=list(8,()=>{
    const orb=pearl(root,k,lilac)
    const shadow=build(root,({disk})=>disk(ink,0,.137,0,.286,.031),glow)
    const bursts=['clash','block','goal'].map((name,j)=>{
      const spray=build(root,({box})=>{
        for(let i=0;i<9;i++){
          const a=tau*i/9
          box([red,foam,gold][j],.57*Math.sin(a),.33,.57*Math.cos(a),.108,.119,.48,0,a)
        }
      },glow)
      return {name,spray}
    })
    return (shot,tick)=>{
      orb.visible=shadow.visible=!!shot&&!shot.result
      const age=shot?tick-shot.start-shot.d*84:Infinity
      bursts.forEach(({name,spray})=>{
        spray.visible=age<27&&name===shot?.result
        if(!spray.visible)return
        spray.position.set(shot.x*X,.26,near-shot.d*span)
        spray.scale.setScalar(.4+age/22)
      })
      if(!orb.visible)return
      const x=shot.x*X,z=near-shot.d*span
      orb.position.set(x,.61+1.03*Math.sin(Math.PI*shot.d),z)
      shadow.position.set(x,0,z)
    }
  })
  return (s,t,pilot,aim,seat)=>{
    const e=s.event,p=s.players[e.solo],x=p.x*X
    goals.forEach((m,j)=>m.visible=j<e.goals)
    guard.position.set(x,0,lip)
    const left=Math.max(-X,x-width),right=Math.min(X,x+width)
    canopy.visible=fanOpen(e)
    canopy.position.x=(left+right)/2
    canopy.scale.x=(right-left)/(2*width)
    shields[2].position.x=canopy.position.x-x
    shields[2].scale.x=canopy.scale.x
    shields.forEach((m,i)=>m.visible=i===(canopy.visible?2:p.moved?1:0))
    keeper(x,lip-.39,.94,true,t,0,true)
    pilot(e.solo,x,.34,lip-.39,.6,p.vx/3)
    guides[e.solo](false,0,0)
    e.rivals.forEach((i,j)=>{
      const q=s.players[i],x=chuteAt(e,i)*X
      const ready=stations[j](e,q,i,x,near,q.target*X)
      guides[i](ready||i===seat||s.local&&i<2,x,q.target*X)
      pilot(i,x,.261,near+1.01,.521,q.x*.54,true)
    })
    shots.forEach((show,j)=>show(e.shots[j],e.tick))
    aim(s.players[seat].x*X)
  }
}
