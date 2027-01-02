import { spindle, sail, sailRim, sailHeight } from './loomhouse.js'

const ink=0x211639, plum=0x593467, blue=0x263b64, velvet=0x29244f
const brass=0xf5a449, gold=0xffdc56, cream=0xfff8db, mint=0x5bffcb
const coral=0xff4565, aqua=0x41eaff
const tau=Math.PI*2, sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
const clamp=x=>Math.min(1,Math.max(0,x))
const pulse=(p,at,d=16)=>at>0?clamp(1-(p.tick-at)/d):0

// The workshop is seen against the fair at dusk. The deflated whale
// hangs from a travelling rail until the parade crew takes it outside.
function evening(root,{T,build,group,glow}){
  const sky=group(root), slab=new T.BoxGeometry(), eye=new T.SphereGeometry(1,12,8)
  const wall=build(sky,({add})=>{
    add(slab,0x35295c,0,0,-3,40,40,.1)
    for(let j=0;j<11;j++){
      add(slab,j%2?0x422d61:0x392952,0,j-5,-2,32,1,.1)
    }
    for(let j=0;j<130;j++){
      const x=13*Math.sin(j*37),y=5*Math.cos(j*67)
      add(eye,j%5?0xaf82bd:cream,x,y,-1,.03,.028,.02)
    }
    for(let j=-10;j<=10;j++){
      const x=j*1.34,y=4.8-.6*Math.cos(j*1.4)
      add(slab,plum,x,6,-.5,.033,2*(6-y),.05)
      add(eye,0xe47956,x,y,-.4,.18,.27,.09)
      add(eye,gold,x,y,-.3,.11,.18,.07)
    }
  },glow)
  const parade=build(sky,({ball,box,add})=>{
    for(const d of sides){
      box(brass,d*.86,2,0,.04,3,.04)
      box(ink,d*.86,.59,0,.27,.17,.18)
    }
    for(let j=0;j<7;j++){
      const x=j*.42-1.5
      ball(j%2?0x5c4b94:0x7565a4,x,.09*x*x,0,.64,.49-.08*Math.abs(x),.29)
    }
    ball(0x8f86b4,-.7,-.19,.16,1.2,.29,.16)
    ball(ink,-1.52,.18,.29,.107,.116,.045)
    ball(cream,-1.55,.23,.33,.035)
    ball(0x479593,-.35,-.34,.32,.49,.12,.09,-.52)
    for(const d of sides)ball(0x57adaa,1.63,.42+d*.2,0,.47,.19,.13,d*.68)
    for(let j=0;j<12;j++)add(slab,cream,j*.258-1.74,.06,.3,.12,.032,.019)
  },glow)
  const pad=build(sky,({box,ball})=>{
    box(ink,0,-.4,0,2.2,.25,.5)
    box(plum,.8,.25,0,.17,1.46,.2)
    box(brass,.57,.9,0,.54,.1,.1)
    for(const d of sides)ball(coral,.27*d,-.11,0,.16,.33,.13,d*.26)
    ball(cream,0,.21,.14,.31,.62,.28)
    ball(coral,0,.75,.14,.22,.31,.2)
    ball(aqua,0,.23,.43,.15,.15,.05)
    for(let j=-3;j<=3;j++)ball(gold,j*.31,-.29,.25,.05)
  },glow)
  return f=>{
    const h=f.ceiling-f.floor,mid=(f.floor+f.ceiling)/2
    sky.rotation.x=-Math.asin(f.pitch)
    sky.position.set(0,mid*f.lift-20*f.pitch,-mid*f.pitch-20*f.lift)
    wall.scale.set(f.width/17,h/10,1)
    const scale=Math.min(f.width/17,h/10)
    parade.scale.setScalar(scale)
    parade.position.set(-f.width*.36,h*.22,0)
    pad.scale.setScalar(scale)
    pad.position.set(f.width*.416,h*.24,0)
  }
}

