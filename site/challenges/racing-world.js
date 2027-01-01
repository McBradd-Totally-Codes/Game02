const sides=[-1,1]
const gold=0xffd638, mint=0x46ffb9, red=0xff4060, aqua=0x38dff8, ink=0x142043
const local=(s,i,seat)=>s.local?i<2:i===seat
const clamp=x=>Math.max(0,Math.min(1,x))
const row=(i,n,spacing)=>(i-(n-1)/2)*spacing

export function props(root,id,seats,kit){
  const animate={freight,sling,quarry,hitch}[id](root,seats,kit)
  const tags=kit.hue.slice(0,seats).map(()=>sign(root,kit.T))
  return (s,t,seat,frame)=>{
    animate(s,t,seat,frame)
    // The world rig and the number tag follow the same moving support.
    // Place the local tag first, then fit opponents around occupied spots.
    const occupied=[]
    if(id==='sling'||id==='quarry')frame.pilots.forEach(({x,y,z,scale},i)=>{
      if(!local(s,i,seat))return
      const level=y*frame.lift-z*frame.pitch
      occupied.push({x,y:level+scale*frame.lift,w:scale*1.36,h:scale*1.18})
      if(id==='sling')occupied.push({x,y:level-scale*frame.pitch*1.16-.1,w:1.9,h:.36})
    })
    for(const mine of [true,false])s.players.forEach((p,i)=>{
      if(local(s,i,seat)!==mine)return
      const v=frame.pilots[i]
      v.noMarker=true
      const rank=p.rank?'#'+p.rank:''
      const name=mine?(s.local?'P'+(i+1):'YOU'):String(i+1)
      const text=rank||name
      const h=Math.max((mine?16:14)/frame.unit,mine?.65:.51)
      const projected=v.y*frame.lift-v.z*frame.pitch
      const y=Math.min(frame.ceiling-h/2,projected+v.scale*(1.8*frame.lift+.44*frame.pitch)+h/2)
      const w=h*(text.length===1?1:text.length===2?1.39:1.87)
      const limit=(frame.width-w)/2
      const fits=x=>Math.abs(x)<=limit&&occupied.every(a=>Math.abs(a.y-y)>(a.h+h)*.45||Math.abs(a.x-x)>=(a.w+w)*.48)
      const x=[0,1,-1,2,-2,3,-3,4,-4].map(d=>v.x+d*w).find(fits)??v.x
      occupied.push({x,y,w,h})
      tags[i](frame,text,x,y,h,rank?gold:kit.hue[i],mine,w)
    })
  }
}

// Update one small texture only when its text or color changes. Positions
// are measured on the orthographic image plane, in playfield units.
function sign(root,T){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=80
  const c=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const label=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  root.add(label)
  let last=''
  return (frame,text,x,y,h,color,highlight=false,w=h*(.6*text.length+.7))=>{
    label.visible=!!text
    if(!text)return
    const ratio=w/h
    const key=text+':'+color+':'+highlight+':'+ratio.toFixed(2)
    if(last!==key){
      last=key
      c.clearRect(0,0,canvas.width,canvas.height)
      const tint='#'+color.toString(16).padStart(6,'0')
      // Sample texels at a uniform density so tiny seat numbers survive mipmaps.
      map.repeat.x=80*ratio/canvas.width
      c.fillStyle=highlight?tint:'#101839'
      c.strokeStyle=highlight?'white':tint
      c.lineWidth=6
      c.beginPath()
      c.roundRect(4,4,80*ratio-8,72,34)
      c.fill()
      c.stroke()
      c.font='1000 57px system-ui'
      c.textAlign='center'
      c.fillStyle=highlight?'#0f1937':'white'
      c.fillText(text,40*ratio,60,80*ratio-22)
      map.needsUpdate=true
    }
    label.renderOrder=highlight?30:22
    label.position.set(x,y*frame.lift,-y*frame.pitch)
    label.scale.set(w,h,1)
  }
}

