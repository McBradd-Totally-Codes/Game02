import { shotRadius, passRadius, stakeRadius, saveShot } from './rescue.js'

const gold=0xffd739,mint=0x5fffac,rose=0xff4868,ice=0x64f7ff
const sides=[-1,1]
const local=(s,i,seat)=>s.local?i<2:i===seat

export function props(root,id,seats,kit){
  if(id==='crater')return crater(root,seats,kit)
  if(id==='spark')return spark(root,seats,kit)
  if(id==='keel')return keel(root,kit)
  return lagoon(root,seats,kit)
}

// Unit-length geometry points down +Z. Keep both ends on the host's
// actual coordinates even when the pilots stand on top of one another.
function join(line,a,b,y){
  const x=b.x-a.x,z=b.z-a.z
  line.position.set(a.x,y,a.z)
  line.rotation.y=Math.atan2(x,z)
  line.scale.z=Math.max(.001,Math.hypot(x,z))
}

function sight(root,r,{build,group,dark,glow,white,tau}){
  const base=group(root)
  build(base,({ring})=>ring(dark,0,.062,0,r,.111),glow)
  const rim=build(base,({ring})=>ring(white,0,.132,0,r,.066),glow.clone())
  const arrows=build(base,({box})=>{
    for(let i=0;i<4;i++)for(const side of sides){
      const a=i*tau/4,b=a+side*.16/r
      box(white,(r-.27)*Math.sin(b),.146,(r-.27)*Math.cos(b),.157,.063,.43,0,a+side*.87)
    }
  },rim.material)
  return (point,color,t)=>{
    base.visible=!!point
    if(!point)return
    base.position.set(point.x,0,point.z)
    rim.material.color.setHex(color)
    arrows.scale.setScalar(1+.036*Math.sin(9*t))
  }
}

function badge(root,T,text,side=0,color){
  const canvas=document.createElement('canvas')
  canvas.width=side?256:128
  canvas.height=128
  const c=canvas.getContext('2d')
  c.beginPath()
  if(side){
    c.fillStyle=color
    c.roundRect(side<0?0:28,5,228,118,46)
    c.moveTo(128-92*side,27)
    c.lineTo(128-128*side,64)
    c.lineTo(128-92*side,101)
  }else{
    c.fillStyle='#ffe261'
    c.arc(64,64,58,0,2*Math.PI)
  }
  c.fill()
  if(!side){
    c.strokeStyle='#101831'
    c.lineWidth=10
    c.stroke()
  }
  c.font=side?'1000 91px system-ui':'1000 104px system-ui'
  c.fillStyle=side?'white':'#101831'
  c.textAlign='center'
  c.fillText(text,side?128+14*side:64,side?96:101,208)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  tag.userData.above=tag.userData.below=map
  tag.renderOrder=19
  root.add(tag)
  return tag
}