// Work in camera-plane coordinates. Local y points up the screen and z
// is depth. Only the physical instruments tilt, never the camera.
export function props(root,id,seats,k){
  const sky=evening(root,k), stations=[]
  const make={clasp:rack,pleat:rack,tassel:mill,batik:wing}[id]
  return (s,t,seat,f)=>{
    sky(f)
    const height=f.ceiling-f.floor, split=s.local
    const stacked=split&&height>f.width
    const w=split&&!stacked?f.width/2:f.width,h=stacked?height/2:height
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const station of stations)station.stage.visible=false
    for(let j=0;j<(split?2:1);j++){
      const i=split?j:seat, p=s.players[i]
      if(!stations[j]){
        const stage=k.group(root)
        stations[j]={stage,...make(stage,k,id)}
      }
      const {stage,width,top,bottom,draw}=stations[j]
      const scale=Math.min(w/width,h/(top+bottom))
      const cx=split&&!stacked?sides[j]*w/2:0
      const cy=(f.ceiling+f.floor+(bottom-top)*scale-(stacked?sides[j]*h:0))/2
      stage.visible=true
      stage.scale.setScalar(scale)
      stage.position.set(cx,cy*f.lift,-cy*f.pitch)
      stage.rotation.x=-Math.asin(f.pitch)
      const pilot=(x,y,z,size,pose)=>{
        const v=cy+y*scale,d=z*scale,ground=v*f.lift+d*f.pitch
        f.pilots[i]={x:cx+x*scale,y:ground,ground,z:d*f.lift-v*f.pitch,
          scale:size*scale,noMarker:true,headPitch:-.55,...pose}
      }
      // The mouse adapter subtracts the simulation position. Rebase it
      // onto the shuttle carriage or the sail's neutral steering origin.
      const aim=(x,y,depthScale=1)=>{
        if(i!==seat)return
        f.pointer={sx:1/scale,sz:f.pitch/(scale*depthScale),
          x:p.x-x-cx/scale,z:p.z+(y+cy/scale)/depthScale}
      }
      draw(s,p,pilot,aim,split?j:-1)
    }
  }
}

// Each motif also has a distinct relief and silhouette. The casing
// stays dark even in direct light so adjacent bundles never merge.
function motifs(root,{T,build,group},checkered=false){
  const bank=group(root)
  bank.visible=false
  const disk=new T.CylinderGeometry(1,1,1,24)
  const band=new T.TorusGeometry(.405,.035,5,24)
  const chip=new T.BoxGeometry()
  const models=[0xff526b,0x57d8f7,0xffbc3c].map((color,i)=>build(bank,({add,box})=>{
    add(disk,ink,0,0,0,.49,.34,.49,tau/4)
    add(disk,color,0,0,.102,.429,.22,.429,tau/4)
    add(band,cream,0,0,.2,1,1,1)
    if(i===0&&checkered){
      for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
        if((u+v)%2===0)add(chip,ink,u*.19,v*.19,.228,.18,.18,.047)
      }
    }else if(i===0){
      for(const d of [-1,0,1])add(chip,ink,d*.15,0,.225,.078,d===0?.59:.42,.04,0,0,-.61)
    }else if(i===1){
      for(const d of sides)box(ink,0,d*.125,.22,.52,.12,.055)
      box(cream,0,0,.22,.43,.059,.05)
    }else{
      for(let j=0;j<3;j++)add(disk,ink,.17*Math.sin(j*tau/3),.17*Math.cos(j*tau/3),.226,.087,.058,.087,tau/4)
    }
  }))
  const spacer=build(bank,({box})=>{
    box(ink,0,0,0,.95,.87,.37)
    box(0x8f8baa,0,0,.15,.87,.79,.18)
    for(const d of sides)box(velvet,0,0,.27,.67,.13,.06,0,0,d*.78)
  })
  const lock=build(bank,({add,box})=>{
    add(new T.TorusGeometry(.463,.055,6,28),gold,0,0,.29,1,1,1)
    for(const d of sides)box(gold,d*.14,-.31,.36,.24,.19,.09,0,0,d*.51)
    box(ink,0,-.33,.41,.085,.21,.06)
    box(gold,0,-.31,.45,.054,.18,.07)
  })
  return parent=>{
    const piece=group(parent), token=models[0].clone(), pin=lock.clone()
    piece.add(token,pin)
    return (value,x,y,z,size=1)=>{
      piece.visible=value!==undefined
      if(!piece.visible)return
      piece.position.set(x,y,z)
      piece.scale.setScalar(size)
      token.geometry=(value===-1?spacer:models[value%3]).geometry
      pin.visible=value>=3
    }
  }
}

