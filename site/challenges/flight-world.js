const gold=0xffdc32, mint=0x55ffc1, orange=0xff9635, red=0xff4259
const local=(s,i,seat)=>s.local?i<2:i===seat

export function props(root,id,seats,kit){
  if(id==='slingshot')return pitch(root,seats,kit)
  if(id==='boost')return race(root,seats,kit)
  return docks(root,seats,id==='tether',kit)
}

// The two courses use the same pad positions. Light only the next scoring
// ring for this device. Gold is a shared destination when both pilots agree.
function docks(root,seats,tow,kit){
  const {T,build,white,dark,hue,glow,tau}=kit
  const move=tow?satellites(root,seats,kit):skates(root,seats,kit)
  const base=build(root,({add,box,disk,ring})=>{
    if(tow){
      ring(dark,0,.014,0,.95,.085)
      ring(0x9372db,0,.064,0,.929,.039)
      disk(0x3d306a,0,.042,0,.616,.03)
      return
    }
    const pad=new T.CylinderGeometry(1,1,1,8)
    add(pad,dark,0,.013,0,1.096,.041,1.096,0,Math.PI/8)
    add(pad,0x12547a,0,.042,0,.96,.019,.96,0,Math.PI/8)
    for(const side of [-1,1]){
      for(let j=-1;j<=1;j++)box(0x58bfdc,.281*j,.062,.743*side,.148,.021,.172,0,-.37)
    }
  },glow)
  const symbol=build(base,({box,ring,ball})=>{
    if(tow){
      ring(white,0,.066,0,.405,.061)
      ball(white,0,.091,0,.156)
      for(const sign of [-1,1])box(white,.524*sign,.077,0,.25,.053,.105)
    }else{
      box(white,0,.079,0,.67,.04,.139)
      for(const sign of [-1,1])box(white,.28*sign,.079,0,.164,.04,.89)
    }
  },glow.clone())
  const inactive=symbol.material
  inactive.color.setHex(tow?0xb99ae8:0x69bfde)
  const pads=Array.from({length:8},(_,i)=>{
    if(!i)return {base,symbol}
    const copy=base.clone()
    root.add(copy)
    return {base:copy,symbol:copy.children[0]}
  })
  const targets=[0,1].map(()=>{
    const edge=build(root,({ring})=>ring(white,0,.09,0,.976,.093),glow.clone())
    const pointers=build(edge,({add})=>{
      const tip=new T.ConeGeometry(.18,.315,4)
      for(let i=0;i<4;i++){
        const a=i*tau/4
        add(tip,white,Math.sin(a)*1.26,.136,Math.cos(a)*1.26,1,1,1,-Math.PI/2,a)
      }
    },edge.material)
    return {edge,pointers}
  })
  return (s,t,seat)=>{
    const {pads:points,radius}=s.event
    const first=s.players[seat].next,second=s.players[1].next
    const split=s.local&&first!==second
    pads.forEach(({base,symbol},i)=>{
      const {x,z}=points[i]
      base.position.set(x,0,z)
      base.scale.set(radius,1,radius)
      symbol.material=i===first?targets[0].edge.material:
        split&&i===second?targets[1].edge.material:inactive
    })
    targets.forEach(({edge,pointers},i)=>{
      edge.visible=!i||!!split
      if(!edge.visible)return
      const pad=pads[i?second:first].base
      edge.position.copy(pad.position)
      edge.scale.copy(pad.scale)
      edge.material.color.setHex(split?hue[i]:gold)
      const pulse=1+.065*Math.sin(t*7)
      pointers.scale.set(pulse,1,pulse)
    })
    move(s,t,seat)
  }
}

