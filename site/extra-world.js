// Props share the pilots' stage, lights and merged geometry builder. Gameplay
// clocks come from the host state. Local time only drives idle animation.
const mint=0x58ffbd, gold=0xffd235, coral=0xff5b64
const flat=-Math.PI/2

export function extraProps(root,id,seats,kit){
  if(id==='shelter'||id==='meteors')return warnings(root,id==='shelter',kit)
  if(id==='relay')return relay(root,seats,kit)
  if(id==='turf')return circuit(root,seats,kit)
  if(id==='echo')return echo(root,kit)
  if(id==='precision')return gauge(root,kit)
  return ()=>{}
}

function relief(T,points){
  const shape=new T.Shape()
  points.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x,y))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:.03,bevelEnabled:false})
}

// Repeated toys share geometry and material unless the toy changes color.
function copies(root,mesh,n){
  return Array.from({length:n},(_,i)=>{
    if(!i)return mesh
    const instance=mesh.clone()
    root.add(instance)
    return instance
  })
}

function warnings(root,safe,{T,build,group,white,dark,glow,tau}){
  const tile=group(root)
  const count=safe?2:8
  const shield=safe&&relief(T,[[0,.56],[.49,.38],[.42,-.18],[0,-.57],[-.42,-.18],[-.49,.38]])
  build(tile,({disk,ring,box,add})=>{
    disk(safe?0x016969:0x9c163d,0,.012,0,1,.03)
    ring(safe?mint:coral,0,.04,0,.955,.05)
    if(safe){
      add(shield,mint,0,.04,0,1,1,1,flat)
      box(dark,-.16,.077,.07,.27,.03,.115,0,-.78)
      box(dark,.081,.077,.012,.47,.03,.115,0,.88)
    }else{
      for(const a of [-.785,.785])box(white,0,.056,0,.15,.035,1.03,0,a)
    }
  },glow)
  const zones=copies(root,tile,count)
  const clocks=copies(root,build(root,({ring})=>{
    ring(safe?white:gold,0,.084,0,1,.032)
  },glow),count)
  // Protective bubble at the blast, or a falling ember with a hot core.
  const impact=safe
    ? build(root,({ball})=>ball(mint,0,0,0,1,1.27,1),
      new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
    : build(root,({add,ball})=>{
      add(new T.DodecahedronGeometry(.37),0x813650,0,0,0,1,1,1)
      ball(0xff4824,.04,.26,-.1,.318,.405,.291)
      ball(gold,.075,.518,-.072,.213,.463,.176)
      for(let i=0;i<5;i++){
        const a=tau*i/5
        ball(0xff833d,.29*Math.sin(a),.22*Math.cos(a),.23,.084)
      }
    })
  const effects=copies(root,impact,count)
  const flare=safe&&build(root,({ring,box})=>{
    ring(0xff673a,0,.043,0,5.83,.102)
    for(let j=0;j<32;j++){
      const a=tau*j/32
      box(gold,6.04*Math.sin(a),.08,6.04*Math.cos(a),.083,.121,j%2?.28:.536,0,a)
    }
  },new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
  return s=>{
    const flash=s.flash/.28
    if(flare){
      flare.material.opacity=flash||s.progress*s.progress
      flare.scale.setScalar(flash?.23+.77*flash:1)
    }
    zones.forEach((zone,i)=>{
      const point=s.zones[i],clock=clocks[i],fx=effects[i]
      zone.visible=clock.visible=fx.visible=!!point
      if(!point)return
      const {x,z,r}=point
      // Slight depth offsets keep overlapping danger circles stable.
      zone.position.set(x,i*.002,z)
      zone.scale.set(r,1,r)
      clock.position.copy(zone.position)
      const size=flash?1.44-.54*flash:.12+.77*s.progress
      clock.scale.set(size*r,1,size*r)
      if(safe){
        fx.visible=flash>0
        fx.material.opacity=flash*.39
        fx.position.set(x,0,z)
        fx.scale.setScalar(r)
      }else{
        const fall=Math.min(1,(1-s.progress)*3)
        fx.visible=fall<1||flash>0
        fx.scale.setScalar(flash?flash:1-fall*fall)
        fx.position.set(x,flash?.32:.34+fall*3.8,z)
        fx.rotation.z=.28+fall*.75
      }
    })
  }
}

function relay(root,seats,{T,build,group,white,dark,glow,tau}){
  const bolt=relief(T,[[.05,.39],[-.25,-.04],[-.04,-.04],[-.1,-.39],[.25,.07],[.04,.07],[.16,.39]])
  const cell=build(root,({disk,add,box})=>{
    disk(dark,0,.524,0,.169,.182)
    disk(gold,0,0,0,.36,.9)
    for(const sign of [-1,1])disk(dark,0,sign*.427,0,.379,.132)
    box(white,-.192,.042,.298,.061,.53,.044)
    add(bolt,dark,.054,0,.353,.86,.86,1)
  })
  const cells=copies(root,cell,3+seats)
  const station=group(root)
  build(station,({ring,disk,box})=>{
    ring(dark,0,.028,0,1.135,.087)
    ring(mint,0,.081,0,1.123,.061)
    disk(0x076057,0,.023,0,.992,.045)
    for(let j=0;j<4;j++){
      const a=j*tau/4
      for(const side of [-1,1]){
        const x=.128*side,z=.632
        box(mint,x*Math.cos(a)+z*Math.sin(a),.083,z*Math.cos(a)-x*Math.sin(a),.417,.063,.145,0,a-side*.7)
      }
    }
  },glow)
  const docks=copies(root,station,4)
  const drops=copies(root,build(root,({add})=>{
    const arrow=relief(T,[[-.104,.403],[.104,.403],[.104,-.073],[.34,-.073],[0,-.405],[-.34,-.073],[-.104,-.073]])
    add(arrow,white,0,.122,0,1,1,1,flat)
  },glow),4)
  // Keep a pair of lightning signs clear of the center crowd even when
  // all the batteries have a pilot standing directly on top of them.
  const signs=build(root,({add,disk})=>{
    for(const side of [-1,1]){
      const x=side*2.842
      disk(gold,x,.068,.592,.517,.067)
      disk(dark,x,.117,.592,.444,.052)
      add(bolt,gold,x,.16,.592,1.07,1.07,1,flat)
    }
  },glow)
  const pickups=copies(root,build(root,({ring,disk})=>{
    disk(dark,0,.011,0,.6,.04)
    ring(gold,0,.053,0,.577,.064)
    ring(dark,0,.025,0,1.2,.088)
    ring(gold,0,.071,0,1.2,.061)
  },glow),3)
  const hints=copies(root,build(root,({ring})=>ring(white,0,.113,0,1,.049),glow),7)
  return (s,t,seat)=>{
    const carry=s.players[seat].carry
    const mixed=s.local&&s.players[1].carry!==carry
    signs.visible=!carry||mixed
    s.cells.forEach(({x,z},i)=>{
      const battery=cells[i]
      battery.position.set(x,.744+.079*Math.sin(4*t+i),z)
      battery.rotation.set(-.505,.155*Math.sin(t*3+i),.21)
      pickups[i].position.set(x,i*.003,z)
      hints[i].visible=!carry||mixed
      hints[i].position.set(x,0,z)
    })
    s.docks.forEach(({x,z},i)=>{
      docks[i].position.set(x,0,z)
      drops[i].visible=hints[3+i].visible=carry||mixed
      drops[i].position.set(x,.065+.055*Math.sin(t*7),z)
      hints[3+i].position.set(x,0,z)
    })
    const phase=t%1
    hints.forEach(m=>m.scale.setScalar(1.15-.46*phase))
    s.players.forEach((p,i)=>{
      const cargo=cells[3+i]
      cargo.visible=!!p.carry
      cargo.position.set(p.x+(p.x>0?-.57:.57),p.y+1.32,p.z+.58)
      cargo.rotation.set(-.72,0,.27)
      cargo.scale.setScalar(.712)
    })
  }
}

function circuit(root,seats,{T,build,hue,white,dark,glow,tau}){
  const star=relief(T,Array.from({length:10},(_,j)=>{
    const a=tau*j/10,r=j%2?.16:.322
    return [Math.sin(a)*r,Math.cos(a)*r]
  }))
  const pads=copies(root,build(root,({disk,ring})=>{
    disk(dark,0,.019,0,.728,.056)
    ring(0x89a8d1,0,.047,0,.645,.038)
  }),25)
  const fills=copies(root,build(root,({disk})=>disk(white,0,.057,0,.604,.041),glow),25)
  const marks=copies(root,build(root,({add})=>{
    add(star,dark,0,.081,0,1.26,1.26,1,flat)
    add(star,white,0,.115,0,.89,.89,1,flat)
  },glow),25)
  const colors=hue.map(c=>{
    const material=glow.clone()
    material.color.setHex(c)
    return material
  })
  const pulses=copies(root,build(root,({ring})=>ring(white,0,.133,0,2.35,.075),glow),seats)
  return (s,t,seat)=>{
    s.pads.forEach(({x,z,owner},i)=>{
      pads[i].position.set(x,0,z)
      fills[i].position.copy(pads[i].position)
      fills[i].visible=owner>=0
      if(owner>=0)fills[i].material=colors[owner]
      marks[i].position.copy(pads[i].position)
      marks[i].visible=owner===seat||s.local&&owner===1
    })
    s.players.forEach((p,i)=>{
      const pulse=pulses[i]
      pulse.visible=p.pulse>0
      if(!pulse.visible)return
      pulse.material=colors[i]
      pulse.position.set(p.pulseX,0,p.pulseZ)
      pulse.scale.setScalar(Math.max(.01,1-(p.pulse/.35)**2))
    })
  }
}

// Tilt consoles to face the orthographic camera. Leave the lower half of
// the arena clear for player markers and response effects.
function echo(root,{T,build,group,hue,white,dark,glow,tau}){
  const panel=group(root,0,1.29,-3.04)
  panel.rotation.x=-.79
  build(panel,({box})=>box(dark,0,-1.345,0,8.29,.32,.25))
  const timer=build(panel,({box})=>box(white,.5,0,0,1,.155,.21),glow.clone())
  timer.position.set(-4,-1.345,.097)
  const slots=copies(panel,build(panel,({ball})=>{
    ball(0x98c9ff,0,0,0,.921,.921,.244)
    ball(dark,0,0,.111,.835,.835,.21)
  }),5)
  const suns=copies(panel,build(panel,({ball,box})=>{
    ball(gold,0,0,.338,.447,.447,.134)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      box(gold,.615*Math.cos(a),.615*Math.sin(a),.337,.219,.115,.121,0,0,a)
    }
    for(const x of [-.143,.143])ball(dark,x,.014,.46,.047,.087,.023)
  },glow),5)
  const crescent=new T.Shape()
  crescent.moveTo(.012,.624)
  crescent.bezierCurveTo(-.955,.524,-.54,-1.029,.487,-.357)
  crescent.bezierCurveTo(-.041,-.327,-.296,.191,.012,.624)
  const moons=copies(panel,build(panel,({add,box})=>{
    add(new T.ExtrudeGeometry(crescent,{depth:.092,bevelEnabled:false}),0x8aeaff,0,0,.351,1,1,1)
    for(const angle of [0,Math.PI/2])box(white,.326,.183,.365,.114,.417,.074,0,0,angle)
  },glow),5)
  // Keep replies independent in shared play. Each row has a pilot-colored
  // indicator and only reveals that player's hits and misses.
  const replies=[0,1].map(()=>{
    const dots=copies(panel,build(panel,({ball})=>ball(white,0,0,0,.127),glow.clone()),5)
    const hits=copies(panel,build(panel,({box})=>{
      box(mint,-.16,-.081,0,.38,.129,.09,0,0,-.78)
      box(mint,.129,.027,0,.683,.129,.09,0,0,.86)
    },glow),5)
    const misses=copies(panel,build(panel,({box})=>{
      for(const a of [-.78,.78])box(coral,0,0,0,.759,.141,.09,0,0,a)
    },glow),5)
    return {dots,hits,misses}
  })
  return (s,t,seat)=>{
    replies.forEach(({dots},j)=>dots[0].material.color.setHex(hue[j||seat]))
    timer.scale.x=8*Math.max(.001,1-s.progress)
    timer.material.color.setHex(s.showing?gold:mint)
    slots.forEach((slot,i)=>{
      const visible=i<s.code.length
      const x=(i-(s.code.length-1)/2)*2.017
      slot.visible=visible
      slot.position.x=suns[i].position.x=moons[i].position.x=x
      suns[i].visible=s.showing&&s.code[i]===0
      moons[i].visible=s.showing&&s.code[i]===1
      replies.forEach(({dots,hits,misses},j)=>{
        const p=s.players[j||seat],active=visible&&!s.showing&&(!j||s.local)
        const answer=p.answers[i],y=s.local?(j?-.311:.311):0
        const dot=dots[i],hit=hits[i],miss=misses[i]
        dot.position.set(x-(s.local?.392:0),y,.383)
        dot.visible=active&&(s.local||answer==null)
        dot.scale.setScalar(i===p.next?1.34+.31*Math.sin(t*9):.72)
        hit.position.set(x+(s.local?.121:0),y,.383)
        miss.position.copy(hit.position)
        hit.visible=active&&answer===true
        miss.visible=active&&answer===false
      })
    })
  }
}

function gauge(root,{T,group,build,marker,hue,white,dark,glow}){
  const panel=group(root,0,1.175,-2.86)
  panel.rotation.x=-.79
  const span=9
  const position=fraction=>(fraction-.5)*span
  build(panel,({box,ball})=>{
    box(dark,0,0,0,10.19,2.315,.63)
    box(0x3b5393,0,0,.207,9.911,2.117,.327)
    box(dark,0,0,.363,9.368,1.126,.138)
    for(const s of [-1,1]){
      for(let i=0;i<=20;i++)box(white,position(i/20),s*.748,.37,.047,i%5?.173:.348,.062)
      for(const x of [-4.745,4.745])ball(gold,x,s*.735,.35,.109)
    }
  })
  // The green band and gold center use exactly the two scoring windows.
  const target=build(panel,({box,add})=>{
    box(mint,0,0,.461,span*.24,.926,.059)
    box(gold,0,0,.517,span*.09,.928,.061)
    const circle=new T.CircleGeometry(1,32)
    for(const [i,r] of [.366,.295,.205,.113].entries()){
      add(circle,i%2?white:0xa52c28,0,0,.55+i*.005,r,r,1)
    }
  },glow)
  const arrow=relief(T,[[-.311,.34],[0,0],[.311,.34]])
  const needle=build(panel,({box,add})=>{
    box(dark,0,0,.577,.174,1.33,.072)
    box(white,0,0,.631,.09,1.41,.048)
    for(const side of [-1,1]){
      add(arrow,dark,0,side*.511,.588,1.334,1.42,1,0,0,side===1?0:Math.PI)
      add(arrow,white,0,side*.598,.645,1,1,1,0,0,side===1?0:Math.PI)
    }
  },glow)
  const locks=[0,1].map(()=>{
    const m=build(panel,({ball})=>ball(dark,0,0,0,.235),glow)
    const dot=build(m,({ball})=>ball(white,0,0,.096,.177),glow.clone())
    const badges=['0','+1','+2'].map((label,j)=>{
      const badge=marker(root,label,['#ad2637','#086551','#ad5400'][j])
      badge.material.map.offset.y=.219
      badge.material.map.repeat.y=.781
      badge.scale.set(1.87,.852,1)
      return badge
    })
    return {m,dot,badges}
  })
  return (s,t,seat)=>{
    target.position.x=position(s.bull)
    needle.position.x=position(s.needle)
    locks.forEach(({m,dot,badges},i)=>{
      const p=s.players[i||seat]
      dot.material.color.setHex(hue[i||seat])
      m.visible=(!i||s.local)&&p.lock>=0&&p.cooldown>0
      m.position.set(position(p.lock),i?.301:-.301,.773)
      m.scale.setScalar(Math.min(1,p.cooldown*6))
      badges.forEach((badge,j)=>{
        badge.visible=m.visible&&j===p.lockPoints
        badge.position.set(p.x,0,3.61)
      })
    })
  }
}
