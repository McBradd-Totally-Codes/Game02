// The host decides what is visible. Local time drives only cosmetic motion.
const gold=0xffd328, mint=0x61ffb3, pink=0xff5b75, ice=0x7beaff
const tilt=-Math.asin(.71)

export function props(root,id,seats,kit){
  if(id==='cache')return garden(root,kit)
  if(id==='tracker')return drift(root,kit)
  const animate=id==='decoder'?bloom(root,kit):count(root,kit)
  const ballots=votes(root,id,seats,kit)
  return (s,t,seat)=>{
    animate(s.event,t)
    ballots(s,seat)
  }
}

// All copies share the same merged geometry. Tint only the changing parts.
function copies(root,n,mesh){
  return Array.from({length:n},(_,j)=>{
    if(!j)return mesh
    const copy=mesh.clone()
    root.add(copy)
    return copy
  })
}

function badge(T,points){
  const path=new T.Shape()
  points.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x,y))
  path.closePath()
  return new T.ExtrudeGeometry(path,{depth:.07,bevelThickness:.025,bevelSize:.024,bevelSegments:2})
}

function tints(glow,colors){
  return colors.map(color=>{
    const material=glow.clone()
    material.color.setHex(color)
    return material
  })
}

// A separate clock for each question, stopping at the answer deadline.
function timer(panel,y,width,{build,dark,glow,white}){
  build(panel,({box})=>box(dark,0,y,.388,width+.227,.218,.152),glow)
  const bar=build(panel,({box})=>box(white,.5,0,0,1,.121,.067),glow.clone())
  bar.position.set(-width/2,y,.483)
  return e=>{
    bar.visible=e.timeLeft>0
    bar.scale.x=width*e.timeLeft
    bar.material.color.setHex(e.timeLeft<.21?pink:gold)
  }
}

function verdicts(root,n,{build,glow}){
  const hit=copies(root,n,build(root,({box})=>{
    box(mint,-.113,-.059,.205,.128,.25,.072,0,0,.82)
    box(mint,.065,.006,.205,.128,.437,.072,0,0,-.699)
  },glow))
  const miss=copies(root,n,build(root,({box})=>{
    for(const a of [-.79,.79])box(pink,0,0,.205,.129,.511,.072,0,0,a)
  },glow))
  return (i,visible,correct,anchor)=>{
    hit[i].visible=visible&&correct
    miss[i].visible=visible&&!correct
    if(!visible)return
    const mark=correct?hit[i]:miss[i]
    mark.position.copy(anchor.position)
    mark.rotation.copy(anchor.rotation)
    mark.scale.copy(anchor.scale)
  }
}

function token(root,{build,white,glow,dark}){
  return build(root,({ball})=>{
    ball(dark,0,0,0,.401,.401,.1)
    ball(white,0,0,.056,.351,.351,.081)
    ball(dark,0,0,.114,.307,.307,.06)
  },glow.clone())
}