// Raised enamel numbers avoid font and canvas dependencies on the game
// surface. A short tape gives a second, continuous cue for a deadline.
function number(root,{group,build,glow},x,y,size){
  const plate=group(root,x,y,.65)
  plate.scale.setScalar(size)
  const strokes=[[0,.37],[.22,.19],[.22,-.19],[0,-.37],[-.22,-.19],[-.22,.19],[0,0]]
  const digits=['012345','12','01346','01236','1256','02356','023456','012','0123456','012356']
  const marks=list(2,i=>strokes.map(([u,v],j)=>build(plate,({box})=>{
    const level=j===0||j===3||j===6
    box(cream,u+(i-.5)*.64,v,0,level?.39:.105,level?.105:.325,.07)
  },glow)))
  return value=>{
    const n=Math.max(0,Math.min(99,value))
    marks.forEach((row,i)=>row.forEach((m,j)=>{
      m.visible=(i||n>=10)&&digits[i?n%10:Math.floor(n/10)].includes(j)
    }))
  }
}

function panel(root,k,goal){
  const {group,build,glow}=k
  const strip=group(root,0,-3.79,0)
  build(strip,({box,ball})=>{
    box(ink,0,0,0,7.12,.93,.22)
    box(plum,0,0,.1,6.97,.79,.12)
    for(const d of sides){
      ball(gold,d*3.32,0,.19,.075)
      box(ink,d*2.63,0,.16,1.18,.72,.13)
    }
    box(ink,0,0,.19,3.72,.63,.13)
    for(let j=1;j<goal;j++)box(cream,3.43*(j/goal-.5),-.235,.23,.032,.093,.07)
  })
  const count=number(strip,k,-2.63,0,.69), target=number(strip,k,2.63,0,.69)
  target(goal)
  const tape=build(strip,({box})=>box(mint,.5,0,.32,1,.174,.06),glow)
  const active=build(strip,({box})=>box(gold,.5,0,.33,1,.12,.04),glow)
  const flag=build(strip,({box})=>{
    box(ink,0,0,.87,2.1,.87,.15)
    box(cream,-.2,-.09,1.01,.45,.18,.08,0,0,-.78)
    box(cream,.13,.06,1.01,.85,.18,.08,0,0,.83)
  },glow)
  const fault=build(strip,({box})=>{
    box(coral,0,0,.87,2.1,.87,.15)
    for(const d of sides)box(cream,0,0,1.01,.86,.16,.08,0,0,d*.78)
  },glow)
  return (amount,time,won,lost)=>{
    count(amount)
    tape.position.x=active.position.x=-1.72
    tape.position.y=-.065
    tape.scale.x=3.44*clamp(amount/goal)
    active.scale.x=3.44*clamp(time)
    active.position.y=.18
    flag.visible=won
    fault.visible=lost
  }
}

function rider(root,k){
  const {group,build,glow}=k
  const base=group(root)
  build(base,({box,ball})=>{
    box(ink,0,-.13,0,1.17,.26,.95)
    box(brass,0,-.06,0,1.04,.17,.84)
    for(const d of sides)ball(cream,d*.42,-.13,.456,.075)
  })
  const lights=[aqua,coral,cream].map(c=>build(base,({box})=>box(c,0,-.09,.484,.6,.087,.085),glow))
  return (pilot,x,y,z,side,pose)=>{
    base.position.set(x,y,z)
    lights.forEach((m,i)=>m.visible=i===(side<0?2:side))
    pilot(x,y,z,.69,pose)
  }
}