// Only reveal the two route groups when the host has opened the ballot.
function freight(root,seats,{T,build,group,white,dark,glow}){
  const left=-2.64, right=2.64, high=1.5
  const tile=new T.BoxGeometry()
  build(root,({box,add,ball})=>{
    box(0x293666,0,-1.42,.04,11.34,.68,9.97)
    box(0x1187a5,0,-1.13,0,11.12,.32,9.83)
    box(0x325682,0,.34,-3.82,11.13,2.1,2.05)
    box(0x57c7e3,0,high-.17,-3.82,11.18,.34,2.1)
    box(0x293666,0,-.57,3.83,11.17,1.06,2.04)
    box(0x50c1d6,0,-.13,3.83,11.19,.26,2.09)
    for(let j=0;j<28;j++)for(let k=0;k<2;k++)
      add(tile,(j+k)%2?white:dark,row(j,28,.38),.007,3.21+.38*k,.38,.03,.38)
    for(const s of sides){
      const x=5.37*s
      for(const z of [-2.72,3.23]){
        const y=z<0?high:0
        box(dark,x,y+.64,z,.114,1.36,.14)
        ball(gold,x,y+1.38,z,.126)
        for(let j=0;j<3;j++)for(let k=0;k<2;k++)
          add(tile,(j+k)%2?white:dark,x-s*(.16+j*.24),y+1.18-.23*k,z,.24,.23,.09,-.47)
      }
      const rail=left+s*2.37
      box(ink,rail,-.34,0,.35,1.36,5.73)
      box(gold,rail,.38,0,.21,.16,5.75)
      for(let j=-3;j<=3;j++)box(0x5574b8,rail,.31,j*.74,.43,.12,.18)
    }
  })
  const ramp=group(root,right,high/2,0)
  ramp.rotation.x=Math.atan(high/5.6)
  build(ramp,({box})=>{
    box(dark,0,-.21,0,4.96,.36,5.87)
    box(0x865ad6,0,-.096,0,4.86,.19,5.84)
    for(const s of sides){
      box(0xe1adff,2.28*s,.069,0,.18,.19,5.84)
      for(let k=-1;k<=1;k++)box(white,s*.47,.037,k*1.36,1.22,.068,.27,0,s*.454)
    }
  })
  const lift=group(root)
  build(lift,({box})=>{
    box(dark,0,-.21,0,4.58,.36,2.35)
    box(0xfca327,0,-.08,0,4.55,.16,2.32)
    for(const s of sides){
      box(gold,s*2.21,.12,0,.24,.31,2.32)
      for(let j=-3;j<=3;j++)box(dark,j*.54,.02,s*.994,.25,.054,.27,0,.3)
    }
  })
  const alarm=build(lift,({ball})=>{
    for(const s of sides)ball(white,s*2.21,.35,1,.172)
  },glow.clone())
  const spring=new T.TorusGeometry(.244,.058,6,56,Math.PI*8)
  const points=spring.attributes.position
  for(let i=0;i<points.count;i++)points.setZ(i,points.getZ(i)+i%57/56)
  const springs=build(root,({add,box})=>{
    for(const s of sides)add(spring,gold,s*1.44,0,0,1,1,1,-Math.PI/2)
    box(dark,0,0,0,4.29,.1,.8)
  })
  const liftSign=sign(root,T), rampSign=sign(root,T)
  const countdown=build(root,({box})=>box(gold,0,high+.033,-2.991,9.83,.074,.182),glow)
  return (s,t,seat,f)=>{
    const e=s.event, open=e.phase==='reveal'
    const elapsed=open?Math.max(0,e.age-1):0
    countdown.visible=!open
    countdown.scale.x=Math.max(.001,1-e.age)
    const drop=open?s.players.find(p=>p.choice===0)?.progress||0:0
    const strain=e.sunk?Math.sin(drop*Math.PI):0
    const bounce=drop===0?.042*Math.sin(t*5):0
    const y=high*(1-drop)-strain*.86+bounce, z=-1.72+drop*4.45
    lift.position.set(left,y,z)
    springs.position.set(left,-.97,z+.91)
    springs.scale.y=Math.max(.06,y+.72)
    alarm.material.color.setHex(e.sunk?red:mint)
    alarm.scale.setScalar(1+(e.sunk?.14*Math.sin(t*24):0))
    const h=Math.max(.74,17/f.unit)
    const baseline=Math.max(f.floor+h/2,-4.61*f.pitch)
    const w=Math.min(5,h*5.5)
    liftSign(f,open?'Lift '+e.load+'/'+e.capacity:'Lift 1.2s',left,baseline,h,e.sunk?red:gold,false,w)
    rampSign(f,'Ramp 1.8s',right,baseline,h,0xd5acff,false,w)
    const counts=[e.load,open?s.players.filter(p=>p.choice===1).length:0]
    const rows=[0,0]
    s.players.forEach((p,i)=>{
      const v=f.pilots[i]={x:row(i,seats,Math.min(1.8,9.55/seats)),y:high,z:-3.69,scale:seats>5?.65:.81}
      if(!open||p.choice<0)return
      const j=rows[p.choice]++, n=counts[p.choice]
      const line=n>4&&j>=4?1:0
      const lane=row(j%4,Math.min(4,n-line*4),Math.min(1.61,4/Math.min(4,n)))
      const dz=n>4?(line?-.66:.66):0
      const u=clamp(elapsed/.2)
      v.x+=u*((p.choice?right:left)+lane-v.x)
      v.z+=u*((p.choice?-2.42+p.progress*5.3:z)+dz-v.z)
      v.y+=u*((p.choice?high*clamp((2.8-v.z)/5.6):y)-high)+Math.sin(u*Math.PI)*.51
      v.scale=n>4?.47:n>3?.61:.75
    })
  }
}