function garden(root,kit){
  const {T,build,dark,white,glow,hue,tau}=kit
  const beds=copies(root,8,build(root,({disk,ring,ball})=>{
    disk(0x0e3952,0,.032,0,1.09,.058)
    ring(0x18bc86,0,.077,0,.93,.108)
    disk(0x783d5f,0,.047,0,.85,.06)
    for(let j=0;j<7;j++){
      const a=tau*j/7+.28
      ball(j%2?0x72e343:0xa9f54b,.935*Math.sin(a),.134,.935*Math.cos(a),.124,.11,.139)
      ball(0xbb745a,.637*Math.sin(a),.077,.637*Math.cos(a),.093,.052,.086)
    }
    for(const side of [-1,1])ball(0x3cca89,.157*side,.194,0,.235,.119,.146,.53*side)
  }))
  const rims=copies(root,8,build(root,({ring})=>ring(white,0,.112,0,1,.055),glow))
  const colors=tints(glow,[gold,hue[0],hue[1],white])
  const crystal=copies(root,8,build(root,({add,ball,box})=>{
    const gem=new T.ConeGeometry(.488,.713,6)
    add(gem,0xff9b08,0,-.237,0,1,1,1,Math.PI)
    add(gem,gold,0,.337,0,1,.61,1)
    for(const x of [-.123,.123])ball(dark,x,.013,.435,.045,.09,.043)
    for(const s of [-1,1]){
      box(white,s*.57,s*.27,0,.08,.332,.08)
      box(white,s*.57,s*.27,0,.271,.08,.08)
    }
  }))
  // Shared-keyboard pilots keep independent dig histories, left and right.
  const results=[0,1].map(()=>({marks:copies(root,8,token(root,kit)),verdict:verdicts(root,8,kit)}))
  return ({players,event:e,local},t,seat,frame)=>{
    const a=players[seat], b=local&&players[1]
    const look=-Math.asin(frame.pitch)
    results.forEach(({marks},j)=>marks[0].material.color.setHex(hue[j||seat]))
    e.pads.forEach(({x,z},i)=>{
      beds[i].position.set(x,0,z)
      const lit=e.phase!=='play'&&e.glints.includes(i)
      const near=p=>p&&!p.dug.includes(i)&&Math.hypot(p.x-x,p.z-z)<=e.radius
      const first=near(a), second=near(b)
      const rim=rims[i], gem=crystal[i]
      rim.visible=lit||e.phase==='play'&&(first||second)
      rim.position.set(x,0,z)
      rim.material=colors[lit?0:!b||first&&second?3:first?1:2]
      rim.scale.set(e.radius,1,e.radius)
      gem.visible=lit
      gem.position.set(x,.93+.104*Math.cos(6*t),z)
      gem.rotation.set(look,.28*Math.cos(t*4),.1*Math.sin(t*5))
      if(lit)frame.labels.push({center:x,level:.93*frame.lift-z*frame.pitch,w:1,h:1})
      results.forEach(({marks,verdict},j)=>{
        const p=j?b:a
        const mark=marks[i]
        mark.visible=!!p&&p.dug.includes(i)
        mark.position.set(x+(b?(j?.403:-.403):0),.283+2.4*frame.pitch,z+1.02+2.4*frame.lift)
        mark.rotation.x=look
        verdict(i,mark.visible,p&&p.found.includes(i),mark)
      })
    })
  }
}

// Try below the pilot first. A drone, a teammate or a second verdict can
// already occupy that space, so reserve a clear spot for the whole reveal.
function placeResult(mark,p,side,players,frame){
  const {floor,ceiling,width,pitch,lift,labels}=frame
  const x=p.x, y=-p.z*pitch
  const offsets=[[side*.48,-1.13],[-side*.48,-1.13],[side*1.19,-.3],[-side*1.19,-.3],
    [side*1.21,.74],[-side*1.21,.74],[0,-1.62]]
  const open=([dx,dy])=>Math.abs(x+dx)<width/2-.48&&y+dy>floor+.48&&y+dy<ceiling-.48&&
    !labels.some(o=>Math.abs(o.center-x-dx)<o.w/2+.48&&Math.abs(o.level-y-dy)<o.h/2+.48)
  const [dx,dy]=offsets.find(pair=>open(pair)&&!players.some(q=>
    Math.abs(q.x-x-pair[0])<1&&Math.abs(lift-q.z*pitch-y-pair[1])<1.04
  ))||offsets.find(open)||offsets[0]
  mark.position.set(x+dx,3.1*pitch+dy*lift,p.z+3.1*lift-dy*pitch)
  labels.push({center:x+dx,level:y+dy,w:.95,h:.95})
}