// Bright links follow the current pair. The smaller lights on the outer
// circuit wind up toward the next pair's starting positions each beat.
function spark(root,seats,kit){
  const {T,build,group,glow,white,dark,hue,tau,placeLabel}=kit
  const step=tau/seats
  build(root,({disk,ring,box})=>{
    disk(0x204872,0,.009,0,5.72,.017)
    disk(0x17375e,0,.023,0,4.71,.009)
    for(const r of [1.4,3.8,4.95,5.58])ring(0x46749e,0,.027,0,r,.029)
    for(let i=0;i<seats;i++){
      const a=i*step
      box(hue[i],5.28*Math.sin(a),.057,5.28*Math.cos(a),.42,.074,.57,0,a)
    }
    disk(dark,0,.15,0,1.05,.29)
    ring(ice,0,.33,0,.973,.065)
  },glow)
  const blades=build(root,({box,ball})=>{
    for(let i=0;i<8;i++){
      const a=i*tau/8
      box(i%2?0x2886b7:white,.536*Math.sin(a),.378,.536*Math.cos(a),.266,.121,.759,0,a+.61,.39)
    }
    ball(gold,0,.46,0,.413,.266,.413)
  })
  const tags=hue.slice(0,seats).map((_,i)=>badge(root,T,i+1))
  const pairs=Array.from({length:Math.floor(seats/2)},()=>{
    const line=build(root,({box})=>box(white,0,0,.5,.114,.074,1),glow.clone())
    const arrow=build(root,({box})=>{
      for(const side of sides)box(white,.14*side,0,0,.46,.115,.161,0,side*.66)
    },line.material)
    const receiver=build(root,({ring})=>ring(white,0,.167,0,.641,.073),line.material)
    const orb=build(root,({ball,box})=>{
      ball(gold,0,0,0,.293)
      ball(white,0,.131,.131,.163)
      for(let i=0;i<6;i++){
        const a=tau*i/6
        box(gold,.396*Math.cos(a),.396*Math.sin(a),0,.204,.098,.105,0,0,a)
      }
    },glow)
    const next=group(root)
    const lights=build(next,({add})=>{
      const bulb=new T.CylinderGeometry(.119,.119,.046,9)
      for(let i=1;i<=6;i++){
        const a=step*i/7
        add(bulb,gold,5.26*Math.sin(a),.097,5.26*Math.cos(a),1,1,1)
      }
    },glow)
    return {line,arrow,receiver,orb,next,lights}
  })
  const sights=sides.map(()=>sight(root,passRadius,kit))
  return (s,t,seat,frame)=>{
    const e=s.event
    blades.rotation.y=t*3
    pairs.forEach(({line,arrow,receiver,orb,next,lights},i)=>{
      const link=e.links[i],a=s.players[link.from],b=s.players[link.to]
      const mine=local(s,link.from,seat)||local(s,link.to,seat)
      const dx=b.x-a.x,dz=b.z-a.z
      line.visible=receiver.visible=!link.used||link.success||a.pulse>0
      arrow.visible=!link.used&&Math.hypot(dx,dz)>1.12
      join(line,a,b,.139)
      line.material.color.setHex(link.success||a.ready?mint:link.used?rose:mine?gold:0x78b6ce)
      const q=.5+.181*Math.sin(9*t)
      arrow.position.set(a.x+dx*q,.242,a.z+dz*q)
      arrow.rotation.y=line.rotation.y
      receiver.position.set(b.x,0,b.z)
      orb.visible=!link.used||link.success
      // Lift the arc toward the camera too, so the spark clears the
      // pilot rigs without drifting away from their hands on screen.
      const f=link.success?1-link.flight/.35:0,arc=Math.sin(Math.PI*f)
      const side=Math.cos((link.from+.5)*step)>=0?1:-1
      const x=a.x+dx*f-.49*side*(1-2*f)
      const z=a.z+dz*f+.24
      orb.position.set(x,.39+1.4*arc+2.5*frame.pitch,z+2.5*frame.lift)
      orb.rotation.set(-.71,0,t*2)
      orb.scale.setScalar((mine?1:.74)*(1+.13*Math.sin(t*11)+arc*.36))
      next.visible=!!e.next[i]
      if(next.visible){
        next.rotation.y=e.next[i].from*step
        lights.geometry.setDrawRange(0,lights.geometry.attributes.position.count*Math.floor(e.progress*7)/6)
      }
    })
    sights.forEach((show,j)=>{
      const p=s.players[j||seat],other=s.players[p.partner]
      show((!j||s.local)&&!p.used&&other,s.local?hue[j]:p.ready?mint:gold,t)
    })
    tags.forEach((tag,i)=>{
      const p=s.players[i]
      tag.visible=!p.used&&p.partner>=0&&!local(s,i,seat)&&local(s,p.partner,seat)
      if(!tag.visible)return
      const size=Math.max(.83,23/frame.unit)
      placeLabel(frame,tag,p.x,1.2,p.z-.16,size,size,p.y,[s.players[p.partner]])
    })
  }
}