// Fan out pilots sharing a seam or slipstream. Keep the interaction point
// and wake boundaries at the true simulation coordinates.
function spacing(s,i,seat){
  if(local(s,i,seat)&&!s.local)return 0
  const p=s.players[i]
  let offset=0
  s.players.forEach((q,j)=>{
    if(j===i)return
    const side=(i-j)>0?1:-1
    const strength=clamp(1-Math.hypot(p.x-q.x,p.z-q.z)/1.02)
    offset+=side*(local(s,j,seat)&&!s.local?.69:.31)*strength
  })
  return Math.max(-1.02,Math.min(1.02,offset))
}

function sling(root,seats,{T,build,group,white,dark,glow,hue,tau}){
  const blades=new T.ConeGeometry(.29,.8,5)
  build(root,({add,box})=>{
    box(0x112759,0,-.49,0,10.58,.87,10.98)
    for(let i=-1;i<=1;i++)box(i?0x145377:0x214988,3*i,-.18,0,2.94,.35,10.72)
    for(const s of sides){
      box(0x5167b1,4.89*s,-.15,0,.79,.84,10.72)
      box(aqua,4.61*s,.247,0,.13,.14,10.35)
      for(let i=-3;i<=3;i++)box(0x242b67,4.97*s,.273,i*1.48,.36,.08,.96,0,.22*s)
    }
    const duct=new T.TorusGeometry(.94,.15,7,32)
    for(const x of [-3,0,3]){
      add(duct,0x16437a,x,.29,-4.92,1,1,1,-.65)
      add(duct,aqua,x,.32,-4.87,1,.98,.38,-.65)
    }
  })
  const fans=[-3,0,3].map(x=>{
    const mount=group(root,x,.29,-4.92)
    mount.rotation.x=-.65
    return build(mount,({ball,add})=>{
      ball(0xffb341,0,0,0,.25)
      for(let j=0;j<6;j++){
        const a=j*tau/6
        add(blades,0x70b9e3,-.485*Math.sin(a),.485*Math.cos(a),0,1,1,.6,0,.35,a+.38)
      }
    })
  })
  const wind=Array.from({length:9},()=>build(root,({box})=>{
    for(const s of sides){
      box(0x91d0ec,s*1.5,.014,0,.09,.035,.61)
      box(white,s*4.91,.31,0,.34,.063,.29)
      for(let j=-1;j<=1;j++)box(0x2b79a6,j*3+s*1.09,.014,0,.033,.022,.79)
    }
  },glow))
  const skiffs=hue.slice(0,seats).map(color=>{
    const hull=build(root,({ball,box})=>{
      ball(dark,0,0,-.16,.6,.19,1.04)
      ball(color,0,.082,-.37,.52,.11,.93)
      for(const s of sides){
        box(color,.61*s,0,.274,.34,.38,1.23,0,-.26*s)
        box(white,.64*s,.071,.44,.36,.31,.184,0,-.26*s)
      }
    })
    const jets=build(hull,({ball})=>{
      for(const s of sides){
        ball(aqua,s*.7,0,.81,.16,.16,.98)
        ball(white,s*.7,.082,.69,.096,.105,.87)
      }
    },glow)
    const wake=build(root,({box})=>{
      for(const s of sides){
        box(white,s*.5,0,.5,.026,.035,1)
        for(let j=0;j<5;j++)box(white,s*.175,.018,.163+.17*j,.484,.026,.04,0,-s*.22)
      }
    },glow.clone())
    const meter=build(root,({box})=>box(ink,0,0,0,1.6,.24,.08),glow)
    const charge=build(meter,({box})=>box(white,.5,0,.06,1,.151,.05),glow.clone())
    charge.position.x=-.734
    return {hull,jets,wake,meter,charge}
  })
  return (s,t,seat,f)=>{
    fans.forEach((fan,i)=>fan.rotation.z=t*(i===1?5:-5))
    wind.forEach((m,j)=>m.position.z=(j*1.16+s.event.time*5)%10.44-5.22)
    s.players.forEach((p,i)=>{
      const {hull,jets,wake,meter,charge}=skiffs[i]
      const mine=local(s,i,seat)
      const r=(mine?.82:.67)*(seats>5?.86:1)
      const y=.31+.04*Math.sin(8*t+i)+(p.burst?.24:0)
      const x=p.x+spacing(s,i,seat)
      f.pilots[i]={x,y:y+.174*r,z:p.z,scale:r*.86}
      hull.position.set(x,y,p.z)
      hull.scale.setScalar(r)
      hull.rotation.z=-.021*p.vx
      jets.visible=p.burst>0
      jets.scale.z=1+.13*Math.sin(t*41)
      const drafting=s.players.some((q,j)=>q.wake===i&&local(s,j,seat))
      wake.visible=drafting||!mine
      wake.position.set(p.x,(drafting?.092:.036)+i*.005,p.z)
      wake.scale.set(s.event.wakeWidth,1,Math.min(5.24-p.z,s.event.wakeLength))
      wake.material.color.setHex(drafting?mint:0x459dc4)
      meter.visible=mine||p.charge>0
      meter.rotation.x=-Math.asin(f.pitch)
      meter.position.set(x,y+2*f.pitch,p.z+2*f.lift+.97*r)
      meter.scale.setScalar(mine?1.21:.64)
      charge.visible=p.charge>0||p.burst>0||p.stun>0
      charge.scale.x=1.47*(p.stun?1:p.burst?p.burst/.8:p.charge)
      charge.material.color.setHex(p.stun?red:p.burst?gold:p.charge>=1?mint:aqua)
    })
  }
}