function rack(root,k,id){
  const {T,group,build,glow}=k
  const pins=id==='clasp', n=pins?5:4, pitch=pins?1.49:1.71
  const slot=i=>(i-(n-1)/2)*pitch
  const depth=i=>pins?0:Math.abs(slot(i))*.17
  const height=j=>-2.55+j*1.015
  const progress=panel(root,k,pins?2:16)
  const bead=motifs(root,k), ride=rider(root,k)
  const plate=new T.BoxGeometry()
  build(root,({box,add,ball})=>{
    box(ink,0,-.91,-.65,8.19,5,.31)
    box(blue,0,-.91,-.46,8.05,4.9,.21)
    box(ink,0,2.02,-.24,8.04,.19,.23)
    box(brass,0,2.04,-.15,8.14,.084,.14)
    for(const d of sides){
      box(plum,d*4,-.79,-.33,.2,5.69,.35)
      ball(gold,d*4,2.1,-.12,.163)
    }
    for(let i=0;i<n;i++){
      const x=slot(i),z=depth(i)
      box(ink,x,-1,z-.24,1.25,4.25,.12)
      box(pins?plum:0x236470,x,-1,z-.14,1.17,4.14,.14)
      for(const d of sides){
        box(pins?brass:0x5ca4b1,x+d*.6,-1,z+.016,.095,4.24,.21)
        for(let j=0;j<14;j++)add(plate,cream,x+d*.6,j*.29-2.89,z+.13,.044,.13,.015)
      }
      for(let j=0;j<4;j++){
        const y=height(j)
        add(new T.TorusGeometry(.386,.028,5,24),0x9e8db8,x,y,z-.045,1,1,1)
        box(ink,x,y-.49,z+.02,1.076,.053,.152)
      }
      box(pins?brass:0x549da2,x,-3.074,z+.04,1.31,.14,.34)
      ball(gold,x,2.02,-.04,.099)
    }
  })
  const sockets=list(n,i=>{
    const z=depth(i), x=slot(i)
    const cells=list(4,()=>bead(root))
    const cap=build(root,({box,ball})=>{
      box(coral,x,1.194,z+.31,1.17,.092,.105)
      for(const d of sides)box(cream,x+d*.21,1.194,z+.38,.288,.088,.046,0,0,d*.72)
      ball(coral,x,1.31,z+.34,.11)
    },glow)
    return stack=>{
      cells.forEach((cell,j)=>cell(stack[j],x,height(j),z+.07,.97))
      cap.visible=stack.length===4
    }
  })
  const halo=group(root)
  const outline=[cream,coral].map(color=>build(halo,({box})=>{
    for(const d of sides){
      box(color,d*.698,-1,.33,.084,4.42,.064)
      box(color,0,-1+d*2.17,.33,1.41,.082,.064)
      box(color,d*.134,1.48,.34,.1,.38,.064,0,0,d*.84)
    }
  },glow))
  const ghost=build(root,({box})=>{
    for(const d of sides){
      box(gold,d*.48,0,0,.067,.54,.05)
      box(gold,0,d*.41,0,.58,.067,.05)
    }
  },glow)
  const shuttle=group(root)
  build(shuttle,({box,ball})=>{
    box(ink,0,0,0,1.24,.59,.39)
    box(brass,0,0,.16,1.13,.51,.18)
    for(const d of sides)ball(cream,d*.424,0,.27,.067)
  })
  const claw=group(shuttle)
  build(claw,({box,ball})=>{
    box(ink,0,0,0,.66,.82,.18)
    for(const d of sides){
      box(brass,d*.425,0,.04,.15,.92,.23)
      box(gold,d*.34,-.421,.14,.32,.126,.17)
    }
    ball(cream,0,.39,.14,.088)
  })
  const cable=build(shuttle,({box})=>box(gold,0,-.5,0,.048,1,.053))
  // Carry the bundle on the moving carriage. Its hinge rotates the bead
  // centers while the face markings stay upright through a flip.
  const held=list(pins?4:2,()=>bead(shuttle))
  const press=pins?null:build(root,({box,ball})=>{
    box(ink,0,0,0,7.54,.39,.17)
    box(brass,0,.06,.11,7.41,.247,.12)
    for(let i=0;i<n;i++)ball(cream,slot(i),.081,.181,.079)
  })
  const spool=pins?group(root,-3.8,3.1,.3):null
  let thread, reel
  if(spool){
    build(spool,({box,ball})=>{
      for(const d of sides)box(brass,0,d*.424,0,1.04,.156,.56)
      box(ink,0,0,0,.44,.84,.4)
      ball(gold,0,.48,.13,.14)
    })
    thread=build(spool,({box})=>{
      for(let j=0;j<10;j++)box(j%2?gold:0xef8043,0,j*.07-.32,.176,.8,.066,.19)
    })
    reel=build(spool,({box})=>box(cream,0,0,.29,.86,.105,.08))
  }
  const pressDots=pins?[]:list(3,j=>build(root,({box})=>{
    box(gold,-3.95+.42*j,3.19,.31,.316,.32,.11,0,0,.785)
  },glow))
  return {width:9.54,top:4.68,bottom:4.36,draw(s,p,pilot,aim,side){
    const x=slot(p.slot),stack=p.stacks[p.slot],z=depth(p.slot)
    const empty=4-stack.length, payload=pins?p.hook:p.pair
    const lost=s.event.phase==='reveal'?p.score===0:pins?p.thread<=0&&!p.finish:p.block!=null||p.qualified===false&&p.tick>=60
    const error=lost||pulse(p,p.miss,23)>0||payload.length>empty
    const winning=s.event.phase==='reveal'?p.score>0:!!p.finish
    sockets.forEach((show,i)=>show(p.stacks[i]))
    halo.position.set(x,0,z)
    outline[0].visible=!error
    outline[1].visible=error
    ghost.visible=payload.length>0&&payload.length<=empty&&!lost&&!winning
    ghost.position.set(x,height(stack.length),z+.11)
    const rise=pins?0:Math.pow(1-clamp(p.drop/60),4)
    const y=pins?2.84+.32*Math.max(0,payload.length-2):2.84-.21*rise
    shuttle.position.set(x,2.04,z+.05)
    claw.position.y=y-2.04
    claw.rotation.z=pins?0:Math.PI*pulse(p,p.flip,10)
    cable.position.y=claw.position.y
    cable.scale.y=claw.position.y
    const span=pins?.595:.74
    held.forEach((show,i)=>{
      const offset=i-(payload.length-1)/2
      const angle=claw.rotation.z
      show(payload[i],-Math.sin(angle)*span*offset,claw.position.y+Math.cos(angle)*span*offset,.32,span)
    })
    if(pins){
      const left=clamp(p.thread/792)
      spool.position.x=p.slot<2?3.85:-3.85
      thread.scale.y=Math.max(.001,left)
      reel.rotation.z=left*tau*19
      progress(p.cleared,left,winning,lost)
    }else{
      const pressTime=p.tick-p.press
      const down=pressTime>=0&&pressTime<19?Math.sin(pressTime*Math.PI/19):0
      press.position.y=1.62-down*.45
      pressDots.forEach((m,j)=>m.visible=j<=p.deliveries%3)
      progress(p.cleared,p.drop/60,winning,lost)
    }
    const d=x>0?-1:1
    const pull=pulse(p,p.strike)
    const reach=pins?1:1.29
    ride(pilot,x+d*reach,2.72,z+.32,side,{yaw:-d*.64,lean:d*.65,stroke:pull})
    aim(x,2.04)
  }}
}