function keel(root,{T,build,group,glow,white,dark}){
  const deck=group(root,0,.97)
  build(root,({box,add})=>{
    const axle=new T.CylinderGeometry(.23,.23,9.1,16)
    add(axle,dark,0,.55,0,1,1,1,Math.PI/2)
    for(const sign of sides){
      box(dark,0,-.39,4.09*sign,1.85,1.82,.63)
      box(0x149bbb,0,-.12,4.24*sign,1.48,1.11,.52)
    }
  })
  build(deck,({box,ball})=>{
    box(dark,0,-.38,0,9.55,.72,8.61)
    for(const sign of sides){
      box(0x13afc8,4.73*sign,-.36,0,.67,.84,8.55)
      for(const z of [-3,0,3])box(white,4.73*sign,-.331,z,.69,.89,.61)
      ball(gold,4.71*sign,.053,-3.96,.243)
    }
  })
  build(deck,({box,add})=>{
    const plank=new T.BoxGeometry(1,.024,1)
    for(let j=0;j<11;j++)add(plank,j%2?0x256884:0x1e5d79,0,-.012,3.67-j*.608,8.83,1,.584)
    for(const sign of sides){
      box(white,sign*.45,.029,.634,.06,.021,6.65)
      box(0x49839e,sign*4.21,.033,.634,.066,.021,6.65)
      box(0x8aadc6,0,.072,-3.437+sign*.368,8.54,.103,.115)
    }
    for(let j=0;j<10;j++)box(0x88b2cb,0,.02,3.49-j*.64,.698,.031,.13,0,-.47)
  },glow)
  const ore=build(deck,({box,add})=>{
    box(dark,0,.23,0,1.52,.37,1.29)
    box(0xf54946,0,.371,0,1.47,.36,1.23)
    const rock=new T.DodecahedronGeometry(1)
    add(rock,0xb84962,0,.68,0,.612,.66,.566,.18,.2)
    for(const sign of sides){
      add(rock,0xff9253,.405*sign,.566,.239,.24,.32,.28)
      box(gold,sign*.426,.31,.545,.162,.394,.19,0,0,-.44)
    }
  })
  const mark=build(deck,({box})=>{
    for(const side of sides){
      box(white,side*.365,.032,.629,.098,.032,6.61)
      for(let i=0;i<6;i++)box(white,.652*side,.039,-2.16+1.1*i,.382,.032,.129,0,-side*.72)
    }
  },glow.clone())
  // This spirit level stays horizontal so its limits are readable while
  // the ferry moves. 8 degrees from center is exactly the green boundary.
  const gauge=group(root,0,.54,4.58)
  gauge.rotation.x=-.87
  build(gauge,({box})=>{
    box(dark,0,0,0,8.43,.968,.513)
    box(rose,0,0,.249,8.07,.653,.112)
    box(0x127158,0,0,.299,4.8,.649,.112)
    for(const sign of sides)box(white,sign*2.4,0,.363,.084,.832,.114)
    box(white,0,0,.371,.066,.437,.093)
  },glow)
  const bubble=build(gauge,({ball})=>{
    ball(dark,0,0,.433,.406)
    ball(white,0,0,.554,.328)
  },glow.clone())
  const hold=build(gauge,({box})=>box(mint,0,-.416,.378,4.78,.093,.119),glow)
  // Pilots line up in a single file on the neutral stripe. Point in from
  // the sides to keep every face and the entire gauge clear.
  const tags=['YOU','P1','P2'].map((text,i)=>sides.map(side=>
    badge(root,T,text,side,['#142043','#125774','#ad361f'][i])))
  return (s,t,seat,frame)=>{
    const e=s.event
    deck.rotation.z=e.tilt
    ore.position.set(e.ore/Math.cos(e.tilt),0,-3.437)
    mark.position.x=e.target/Math.cos(e.tilt)
    mark.material.color.setHex(e.level?mint:gold)
    bubble.position.x=e.tilt*54/Math.PI
    bubble.material.color.setHex(e.level?mint:gold)
    hold.scale.x=Math.min(1,Math.max(.001,e.stable/.4))
    const size=Math.max(19/frame.unit,Math.min(.68,38/frame.unit))
    tags.forEach((pair,i)=>{
      const index=i?i-1:seat,p=s.players[index]
      const other=s.players[1-index]
      const side=i&&p.x!==other.x?Math.sign(p.x-other.x):
        Math.abs(p.x)<1?Math.sign(e.target)*(i===2?-1:1):-Math.sign(p.x)
      pair.forEach((tag,j)=>{
        tag.visible=!!s.local===!!i&&side===sides[j]
        if(!tag.visible)return
        frame.pilots[index]={x:p.x,y:p.y,z:p.z,noMarker:true}
        tag.position.set(p.x+side*(size+.46),p.y+.76,p.z)
        tag.scale.set(2*size,size,1)
      })
    })
  }
}