const terrace=level=>(level-3)*.25
function quarry(root,seats,{T,build,group,white,dark,glow,hue}){
  const stone=new T.DodecahedronGeometry(1)
  const crystal=new T.ConeGeometry(1,2,5)
  const block=new T.BoxGeometry()
  build(root,({box,add})=>{
    for(let i=0;i<7;i++){
      const z=3.75-i*1.5, y=terrace(i)
      add(block,0x613b51,0,y-.66,z,9.85,1.21,1.5)
      add(block,i%2?0xb6653f:0xc27848,0,y-.125,z,9.94,.25,1.5)
      add(block,0xf2ac68,0,y-.035,z+.68,9.96,.074,.115)
      for(const s of sides){
        add(stone,0x663746,5.13*s,y-.19,z,.65,.79,.985,.23,i)
        add(stone,0xb56148,5.26*s,y+.14,z,.48,.52,.693,0,-i)
        if(i%2===0)for(let j=0;j<2;j++)
          add(crystal,j?0x79ecf5:0x43a3bb,(5.28-j*.46)*s,y+.53,z,.22,.78-.24*j,.26,0,0,(2*j-1)*s*.38)
      }
    }
    for(let i=0;i<28;i++)add(block,i%2?white:dark,row(i,28,.341),.764,-5.11,.341,.064,.34)
  })
  const gates=Array.from({length:12},(_,i)=>{
    const gate=group(root)
    const lip=build(gate,({box})=>{
      box(dark,0,.197,.091,2.27,.223,.51)
      box(white,0,.31,.096,2.16,.037,.434)
    },glow.clone())
    const fault=build(gate,({box})=>{
      for(let j=-2;j<=2;j++)box(ink,j*.348,.352,.093,.46,.069,.098,0,j%2?.63:-.63)
    },glow)
    const stairs=build(gate,({add,box})=>{
      for(let j=0;j<3;j++)add(block,j%2?0x137e79:0x249e82,0,.05+j*.042,.495-.29*j,2.17,.098+j*.085,.29)
      for(const s of sides)box(mint,s*1.02,.214,.236,.115,.16,.95,.31)
    })
    const flag=group(gate,(i%2?1:-1)*1.076,0,0)
    build(flag,({box,ball})=>{
      box(dark,0,.56,0,.095,1.11,.095)
      ball(gold,0,1.14,0,.097)
    })
    const cloth=build(flag,({box})=>box(white,i%2?.29:-.29,.932,0,.57,.406,.131,-.5),glow.clone())
    return {gate,lip,fault,stairs,flag,cloth}
  })
  const rings=Array.from({length:4},()=>build(root,({ring,box})=>{
    ring(white,0,.354,0,1,.048)
    for(const s of sides)box(white,s*.194,.41,-.12,.577,.13,.21,0,-s*.611)
  },glow.clone()))
  return (s,t,seat,f)=>{
    const {ledges,radius}=s.event
    const pilots=s.local?[s.players[0],s.players[1]]:[s.players[seat]]
    ledges.forEach((pair,l)=>pair.forEach(({x,z,owner,used,progress},j)=>{
      const {gate,lip,fault,stairs,flag,cloth}=gates[2*l+j]
      gate.position.set(x,terrace(l),z)
      lip.visible=fault.visible=progress<1
      lip.scale.x=1-progress*.91
      fault.scale.x=lip.scale.x
      lip.material.color.setHex(owner>=0?hue[owner]:pilots.some(p=>p.level===l)?gold:0xf1b891)
      stairs.visible=progress>0
      stairs.scale.x=Math.max(.001,progress)
      flag.visible=used
      if(used){
        cloth.material.color.setHex(hue[owner])
        cloth.rotation.y=.34*Math.sin(t*6+l)
      }
    }))
    rings.forEach((ring,i)=>{
      const p=pilots[Math.floor(i/2)], j=i%2
      const seam=p&&ledges[p.level]?.[j]
      ring.visible=!!seam&&(!p.cut||seam.owner!==-1)
      if(!ring.visible)return
      ring.position.set(seam.x,terrace(p.level),seam.z)
      ring.scale.set(radius,1,radius)
      ring.material.color.setHex(seam.progress===1?mint:p.near===j?white:s.local?hue[Math.floor(i/2)]:gold)
      ring.position.y+=.035*Math.sin(t*7)
    })
    s.players.forEach((p,i)=>{
      const scale=local(s,i,seat)?.655:seats>5?.42:.51
      f.pilots[i]={x:p.x+spacing(s,i,seat),y:terrace(p.level)+.048,z:p.z,scale}
    })
  }
}