function drift(root,kit){
  const {T,build,dark,white,glow,tau}=kit
  const drones=copies(root,4,build(root,({ball,box})=>{
    ball(dark,0,0,0,.59,.451,.497)
    ball(0xc29bff,0,.088,0,.561,.427,.478)
    ball(dark,0,0,.196,.469,.34,.375)
    for(const side of [-1,1]){
      ball(ice,side*.159,.023,.55,.071,.127,.041)
      box(white,side*.601,0,0,.206,.309,.317)
      ball(0xff6d98,side*.737,0,0,.098,.097,.125)
    }
  }))
  const zones=copies(root,4,build(root,({ring})=>{
    ring(dark,0,.034,0,1,.052)
    ring(0x93d7ff,0,.089,0,1,.029)
  },glow))
  const lock=build(root,({ring,box})=>{
    ring(gold,0,.186,0,1,.064)
    for(let j=0;j<8;j++){
      const a=tau*j/8
      box(white,.823*Math.sin(a),.156,.823*Math.cos(a),.072,.048,.17,0,a)
    }
  },glow)
  const pointer=build(root,({add,ball})=>{
    const arrow=badge(T,[[-.46,.221],[0,-.242],[.46,.221]])
    add(arrow,dark,0,0,0,1.21,1.35,1)
    add(arrow,gold,0,0,.095,1,1,1)
    for(const s of [-1,1])ball(gold,.582*s,.123,0,.081)
  },glow)
  const markers=[token(root,kit),token(root,kit)]
  const verdict=verdicts(root,2,kit)
  return ({event:e,players,local},t,seat,frame)=>{
    lock.visible=pointer.visible=e.phase!=='play'
    const look=-Math.asin(frame.pitch)
    const bob=.054*Math.sin(7*t)
    e.orbs.forEach(({x,z},i)=>{
      // Float just in front of the pilots, projected at the center of
      // each ring so a crowd can't conceal the drones as they cross.
      const drone=drones[i], zone=zones[i]
      drone.position.set(x,2.18*frame.pitch+bob,z+2.18*frame.lift+.13)
      drone.rotation.x=look
      drone.scale.setScalar(e.phase==='reveal'?.77:1)
      frame.labels.push({center:x,level:-(z+.13)*frame.pitch,w:1.23,h:.89})
      zone.position.set(x,i*.004,z)
      zone.scale.set(e.radius,1,e.radius)
      if(i===e.target){
        lock.position.set(x,0,z)
        lock.scale.copy(zone.scale)
        lock.rotation.y=2*t
        pointer.position.set(x,.77*frame.lift+.24*frame.pitch,z-.77*frame.pitch+.24*frame.lift)
        pointer.rotation.x=look
        pointer.scale.setScalar(1+.09*Math.sin(t*9))
      }
    })
    const target=e.orbs[e.target]
    markers.forEach((mark,j)=>{
      const p=players[j?1:seat]
      mark.visible=e.phase==='reveal'&&(!j||!!local)
      if(mark.visible)placeResult(mark,p,j?1:-1,players,frame)
      mark.material.color.setHex(kit.hue[j||seat])
      mark.rotation.x=look
      mark.scale.setScalar(1.11+.07*Math.sin(10*t))
      verdict(j,mark.visible,Math.hypot(p.x-target.x,p.z-target.z)<=e.radius,mark)
    })
  }
}

// On lane stages a small voting window fits between the boots and the HUD.
// Hide opponents' answers until scoring, even when bots decide early.
function votes(root,id,seats,kit){
  const {T,build,glow,dark,white,hue}=kit
  const arrow=badge(T,[[0,.259],[.229,.038],[.079,.038],[.079,-.221],[-.079,-.221],[-.079,.038],[-.229,.038]])
  const plaques=hue.slice(0,seats).map(color=>{
    const card=build(root,({box})=>{
      box(dark,0,0,0,1.042,.868,.164)
      box(color,0,0,.057,.972,.799,.134)
      box(dark,0,0,.114,.857,.697,.105)
    },glow)
    card.rotation.x=tilt
    return card
  })
  const arrows=copies(root,seats,build(root,({add})=>add(arrow,white,0,0,.211,1,1,1),glow))
  const verdict=verdicts(root,seats,kit)
  return ({event:e,players,local},seat)=>{
    const reveal=e.phase==='reveal'
    players.forEach(({x,choice},i)=>{
      const card=plaques[i], vote=arrows[i]
      card.visible=reveal||(local?i<2:seat===i)
      card.position.set(x,.313,4.64)
      vote.visible=card.visible&&!reveal&&choice>=0
      vote.position.copy(card.position)
      vote.rotation.set(tilt,0,choice===(id==='decoder'?0:1)?0:Math.PI)
      verdict(i,reveal,choice===e.answer,card)
    })
  }
}