// Six rotating flutes. Each rises a little toward the outside, so the
// fourth layer clears the lip and remains readable even at the back.
function mill(root,k){
  const {T,group,build,glow}=k
  const bead=motifs(root,k,true),ride=rider(root,k),progress=panel(root,k,12)
  const wheel=group(root,0,.32,0)
  const crown=group(wheel)
  const post=new T.CylinderGeometry(1,1,1,36)
  const tilt=.31
  wheel.rotation.x=tilt
  build(wheel,({add,box})=>{
    add(post,ink,0,0,-.42,3.3,.55,3.3,tau/4)
    add(post,plum,0,0,-.11,3.21,.19,3.21,tau/4)
    for(const r of [2.44,3.22])add(new T.TorusGeometry(r,.055,6,48),brass,0,0,.015,1,1,1)
    for(let i=0;i<36;i++){
      const a=i*tau/36
      box(cream,3.125*Math.sin(a),3.125*Math.cos(a),.018,.046,.1,.038,0,0,-a)
    }
  })
  const flutes=list(6,i=>{
    const rail=group(crown)
    rail.rotation.z=-i*tau/6
    build(rail,({add,box})=>{
      box(blue,0,1.58,.081,.8,3.16,.19)
      for(const d of sides)box(brass,d*.442,1.61,.12,.066,3.19,.13)
      for(let j=0;j<4;j++){
        const r=.78+j*.745
        add(new T.TorusGeometry(.305,.024,5,20),j===3?coral:0xbcb0cb,0,r,.202,1,1,1)
      }
      box(coral,0,2.53,.201,.81,.073,.08)
    })
    const stack=list(4,j=>{
      const holder=group(rail,0,.78+j*.745,.245+j*.087)
      const token=bead(holder)
      const fringe=build(holder,({box})=>{
        for(const d of [-1,0,1])box(gold,d*.101,-.323,-.026,.038,.182,.046,0,0,d*.16)
      })
      return (motif,a)=>{
        holder.rotation.z=a
        token(motif,0,0,0,.71)
        fringe.visible=motif!==undefined
      }
    })
    const alarm=build(rail,({box})=>{
      box(coral,0,3.214,.43,.85,.13,.15)
      for(const d of sides)box(cream,d*.108,3.21,.534,.42,.096,.04,0,0,d*.69)
    },glow)
    return (items,a)=>{
      stack.forEach((show,j)=>show(items[j],a))
      alarm.visible=items.length===4
    }
  })
  build(wheel,({add,box,ball})=>{
    add(post,ink,0,0,.18,.47,.55,.47,tau/4)
    add(post,brass,0,0,.45,.388,.09,.388,tau/4)
    ball(cream,0,0,.53,.162)
    box(ink,0,3.45,.51,1.12,.26,.36)
    for(const d of sides)box(gold,d*.5,3.34,.49,.1,.4,.24)
  })
  build(root,({box})=>{
    box(ink,-2.15,3.59,-.4,4.3,.27,.2)
    box(brass,-2.15,3.6,-.25,4.25,.1,.12)
    box(ink,-3.87,1.85,-.03,.99,3.36,.4)
    box(plum,-3.87,1.85,.2,.881,3.23,.17)
    for(let j=0;j<3;j++)box(gold,-3.87,2.861-j*.974,.29,.91,.068,.12)
  })
  const queue=list(3,()=>bead(root))
  const target=build(wheel,({box})=>{
    for(const d of sides){
      box(cream,d*.543,1.92,.59,.087,2.72,.07)
      box(cream,d*.134,3.41,.61,.096,.348,.07,0,0,d*.78)
    }
  },glow)
  const timer=build(root,({box})=>box(gold,.5,0,0,1,.16,.14),glow)
  const warn=build(root,({box})=>box(coral,.5,0,0,1,.16,.14),glow)
  return {width:9.56,top:4.46,bottom:4.36,draw(s,p,pilot,aim,side){
    const angle=spindle(p)*tau/6
    crown.rotation.z=angle
    flutes.forEach((show,i)=>show(p.stacks[i],i*tau/6-angle))
    const turn=p.turn/8
    target.rotation.z=-turn*tau/6
    const dropping=1-clamp(p.drop/66)
    for(let j=1;j<3;j++)queue[j](p.queue[j],-3.87,2.39-.97*j,.47,.74)
    const radial=.78+.745*Math.min(p.stacks[p.slot].length,3)
    const next=angle-p.slot*tau/6
    const travel=clamp((dropping-.76)/.24)
    const advance=clamp((dropping-.35)/.41)
    // Run the first piece up its own curved track before dropping it.
    // The other two stay in their sockets until this feed is resolved.
    const y=2.39+1.16*Math.sin(advance*Math.PI/2)
    queue[0](p.queue[0],-3.87*(1-advance)-radial*Math.sin(next)*travel,
      y*(1-travel)+(.32+radial*Math.cos(next)*Math.cos(tilt))*travel,
      .47+1.15*advance,.91-.27*advance)
    timer.position.set(-4.34,-.24,.48)
    timer.scale.x=.94*(1-dropping)
    warn.visible=p.grace>0
    warn.position.set(-4.34,-.54,.48)
    warn.scale.x=.94*p.grace/72
    ride(pilot,3.795,1.25,.46,side,{yaw:-.81,lean:.53,stroke:pulse(p,p.feed)})
    const won=s.event.phase==='reveal'?p.score>0:!!p.finish
    progress(p.cleared,p.grace?p.grace/72:1-dropping,won,p.spill||s.event.phase==='reveal'&&!won)
    aim(0,.32)
  }}
}