function crater(root,seats,kit){
  const {T,build,group,glow,white,dark,hue,tau}=kit
  const orange=0xff7923,steel=0x7996bd
  build(root,({disk,ring,box,add})=>{
    disk(0x643951,0,.013,0,5.73,.019)
    ring(0xb9614b,0,.021,0,4.91,.035)
    disk(0x482b46,0,.029,0,3.21,.011)
    const stripe=new T.BoxGeometry(1,1,1)
    for(let j=0;j<48;j++){
      const a=tau*j/48
      add(stripe,j%2?0xa1453b:0xff9951,5.35*Math.sin(a),.033,5.35*Math.cos(a),.33,.02,.58,0,a+.5)
      if(!(j%3))box(0x884357,3.25*Math.sin(a),.035,3.25*Math.cos(a),.32,.016,.084,0,a)
    }
  },glow)
  const bot=group(root),shell=group(bot,0,.73,0)
  build(bot,({disk})=>disk(0x2e1c37,0,.051,0,1.05,.019),glow)
  const feet=sides.flatMap(x=>sides.map(z=>{
    const foot=build(bot,({box,ball})=>{
      box(dark,0,.19,0,.55,.33,.51)
      box(orange,0,.38,0,.49,.18,.46)
      ball(steel,-x*.12,.55,0,.21)
    })
    foot.position.set(.79*x,0,.58*z)
    return {foot,x,z}
  }))
  build(shell,({ball,disk,box,add})=>{
    disk(dark,0,-.18,0,1.01,.38)
    ball(orange,0,.04,0,1.01,.78,.99)
    disk(gold,0,.51,0,.799,.16)
    disk(dark,0,.638,0,.576,.13)
    ball(dark,0,.369,.664,.801,.45,.469)
    const horn=new T.ConeGeometry(1,1,7)
    for(const sign of sides){
      add(horn,gold,.663*sign,.62,-.13,.234,.69,.24,0,0,-sign*.47)
      box(steel,sign*.96,.07,0,.22,.36,.53)
      box(dark,sign*.96,.087,0,.25,.16,.26)
    }
  })
  const eyes=build(shell,({box})=>{
    for(const sign of sides)box(rose,sign*.3,.605,1.04,.395,.172,.145,-.74,0,sign*.4)
  },glow.clone())
  const drill=build(shell,({add,ball})=>{
    for(let j=0;j<3;j++){
      const r=.51-j*.13
      add(new T.CylinderGeometry(r-.18,r,.34,7),j%2?steel:white,0,.868+.24*j,0,1,1,1,0,j*.419)
      ball(dark,r-.08,.84+.24*j,0,.066)
    }
  })
  build(bot,({box,disk})=>{
    for(const sign of sides){
      box(dark,0,.38,sign*1.29,.49,.28,.92)
      disk(dark,0,.43,sign*1.75,.53,.54)
      disk(steel,0,.67,sign*1.75,.56,.154)
    }
  })
  const vent=build(bot,({disk,box})=>{
    disk(gold,0,.772,-1.75,.496,.073)
    for(let i=-1;i<=1;i++)box(dark,.127*i,.825,-1.75+.224*i,i?.72:.87,.067,.13,0,.51)
  },glow.clone())
  const arm=build(bot,({box,ring})=>{
    ring(white,0,.779,1.75,.479,.068)
    for(const a of [0,Math.PI/2])box(white,0,.81,1.75,.613,.094,.204,0,a)
  },glow.clone())
  const aim=sight(root,shotRadius,kit)
  const reserve=build(bot,({box})=>{
    for(let j=0;j<24;j++){
      const a=j*tau/24
      box(0x5d98ab,shotRadius*Math.sin(a),.096,1.75+shotRadius*Math.cos(a),.243,.052,.071,0,a)
    }
  },glow)
  const shots=hue.slice(0,seats).map(c=>{
    const line=build(root,({box})=>{
      box(c,0,0,.5,.17,.15,1)
      box(white,0,.068,.5,.084,.09,1)
    },glow)
    const flash=build(root,({ring})=>ring(white,0,0,0,.423,.087),glow.clone())
    return {line,flash}
  })
  return (s,t,seat,frame)=>{
    const e=s.event,{x,z,angle}=e.boss
    bot.position.set(x,0,z)
    bot.rotation.y=angle
    for(const f of feet)f.foot.position.y=.173*Math.max(0,Math.sin(t*12)*f.x*f.z)
    shell.position.y=.73+.06*Math.sin(t*24)
    shell.rotation.y=-angle+.26*Math.sin(4*t)
    shell.rotation.z=e.broken>=3&&e.smash?1.35+.094*Math.cos(t*7):.063*Math.cos(t*12)
    eyes.scale.y=e.smash?.76:1
    drill.rotation.y=t*(e.cracked?4:10)
    vent.material.color.setHex(e.failed||e.cracked?0x71617c:white)
    reserve.visible=saveShot(s,seat)||s.local&&saveShot(s,1)
    arm.material.color.setHex(e.cracked?ice:reserve.visible?0x9affff:0x7ca2c1)
    const target=e.cracked?e.arm:e.vent
    const ready=s.players.some((p,i)=>local(s,i,seat)&&p.ready&&!saveShot(s,i))
    aim(!e.failed&&target,ready?mint:e.cracked?ice:gold,t)
    frame.labels.push({center:target.x,level:.84*frame.lift-target.z*frame.pitch,w:1.1,h:1.05})
    shots.forEach(({line,flash},i)=>{
      const p=s.players[i]
      line.visible=flash.visible=p.pulse>0
      if(!line.visible)return
      const hit=p.missed?p:e.openers.includes(i)?e.vent:e.arm
      line.visible=!p.missed
      join(line,p,hit,.862)
      flash.position.set(hit.x,.91,hit.z)
      flash.scale.setScalar(2.32-6*p.pulse)
      flash.material.color.setHex(p.missed?rose:gold)
    })
  }
}