function count(root,kit){
  const {T,group,build,glow,dark,white,tau}=kit
  const sky=group(root,0,2.32,-1.42)
  sky.rotation.x=tilt
  const clock=timer(sky,-1.792,7.64,kit)
  build(sky,({box,ball})=>{
    box(0x452c7d,0,0,0,10.783,3.977,.421)
    box(0xb788fb,0,0,.093,10.631,3.82,.36)
    box(dark,0,0,.19,10.417,3.611,.282)
    for(const side of [-1,1]){
      box(0xcfa9ff,side*5.437,0,0,.274,1.78,.259)
      for(let j=-1;j<=1;j++)ball(white,side*5.449,j*.507,.093,.103)
    }
  })
  const star=badge(T,Array.from({length:10},(_,i)=>{
    const r=i%2?.354:.706
    return [r*Math.sin(i*tau/10),r*Math.cos(i*tau/10)]
  }))
  const stars=copies(sky,10,build(sky,({add,ball})=>{
    add(star,0xff8b11,0,0,0,1.054,1.054,1)
    add(star,gold,0,.031,.076,.93,.93,1)
    for(const side of [-1,1]){
      ball(dark,side*.123,.008,.191,.046,.099,.037)
      ball(0xff7c38,side*.231,-.061,.19,.058,.034,.022)
    }
    ball(white,-.245,.185,.179,.092,.035,.028)
  },glow))
  const planets=copies(sky,10,build(sky,({ball,add})=>{
    ball(0x1b9bcc,0,0,0,.424)
    ball(ice,0,.134,0,.411,.112,.411)
    ball(0x4260bd,0,-.171,0,.397,.088,.397)
    add(new T.TorusGeometry(.648,.055,7,36),ice,0,0,0,1,1,1,1.321)
  }))
  return (e,t)=>{
    clock(e)
    const reveal=e.phase==='reveal'
    e.items.forEach(({x,y,star},i)=>{
      const mesh=star?stars[i]:planets[i]
      stars[i].visible=star
      planets[i].visible=!star
      mesh.position.set(x,(y-2.5)*.926,.876)
      mesh.rotation.z=(star?0:-.39)+.12*Math.sin(t*3+i)
      mesh.scale.setScalar(!reveal?1:star?1.073:.53)
    })
  }
}

function bloom(root,kit){
  const {group,build,glow,white,dark}=kit
  const panel=group(root,0,2.216,-1.341)
  panel.rotation.x=tilt
  const clock=timer(panel,-1.903,3.091,kit)
  build(panel,({box,ball})=>{
    box(dark,0,0,0,4.49,4.42,.439)
    box(white,0,0,.086,4.34,4.293,.383)
    box(0x132648,0,0,.216,4.109,4.076,.29)
    for(const s of [-1,1]){
      box(dark,2.442*s,0,0,.87,2.04,.286)
      box(0xff5682,2.439*s,0,.093,.668,1.851,.318)
      for(let j=-1;j<=1;j++)box(white,2.461*s,j*.426,.269,.313,.151,.041)
      box(dark,2.835*s,1.091,0,.169,1.291,.166,0,0,-s*.436)
      ball(0xff799a,3.11*s,1.677,0,.287)
    }
  })
  const bits=copies(panel,25,build(panel,({box})=>box(white,0,0,0,.64,.64,.189),glow))
  const colors=tints(glow,[0x506998,0x1a3050,0x62f5ea,gold])
  const signals=copies(panel,6,build(panel,({box})=>{
    for(const s of [-1,1])box(ice,s,0,0,.059,1,.043)
  },glow))
  return (e,t)=>{
    clock(e)
    e.cells.forEach((value,i)=>{
      const light=bits[i], on=value===1
      light.material=colors[on&&e.phase==='reveal'?3:value+1]
      light.position.set((i%5-2)*.711,(2-Math.floor(i/5))*.711,.464+(on?.13:0))
      light.scale.setScalar(value<0?.63+.069*Math.cos(t*7+i):1)
    })
    signals.forEach((signal,i)=>{
      signal.scale.set(3.244+.392*i,.812+.486*Math.cos(t*7-i),1)
    })
  }
}