function skates(root,seats,{build,white,hue,dark,glow}){
  const skids=hue.slice(0,seats).map(c=>{
    const deck=build(root,({box,ball})=>{
      for(const sign of [-1,1]){
        box(dark,.38*sign,.083,0,.214,.14,.99)
        box(c,.38*sign,.124,0,.229,.096,.784)
        ball(white,.38*sign,.117,.435,.091)
      }
    })
    const spray=build(deck,({ball})=>{
      for(const sign of [-1,1]){
        ball(0x94ecff,.38*sign,.088,-.95,.074,.074,.536)
        ball(white,.24*sign,.087,-.71,.039,.041,.32)
      }
    },glow)
    const brake=build(root,({ring,box})=>{
      ring(white,0,.125,0,.755,.078)
      for(const sign of [-1,1])box(white,.775*sign,.162,0,.166,.12,.581)
    },glow.clone())
    return {deck,spray,brake}
  })
  return (s,t,seat)=>skids.forEach(({deck,spray,brake},i)=>{
    const p=s.players[i]
    deck.position.set(p.x,0,p.z)
    deck.rotation.y=p.angle
    spray.scale.z=Math.max(.01,Math.min(1.3,Math.hypot(p.vx,p.vz)/5))
    brake.visible=p.brake>0||p.charge>0
    brake.position.copy(deck.position)
    brake.scale.setScalar(.94+.24*p.charge)
    brake.material.color.setHex(p.charge>0?mint:local(s,i,seat)?white:hue[i])
  })
}

function satellites(root,seats,{build,white,dark,hue,glow}){
  const tow=hue.slice(0,seats).map(c=>{
    const wire=build(root,({box})=>{
      box(dark,0,0,0,.116,.083,1)
      box(c,0,.043,0,.068,.06,1)
    },glow)
    const probe=build(root,({box,ball})=>{
      ball(c,0,0,0,.316)
      ball(dark,0,.133,.166,.247,.144,.156)
      for(const sign of [-1,1]){
        ball(white,.088*sign,.227,.267,.039,.063,.036)
        box(c,.415*sign,0,0,.341,.127,.413)
        for(const z of [-.103,.103])box(0x263672,.445*sign,.068,z,.224,.052,.161)
      }
      ball(white,0,.309,-.129,.091)
    })
    const beacon=build(root,({ring})=>ring(white,0,0,0,.62,.061),glow.clone())
    return {wire,probe,beacon}
  })
  return (s,t,seat)=>tow.forEach(({wire,probe,beacon},i)=>{
    const p=s.players[i],{x,z}=p.orb
    const mine=local(s,i,seat)
    wire.position.set((x+p.x)/2,.246,(z+p.z)/2)
    wire.rotation.y=Math.atan2(x-p.x,z-p.z)
    wire.scale.set(mine?1.4:.77,1,Math.max(.001,Math.hypot(x-p.x,z-p.z)))
    probe.position.set(x,.31+.039*Math.sin(6*t+i),z)
    probe.rotation.z=.176*Math.sin(4*t+i)
    probe.scale.setScalar(mine?1:.704)
    beacon.visible=mine
    beacon.material.color.setHex(s.local?hue[i]:white)
    beacon.position.set(x,.166,z)
    beacon.scale.setScalar(1+.076*Math.sin(t*8))
  })
}