// Indexed fabric, seams, shadows and rails share the same height function.
// Normals are rebuilt on the moving layer so folds catch the overhead light.
function cloth(root,{T,glow},points,indices,lit=false){
  // The site's trimmed Three build exposes concrete geometry classes.
  const g=new T.BoxGeometry()
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  const vertices=new T.Float32BufferAttribute(new Float32Array(points.length*3),3)
  g.setAttribute('position',vertices)
  g.setIndex(indices)
  const material=lit?new T.MeshStandardMaterial({roughness:.84}):glow.clone()
  material.vertexColors=false
  const mesh=new T.Mesh(g,material)
  mesh.frustumCulled=false
  root.add(mesh)
  return (p,color)=>{
    for(let j=0;j<points.length;j++){
      const [x,z,h]=points[j]
      vertices.setXYZ(j,x,h+sailHeight(p,x,z),z)
    }
    vertices.needsUpdate=true
    if(lit)g.computeVertexNormals()
    material.color.setHex(color)
  }
}

function weave(root,k,e){
  const points=[],indices=[],sectors=96,rings=16
  for(let i=0;i<sectors;i++){
    const {x,z}=sailRim(e,i*tau/sectors)
    for(let j=0;j<=rings;j++){
      points.push([x*j/rings,z*j/rings,0])
      if(j===rings)continue
      const a=i*(rings+1)+j,b=(i+1)%sectors*(rings+1)+j
      indices.push(a,b,a+1,b,b+1,a+1)
    }
  }
  const sheet=cloth(root,k,points,indices,true)
  const binding=[],strip=[],stitches=[],seams=[]
  for(let i=0;i<sectors;i++){
    const {x,z}=sailRim(e,i*tau/sectors)
    binding.push([x,z,.025],[x*.936,z*.936,.025])
    const a=i*2,b=(a+2)%(sectors*2)
    strip.push(a,a+1,b,b,a+1,b+1)
    stitches.push([x*.97,z*.97,.039],[x*.954,z*.954,.039])
    if(i%2===0)seams.push(a,a+1,b,b,a+1,b+1)
  }
  const edge=cloth(root,k,binding,strip)
  const line=cloth(root,k,stitches,seams)
  const ribs=e.ribs.map(rib=>{
    const rails=[],triangles=[]
    for(let i=1;i<rib.length;i++){
      const a=rib[i-1],b=rib[i]
      const l=Math.hypot(a.x-b.x,a.z-b.z)
      const nx=(b.z-a.z)*sail.rib/l,nz=(a.x-b.x)*sail.rib/l
      const start=rails.length
      for(const {x,z} of [a,b])rails.push([x-nx,z-nz,.045],[x,z,.15],[x+nx,z+nz,.045])
      for(let j=start;j<start+2;j++)triangles.push(j,j+3,j+1,j+1,j+3,j+4)
    }
    return cloth(root,k,rails,triangles,true)
  })
  const patches=e.patches.map(({x,z},i)=>{
    const dots=[],faces=[],dash=[]
    for(let j=0;j<32;j++){
      const u=Math.cos(j*tau/32),v=Math.sin(j*tau/32)
      dots.push([x,z,.043],[x+u*sail.patch*.74,z+v*sail.patch*.74,.043],
        [x+u*sail.patch,z+v*sail.patch,.049])
      const a=j*3,b=(a+3)%96
      faces.push(a,b+1,a+1)
      if(j%4!==0)dash.push(a+1,b+1,a+2,b+1,b+2,a+2)
    }
    const base=cloth(root,k,dots,faces)
    const stitch=cloth(root,k,dots,dash)
    return p=>{
      const done=!!(p.mask&1<<i)
      base(p,done?brass:ink)
      stitch(p,done?gold:cream)
    }
  })
  return p=>{
    sheet(p,p.finish?0x3e8faf:0x287fae)
    edge(p,ink)
    line(p,cream)
    ribs.forEach(draw=>draw(p,brass))
    patches.forEach(draw=>draw(p))
  }
}