function lagoon(root,seats,kit){
  const {T,build,group,glow,dark,white,hue,tau}=kit
  build(root,({disk,ring,ball,box})=>{
    disk(0x12788d,0,.013,0,5.73,.017)
    disk(0x0e627e,0,.027,0,4.61,.011)
    for(let j=0;j<24;j++){
      const a=tau*j/24,x=Math.sin(a),z=Math.cos(a)
      box(0x48bdb6,5.08*x,.041,5.08*z,.85,.021,.097,0,a)
      if(j%3)continue
      for(let k=-1;k<=1;k++){
        ball(k?0x118bb2:0x17bca6,5.62*x+.21*k*z,.086,5.62*z-.21*k*x,.248,k?.23:.427,.232)
      }
      ring(0x328aa7,4.22*x,.039,4.22*z,.16,.034)
    }
  },glow)
  const reef=sight(root,stakeRadius,kit)
  const fish=group(root)
  build(fish,({ball,add})=>{
    ball(gold,0,0,0,.677,.641,.628)
    ball(0xfff5b4,0,-.211,.131,.589,.491,.556)
    const spike=new T.ConeGeometry(.116,.291,6)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      add(spike,0xff8135,.697*Math.sin(a),.697*Math.cos(a),0,1,1,1,0,0,-a)
    }
    for(const sign of sides){
      ball(white,sign*.274,.092,.559,.203)
      ball(dark,sign*.259,.087,.69,.126)
      ball(white,sign*.259-.033,.131,.794,.048)
      ball(0xff7358,sign*.422,-.122,.499,.117,.06,.071)
      ball(0xde7040,sign*.224,.395,.42,.074)
    }
    ball(0xff7845,0,-.157,.669,.146,.131,.128)
    ball(dark,0,-.164,.748,.084,.088,.072)
  })
  const fins=sides.map(sign=>{
    const fin=build(fish,({ball})=>ball(0xff8534,sign*.227,0,0,.299,.186,.112))
    fin.position.x=.577*sign
    return fin
  })
  const shadow=build(root,({disk})=>disk(0x164961,0,.053,0,.549,.025),glow)
  const lines=hue.slice(0,seats).map(color=>{
    const buoy=build(root,({ball,disk,ring})=>{
      disk(dark,0,.149,0,.33,.251)
      ring(white,0,.246,0,.431,.072)
      ring(color,0,.289,0,.49,.062)
      disk(white,0,.454,0,.072,.478)
      ball(color,0,.729,0,.256)
    })
    const edge=build(root,({add})=>{
      const cord=new T.CylinderGeometry(1,1,1,9)
      add(cord,white,0,0,.5,.076,1,.076,Math.PI/2)
      for(let j=0;j<10;j++)add(cord,0x93aec2,0,0,(j+.5)/10,.082,.031,.082,Math.PI/2)
    },glow.clone())
    return {buoy,edge}
  })
  return (s,t,seat,frame)=>{
    const e=s.event,{x,z}=e.fish
    frame.labels.push({center:x,level:.92*frame.lift-z*frame.pitch,w:1.44,h:1.4})
    const ready=s.players.some((p,i)=>local(s,i,seat)&&p.ready)
    reef(!e.done&&e.fish,ready?mint:gold,t)
    fish.position.set(x,.92+.09*Math.sin(5*t),z)
    fish.rotation.set(-.82,.43*Math.sin(3*t),.143*Math.sin(4*t))
    fish.scale.setScalar(e.done&&e.inside?1.27:.93+.04*Math.cos(6*t))
    fins.forEach((fin,i)=>fin.rotation.z=sides[i]*.52*Math.cos(t*13))
    shadow.position.set(x,0,z)
    const hull=e.hull,n=hull.length
    lines.forEach(({edge,buoy},i)=>{
      const b=e.buoys.find(v=>v.seat===i)
      buoy.visible=!!b
      if(b){
        buoy.position.set(b.x,0,b.z)
        buoy.scale.setScalar(hull.some(v=>v.seat===i)?1:.61)
      }
      edge.visible=i<(n<3?n-1:n)
      if(!edge.visible)return
      const from=hull[i],to=hull[(i+1)%n]
      const open=(to.x-from.x)*(z-from.z)-(to.z-from.z)*(x-from.x)<=1e-8
      join(edge,from,to,.352)
      edge.material.color.setHex(e.inside?mint:n<3||open?rose:gold)
    })
  }
}