// The basket moves while a gift is airborne. Keep the aiming line attached
// to the live launcher, and give each airborne parcel its own ground shadow.
function pitch(root,seats,{T,build,group,glow,hue,white,dark,tau,marker,placeLabel}){
  const launchZ=3.7,goalZ=-3.3
  build(root,({box,disk,ring})=>{
    box(dark,0,.049,goalZ,10,.146,.525)
    for(let i=-9;i<=9;i++)box(0x83caff,i*.5,.125,goalZ,.104,.031,i%2?.184:.341)
    disk(dark,0,.117,launchZ,1.018,.228)
    ring(orange,0,.241,launchZ,.878,.103)
  })
  const launcher=group(root,0,.476,launchZ)
  build(launcher,({box,ball})=>{
    box(0xf64b78,0,0,-.76,1.046,.714,2.158)
    box(dark,0,.031,-1.646,1.187,.857,.33)
    box(white,0,.06,-1.656,1.22,.866,.146)
    for(const side of [-1,1]){
      ball(gold,.498*side,0,-.286,.236)
      for(const z of [-.54,-.95])box(white,side*.147,.367,z,.435,.068,.142,0,-.632*side)
    }
  })
  const basket=group(root,0,0,goalZ)
  build(basket,({disk,ring,box})=>{
    disk(0x913650,0,.296,0,1.255,.32)
    ring(0xff5861,0,.506,0,1.297,.124)
    for(let j=0;j<20;j++){
      const a=tau*j/20
      box(j%2?white:red,1.236*Math.sin(a),.331,1.236*Math.cos(a),.235,.381,.136,0,a)
    }
  })
  build(basket,({ring,disk})=>{
    disk(dark,0,.477,0,1.238,.039)
    disk(mint,0,.51,0,1.178,.028)
    disk(dark,0,.535,0,.73,.026)
    disk(gold,0,.558,0,.65,.024)
    ring(white,0,.544,0,1.362,.052)
  },glow)
  const guide=build(root,({ball})=>{
    for(let i=4;i<13;i++)ball(white,0,0,i/14,.083,.08,.012)
  },glow)
  const aim=build(root,({ring,box})=>{
    ring(dark,0,0,0,.365,.13)
    ring(white,0,.083,0,.37,.082)
    for(let i=0;i<4;i++){
      const a=tau*i/4
      box(dark,.544*Math.sin(a),0,.544*Math.cos(a),.18,.12,.524,0,a)
      box(white,.541*Math.sin(a),.09,.541*Math.cos(a),.105,.087,.441,0,a)
    }
  },glow)
  const shots=hue.slice(0,seats).map(c=>{
    const gift=build(root,({ball,box})=>{
      box(c,0,0,0,.633,.55,.61)
      box(c,0,.18,0,.706,.182,.674)
      box(white,0,0,0,.119,.588,.695)
      box(white,0,0,0,.729,.588,.115)
      for(const sign of [-1,1])ball(gold,.097*sign,.336,0,.148,.078,.092,.47*sign)
    })
    const shadow=build(root,({disk})=>disk(dark,0,.069,0,.26,.03),glow)
    const band=build(root,({add})=>add(new T.TorusGeometry(.566,.056,6,32),white,0,0,0,1,1,1,-.79),glow.clone())
    return {gift,shadow,band}
  })
  const awards=['#125774','#ad361f'].map(color=>
    ['Miss','+1','+2'].map(text=>marker(root,text,color)))
  return (s,t,seat,frame)=>{
    const {aim:x,target,radius}=s.event
    const angle=Math.atan2(x,goalZ-launchZ)
    launcher.rotation.y=angle+Math.PI
    guide.position.set(0,.698,launchZ)
    guide.rotation.y=angle
    guide.scale.z=Math.hypot(x,goalZ-launchZ)
    basket.position.x=target
    basket.scale.set(radius/1.4,1,radius/1.4)
    aim.position.set(x,.716,goalZ)
    awards.forEach((labels,i)=>{
      const p=s.players[i||seat]
      const size=Math.max(18/frame.unit,.81)
      const offset=s.local?(i?.92:-.92):0
      labels.forEach((label,j)=>{
        label.visible=(!i||!!s.local)&&!!(p.shield||p.stun)&&p.award===j
        if(label.visible)placeLabel(frame,label,target+offset,2,goalZ,size*1.76,size)
      })
    })
    shots.forEach(({gift,shadow,band},i)=>{
      const p=s.players[i],shot=p.shot
      gift.visible=shadow.visible=!!shot
      band.visible=!!shot&&local(s,i,seat)
      if(!shot)return
      const scale=band.visible?1:.674
      gift.position.set(shot.x,shot.y,shot.z)
      gift.scale.setScalar(scale)
      gift.rotation.set(-.52,.2*Math.sin(i+t*5),.42*Math.sin(shot.z*1.62))
      shadow.position.set(shot.x,0,shot.z)
      shadow.scale.setScalar(scale)
      band.material.color.setHex(s.local?hue[i]:white)
      band.position.copy(gift.position)
    })
  }
}