function hitch(root,seats,{T,build,group,white,dark,glow,hue}){
  const rock=new T.DodecahedronGeometry(1)
  build(root,({box,add})=>{
    box(0x3d3071,0,-.95,0,11.69,.814,10.21)
    box(0x865ba9,0,-.65,0,11.55,.59,10.1)
    box(0x29224e,0,-.295,0,11.59,.346,2.54)
    for(const s of sides){
      box(0x403f84,0,-.109,3.96*s,10.87,.336,1.72)
      box(aqua,0,.064,4.705*s,10.66,.071,.12)
      box(0x68c4ff,0,.008,.78*s,11.57,.186,.163)
      for(let j=0;j<7;j++)add(rock,0x58418e,row(j,7,1.7),-.51,s*(1.37+.26*Math.sin(j*3.4)),.49,.29,.44,0,j)
      for(let j=0;j<Math.ceil(seats/2);j++){
        const x=row(j,Math.ceil(seats/2),2.34)
        box(ink,x,.07,3.91*s,1.58,.066,1.24)
        for(const side of sides)box(0x84e5f6,x+.61*side,.112,3.91*s,.093,.036,.77)
      }
    }
  })
  const ties=Array.from({length:13},()=>build(root,({box})=>{
    box(0x775499,0,-.067,0,.338,.143,2.24)
    for(const s of sides)box(gold,0,.045,s*1.07,.172,.122,.204)
  }))
  const engine=group(root,4.4,.68,0)
  build(engine,({box,ball,add})=>{
    ball(0xff484c,.12,0,0,1.3,.711,.8)
    box(white,-.263,0,0,.222,1.363,1.56)
    ball(0x273765,.324,.479,0,.55,.413,.562)
    ball(aqua,.35,.591,0,.465,.358,.48)
    for(const s of sides){
      box(0xff8328,-.706,0,.851*s,.883,.312,.66,0,.47*s)
      add(new T.CylinderGeometry(.225,.356,.665,10),dark,-.963,0,s*.648,1,1,1,0,0,-Math.PI/2)
    }
  })
  const flame=build(engine,({ball})=>{
    for(const s of sides){
      ball(0xff681a,-.51,0,s*.648,.812,.214,.214)
      ball(gold,-.325,.078,s*.648,.61,.173,.173)
    }
  },glow)
  flame.position.x=-1.21
  const steam=build(engine,({ball})=>{
    for(let j=0;j<10;j++)ball(j%2?white:0xffc288,Math.sin(j*6.92),.21*j,Math.cos(j)*1.27,.325+.125*Math.sin(j))
  })
  const meter=group(root,0,.151,-2.6)
  build(meter,({box})=>{
    box(ink,0,0,0,10.83,.66,.16)
    for(let j=-1;j<=1;j++)box(0x595589,2.54*j,0,.1,.066,.5,.067)
    box(red,5.08,0,.13,.135,.821,.07)
  })
  const heat=build(meter,({box})=>box(0xff8736,.5,0,.178,1,.45,.112),glow)
  const next=build(meter,({box})=>box(white,.5,0,.18,1,.461,.114),glow.clone())
  // The seven lamps show distance. The next one fills on the same clock
  // that decides whether tapping can still free a passenger before the post.
  const posts=Array.from({length:7},(_,i)=>{
    const x=row(i,7,1.4)
    const point=build(root,({box})=>box(dark,0,0,0,1.35,.14,.68))
    point.position.set(x,-.248,2.16)
    const fill=build(point,({box})=>box(white,.5,.087,0,1,.056,.416),glow.clone())
    fill.position.x=-.57
    return fill
  })
  const label=sign(root,T)
  const cars=hue.slice(0,seats).map(color=>{
    const car=build(root,({box,ball})=>{
      box(dark,0,0,0,1,.48,1.77)
      box(color,0,.133,0,.95,.43,1.7)
      for(const s of sides){
        ball(white,0,.139,.83*s,.368,.216,.206)
        box(ink,0,.352,.56*s,.737,.072,.216)
      }
    })
    const pod=build(root,({box,ball})=>{
      ball(color,0,0,0,.563,.375,.685)
      box(white,0,.17,0,1.1,.21,.52)
      ball(dark,0,.23,0,.458,.103,.52)
    })
    return {car,pod}
  })
  return (s,t,seat,f)=>{
    const e=s.event, danger=!e.bell&&e.heat+e.riders>e.limit
    const travel=e.post+(e.bell?0:e.progress)
    ties.forEach((tie,i)=>tie.position.x=5.52-(.856*i+travel*6.848)%11.128)
    engine.position.y=.68+.073*Math.sin(14*t)
    engine.rotation.z=e.vent?-.185:.036*Math.sin(6*t)
    flame.visible=!e.vent&&!e.bell
    flame.scale.x=.96+.183*Math.sin(35*t)
    steam.visible=e.vent
    steam.rotation.y=t*2
    meter.rotation.x=-Math.asin(f.pitch)
    heat.position.x=-5.08
    heat.scale.x=Math.max(.001,e.heat/e.limit*10.16)
    // Flash the end of the gauge on overflow instead of drawing beyond it.
    next.position.x=heat.position.x+Math.min(9.72,heat.scale.x)
    next.visible=!e.bell&&!e.vent&&e.riders>0
    next.scale.x=Math.min(5.08-next.position.x,e.riders/e.limit*10.16)
    next.material.color.setHex(danger?(Math.sin(t*11)>.5?white:red):mint)
    posts.forEach((fill,i)=>{
      fill.visible=i<=e.post
      fill.scale.x=1.14*(i<e.post?1:Math.max(.001,e.progress))
      fill.material.color.setHex(i<e.post?mint:danger||e.vent?red:gold)
    })
    const h=Math.max(.78,17/f.unit)
    label(f,e.vent?'Vented!':e.bell?'Bell!':('Post '+e.post+'/7'),0,
      Math.max(f.floor+h/2,-5.25*f.pitch-h/2),h,e.vent||danger?red:gold)
    s.players.forEach((p,i)=>{
      const {car,pod}=cars[i]
      const x=-1.26+row(i,seats,8.43/seats), r=Math.min(1.38,7.86/seats)
      const y=.382+.046*Math.sin(14*t-i*1.4)
      car.position.set(x,y,0)
      car.scale.x=r
      pod.visible=!p.riding
      const u=p.riding?0:clamp((e.time-p.leftAt)/.87)
      const z=(i%2?-1:1)*3.91*u
      const dest=row(Math.floor(i/2),Math.ceil(seats/2),2.34)
      pod.position.set(x+u*(dest-x),.394+1.31*Math.sin(u*Math.PI),z)
      pod.rotation.y=Math.PI*u
      f.pilots[i]=p.riding?{x,y:y+.34,z:0,scale:r*.646}:
        {x:pod.position.x,y:pod.position.y+.32,z,scale:.692}
    })
  }
}