// A level sight glass keeps the wax path legible when a fold foreshortens
// the near seam. Its marks are in the same unrotated x/z coordinates.
function sight(root,{build,group,glow,T},e){
  const gauge=group(root,-3.94,-2.48,1.5)
  const disk=new T.CylinderGeometry(1,1,1,22)
  const factor=.191
  build(gauge,({add,box})=>{
    box(ink,0,0,0,1.95,1.53,.15)
    box(velvet,0,0,.082,1.88,1.47,.06)
    for(let i=0;i<64;i++){
      const r=sailRim(e,tau*i/64)
      add(disk,aqua,r.x*factor,-r.z*factor,.135,.016,.022,.016,tau/4)
    }
    for(const rib of e.ribs)for(let j=1;j<rib.length;j++){
      const a=rib[j-1],b=rib[j]
      const u=b.x-a.x,v=b.z-a.z
      box(brass,(a.x+b.x)*factor/2,-(a.z+b.z)*factor/2,.135,
        Math.hypot(u,v)*factor,.032,.018,0,0,-Math.atan2(v,u))
    }
  },glow)
  const marks=e.patches.map(({x,z})=>build(gauge,({add})=>{
    add(disk,cream,x*factor,-z*factor,.16,.07,.025,.07,tau/4)
  },glow))
  const wax=build(gauge,({add})=>{
    add(disk,coral,0,0,0,.081,.067,.081,tau/4)
    add(disk,gold,0,0,.043,.044,.042,.044,tau/4)
  },glow)
  return p=>{
    marks.forEach((m,i)=>m.visible=!(p.mask&1<<i))
    wax.position.set(p.x*factor,-p.z*factor,.23)
  }
}