// Each bend is a half disk. Keep the coasting zone precisely between the
// ends of the two straights, even where the inner lanes turn more sharply.
function race(root,seats,{T,build,white,dark,hue,glow}){
  const half=new T.CylinderGeometry(1,1,1,45,1,false,0,Math.PI)
  const block=new T.BoxGeometry(1,1,1)
  build(root,({box,add})=>{
    function track(y,r,straight,bend){
      add(block,straight,0,y,0,5.2,.014,2*r)
      for(const sign of [-1,1])add(half,bend,2.6*sign,y,0,r,.014,r,0,sign>0?0:Math.PI)
    }
    track(.036,3.37,dark,dark)
    track(.048,3.259,mint,orange)
    track(.06,3.133,0x145055,0x743948)
    track(.075,.932,mint,orange)
    track(.089,.831,dark,dark)
    for(const side of [-1,1]){
      for(let j=0;j<14;j++){
        const a=(j+.5)*Math.PI/14
        const x=Math.sin(a),z=Math.cos(a)
        add(block,j%2?orange:white,side*(2.6+3.265*x),.086,3.265*z,.435,.034,.189,0,side*a+Math.PI/2)
        box(0xba6255,side*(2.6+2.036*x),.082,2.036*z,.24,.03,.08,0,side*a+Math.PI/2)
      }
      for(let j=-2;j<=2;j++)for(const sign of [-1,1]){
        box(mint,j*.8,.087,side*2.035+sign*.312,.164,.029,.796,0,side*sign*.598)
      }
      for(let i=0;i<8;i++)for(let j=0;j<2;j++){
        add(block,(i+j)%2?dark:white,side*(2.455-j*.268),.082,side*(1.073+.271*i),.271,.032,.272)
      }
    }
  },glow)
  const rockets=hue.slice(0,seats).map(color=>{
    const sled=build(root,({box,ball})=>{
      box(dark,0,.129,0,.805,.234,1.258)
      ball(color,0,.192,.444,.403,.231,.5)
      for(const sign of [-1,1]){
        box(color,.366*sign,.212,-.277,.28,.232,.808)
        box(white,.366*sign,.229,-.36,.294,.243,.151)
      }
    })
    const flame=build(sled,({ball})=>{
      for(const sign of [-1,1]){
        ball(orange,.36*sign,.24,-.428,.139,.14,.592)
        ball(gold,.36*sign,.292,-.322,.106,.115,.421)
      }
    },glow)
    const skid=build(sled,({ball})=>{
      for(let j=0;j<4;j++)ball(white,Math.sin(j*4)*.29,.318,-.8-.28*j,.246-.032*j)
    })
    return {sled,flame,skid}
  })
  const panels=[0,1].map(()=>{
    const dial=build(root,({box})=>box(0x3e527b,0,.135,0,4.5,.04,.445),glow)
    const lamp=build(dial,({ball})=>ball(white,-2.647,.154,0,.273),glow.clone())
    const speed=build(dial,({box})=>box(white,.5,.172,0,1,.035,.36),glow.clone())
    const limit=build(dial,({box})=>box(white,0,.218,0,.083,.036,.493),glow)
    return {dial,lamp,speed,limit}
  })
  return (s,t,seat)=>{
    panels.forEach(({dial,lamp,speed,limit},i)=>{
      dial.visible=!i||!!s.local
      if(!dial.visible)return
      const p=s.players[i||seat]
      dial.position.z=s.local?(i?.32:-.32):0
      lamp.material.color.setHex(hue[i||seat])
      speed.position.x=-2.25
      speed.scale.x=Math.max(.001,p.speed*.45)
      speed.material.color.setHex(p.stun?red:p.warning?orange:mint)
      limit.position.x=-2.25+s.event.limit*.45
    })
    rockets.forEach(({sled,flame,skid},i)=>{
      const p=s.players[i]
      sled.position.set(p.x,.104,p.z)
      sled.rotation.y=p.angle+(p.stun?.66*Math.sin(t*26):0)
      sled.scale.setScalar(seats>6?.526:seats>4?.67:.84)
      flame.visible=!!p.speed&&!p.stun
      flame.position.z=-.646
      flame.scale.z=(p.shield?1.6:p.speed*.104)*(1+.13*Math.sin(t*39+i))
      skid.visible=!!p.stun
      skid.scale.setScalar(.95+.156*Math.sin(t*21))
    })
  }
}