function wing(root,k){
  const {T,build,group,glow}=k
  const pitch=.904,lift=Math.sqrt(1-pitch*pitch)
  const rig=group(root),sailFrame=group(rig)
  sailFrame.rotation.x=Math.asin(pitch)
  const progress=panel(root,k,8)
  const wax=group(sailFrame),plate=new T.CylinderGeometry(1,1,1,24)
  build(wax,({add,ball,box})=>{
    add(plate,ink,0,.033,0,sail.wax,.07,sail.wax)
    add(plate,0xfa7539,0,.106,0,sail.wax,.121,sail.wax)
    ball(gold,0,.175,0,sail.wax*.82,.14,sail.wax*.82)
    ball(cream,-.062,.275,.048,.06,.029,.059)
    for(const d of sides)box(ink,d*.073,.167,.18,.042,.086,.035)
  })
  const shadow=build(sailFrame,({add})=>add(plate,ink,0,.012,0,.307,.023,.287),glow)
  const foot=group(sailFrame)
  const borders=[aqua,coral,cream].map(c=>build(foot,({add})=>{
    add(new T.TorusGeometry(.416,.059,6,28),c,0,.084,0,1,1,1,tau/4)
  },glow))
  build(foot,({add})=>{
    add(plate,ink,0,.012,0,.476,.095,.476)
    add(plate,brass,0,.082,0,.343,.091,.343)
  })
  const origin=build(sailFrame,({add,box})=>{
    add(new T.TorusGeometry(.365,.041,5,24),cream,0,.047,0,1,1,1,tau/4)
    for(let j=0;j<4;j++)box(cream,0,.051,0,.055,.05,.75,0,tau*j/4,0)
  },glow)
  let sheet,detail,hand
  return {width:10.12,top:5.1,bottom:4.37,draw(s,p,pilot,aim,side){
    if(!sheet||hand!==s.event.hand){
      if(sheet){
        for(const old of [sailFrame.getObjectByName('fabric'),root.getObjectByName('sight')]){
          old.traverse(m=>{
            if(m.isMesh){
              m.geometry.dispose()
              if(m.material!==glow)m.material.dispose()
            }
          })
          old.removeFromParent()
        }
      }
      const fabric=group(sailFrame)
      fabric.name='fabric'
      hand=s.event.hand
      sheet=weave(fabric,k,s.event)
      const overview=group(root)
      overview.name='sight'
      detail=sight(overview,k,s.event)
    }
    const height=(x,z)=>sailHeight(p,x,z)
    const weight=Math.hypot(p.tiltX,p.tiltZ)
    const raised=p.finish?.41*clamp((p.tick-p.finish)/24):0
    rig.position.y=.27+raised
    sheet(p)
    detail(p)
    const rim=sailRim(s.event,p.angle),y=height(rim.x,rim.z)
    foot.position.set(rim.x,y,rim.z)
    borders.forEach((m,i)=>m.visible=i===(side<0?2:side))
    const yWax=height(p.x,p.z)
    wax.position.set(p.x,yWax+.04,p.z)
    shadow.position.set(p.x,yWax+.012,p.z)
    const lean=-.19-.022*(p.x*p.tiltX+p.z*p.tiltZ)
    shadow.rotation.set(lean*p.tiltZ,0,-lean*p.tiltX)
    wax.rotation.copy(shadow.rotation)
    origin.visible=Math.hypot(p.x,p.z)>.55
    const up=y+.13
    pilot(rim.x,rig.position.y+lift*up-pitch*rim.z,pitch*up+lift*rim.z,.572,
      {lean:p.tiltX,run:weight,yaw:-.73*Math.cos(p.angle),headPitch:-.86,stroke:p.finish?1:0})
    const won=s.event.phase==='reveal'?p.score>0:!!p.finish
    progress(p.cleared,1-p.tick/792,won,s.event.phase==='reveal'&&!won)
    aim(0,rig.position.y,pitch)
  }}
}
