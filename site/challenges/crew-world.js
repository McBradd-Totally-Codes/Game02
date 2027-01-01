import { blastRadius, nearby } from './crew.js'

// Deadlines, hits and role changes all come from the host simulation.
// Only the toys' idle motions and short bursts use the local clock.
const mint=0x53ffc3, gold=0xffd548, rose=0xff5585, sky=0x55e8ff, slate=0x586f9c
const sides=[-1,1]
const local=(s,seat,i)=>s.local?i<2:i===seat

export function props(root,id,seats,kit){
  if(id==='bridge')return switches(root,seats,kit)
  if(id==='rescue')return patrol(root,seats,kit)
  return concertOrWorkshop(root,seats,kit,id==='duet')
}

// Share the merged geometry between stations. Tint only the independent lights.
function copy(parent,mesh,tint=false){
  const m=mesh.clone()
  if(tint)m.material=mesh.material.clone()
  parent.add(m)
  return m
}

// Use the same lettering as the HUD. The switch numbers sit flush on the
// contacts, while role names are always face-on, even in narrow lanes.
function lettering(T,text,background){
  const canvas=document.createElement('canvas')
  canvas.width=background?320:128
  canvas.height=128
  const ctx=canvas.getContext('2d')
  if(background){
    ctx.fillStyle=background
    ctx.beginPath()
    ctx.roundRect(0,0,320,128,46)
    ctx.fill()
  }
  ctx.fillStyle=background?'white':'#142043'
  ctx.font=(background?102:142)+'px Lilita, sans-serif'
  ctx.textAlign='center'
  ctx.fillText(text,canvas.width/2,background?99:112,canvas.width-18)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

function switches(root,seats,{T,build,group,glow,hue,dark,white,tau}){
  const wheel=group(root)
  build(wheel,({disk,ring,box})=>{
    disk(dark,0,.03,0,1,.05)
    ring(slate,0,.06,0,.89,.05)
    for(const side of sides)box(slate,side*.34,.065,0,.52,.04,.72)
  },glow)
  const lamps=sides.map(side=>build(wheel,({box})=>box(white,side*.34,.09,0,.41,.04,.58),glow.clone()))
  const rim=build(wheel,({ring})=>ring(mint,0,.084,0,.91,.072),glow)
  const plate=group(root)
  build(plate,({disk,ring})=>{
    disk(dark,0,.038,0,1,.071)
    ring(0x365674,0,.081,0,.675,.056)
  })
  build(plate,({disk,ring})=>{
    disk(white,0,.099,0,.606,.057)
    ring(white,0,.09,0,.88,.055)
  },glow)
  const cable=build(root,({box})=>box(white,0,.026,.5,.169,.042,1),glow)
  const plane=new T.CircleGeometry(.567,32)
  const pads=hue.slice(0,seats).map((_,i)=>{
    const base=i?copy(root,plate):plate
    const button=base.children[1],lead=i?copy(root,cable):cable
    button.material=lead.material=glow.clone()
    const symbol=new T.Mesh(plane,new T.MeshBasicMaterial({map:lettering(T,String(i+1)),transparent:true}))
    symbol.rotation.x=-Math.PI/2
    root.add(symbol)
    return {base,button,lead,symbol}
  })
  const guides=sides.map(()=>{
    const target=build(root,({box,ring})=>{
      ring(dark,0,.108,0,1,.078)
      ring(white,0,.154,0,1,.041)
      for(let i=0;i<4;i++){
        const a=i*tau/4
        for(const side of sides){
          const x=side*.117,z=1.125
          box(white,x*Math.cos(a)+z*Math.sin(a),.189,z*Math.cos(a)-x*Math.sin(a),.38,.082,.127,0,a+side*.76)
        }
      }
    },glow)
    const pointer=build(root,({box})=>{
      for(const side of sides){
        box(dark,side*.17,0,0,.59,.08,.252,0,side*.73)
        box(white,side*.17,.06,0,.51,.07,.138,0,side*.73)
      }
    },glow)
    return {target,pointer}
  })
  return (s,t,seat,frame)=>{
    const e=s.event,lit=e.pads.filter(p=>p.lit)
    // Give the shared lights and the local target room before world.js
    // decides whether the pilot tag fits above or below its owner.
    frame.labels.push({center:0,level:0,w:1.34,h:.72})
    rim.visible=lit.length>=2
    lamps.forEach((lamp,i)=>lamp.material.color.setHex(lit[i]?mint:slate))
    pads.forEach(({base,button,symbol,lead},i)=>{
      const {x,z,r,lit}=e.pads[i]
      const p=s.players[i],d=Math.hypot(p.x-x,p.z-z)
      base.position.set(x,0,z)
      base.scale.set(r,1,r)
      symbol.visible=!lit&&d>r
      symbol.position.set(x,.135,z)
      if(symbol.visible&&local(s,seat,i))frame.labels.push({center:x,level:.135*frame.lift-z*frame.pitch,w:1,h:.91})
      button.position.y=lit?-.018:0
      button.material.color.setHex(lit?mint:local(s,seat,i)&&d<=r?gold:hue[i])
      lead.rotation.y=Math.atan2(x,z)
      lead.scale.z=Math.hypot(x,z)
    })
    guides.forEach(({target,pointer},j)=>{
      const i=j||seat,p=s.players[i],{x,z,r,lit}=e.pads[i]
      const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
      target.visible=(!j||s.local)&&!lit
      target.position.set(x,0,z)
      target.scale.setScalar(r*(1.02+.036*Math.sin(t*8)))
      pointer.visible=target.visible&&d>r
      const u=Math.min(.73,(.96+.08*Math.sin(9*t))/d)
      pointer.position.set(p.x+u*dx,.216,p.z+u*dz)
      pointer.rotation.y=Math.atan2(dx,dz)
    })
  }
}

function patrol(root,seats,{T,build,group,glow,hue,white,dark,tau}){
  // A passenger inside a rescue capsule.
  const pod=group(root)
  build(pod,({ball,box})=>{
    ball(white,0,0,0,.79,.88,.51)
    ball(dark,0,.04,.22,.706,.672,.391)
    ball(0x72f9e2,0,.04,.329,.581,.547,.36)
    for(const side of sides){
      ball(dark,.174*side,.061,.672,.067,.132,.05)
      ball(rose,.322*side,-.082,.634,.077,.054,.035)
      ball(0x1ec5ab,.711*side,-.29,0,.204,.45,.235,-.42*side)
    }
    box(dark,0,-.113,.695,.111,.061,.041)
    ball(white,-.236,.334,.611,.096,.049,.052,.61)
  })
  const shield=build(root,({ring,disk})=>{
    disk(white,0,.041,0,1.024,.054)
    ring(white,0,.069,0,1.122,.055)
  },glow.clone())
  const drone=build(root,({add,ball,box})=>{
    ball(0xcd1851,0,0,0,.515)
    ball(dark,0,0,.187,.461,.337,.354)
    for(const side of sides)box(gold,side*.17,0,.524,.247,.113,.065,0,0,.48*side)
    const spike=new T.ConeGeometry(.171,.34,6)
    for(let j=0;j<8;j++){
      const a=tau*j/8
      add(spike,0xff8043,-.561*Math.sin(a),.561*Math.cos(a),0,1,1,1,0,0,a)
    }
  })
  const pip=build(root,({ball})=>ball(white,0,0,0,.142,.142,.072),glow)
  const bracket=build(root,({ring})=>ring(white,0,.072,0,.85,.067),glow)
  const burst=build(root,({box})=>{
    for(let i=0;i<10;i++){
      const a=tau*i/10
      box(i%2?mint:gold,-Math.sin(a),Math.cos(a),0,.131,.434,.14,0,0,a)
    }
  },glow)
  const enemies=Array.from({length:4},(_,i)=>{
    const face=group(root)
    if(i)copy(face,drone)
    else face.add(drone)
    build(face,({box})=>box(dark,0,.681,.542,.847,.409,.16))
    const hits=sides.map(side=>{
      const dot=copy(face,pip,true)
      dot.position.set(side*.19,.682,.645)
      return dot
    })
    return {face,hits,mark:copy(root,bracket,true),sparks:i?copy(root,burst):burst,dead:false,start:0}
  })
  root.remove(pip,bracket)
  const wave=build(root,({ring})=>ring(white,0,.13,0,blastRadius,.061),glow)
  const shots=hue.slice(0,seats).map(()=>copy(root,wave,true))
  const ranges=sides.map(()=>copy(root,wave,true))
  root.remove(wave)
  return (s,t,seat,frame)=>{
    const e=s.event,flash=e.flash/.2
    const first=nearby(e,s.players[seat],seat),second=s.local&&nearby(e,s.players[1],1)
    pod.position.set(e.pod.x+flash*.12*Math.sin(67*t),.73+.086*Math.sin(t*4),e.pod.z)
    pod.rotation.set(-Math.asin(frame.pitch),0,.07*Math.cos(3*t))
    frame.labels.push({center:e.pod.x,level:pod.position.y*frame.lift-e.pod.z*frame.pitch,w:1.4,h:1.29})
    shield.position.set(e.pod.x,0,e.pod.z)
    shield.material.color.setHex(flash?rose:mint)
    shield.scale.setScalar(1+flash*.24)
    ranges.forEach((ring,j)=>{
      const i=j||seat,p=s.players[i]
      ring.visible=!j||!!s.local
      ring.position.set(p.x,.007*j,p.z)
      ring.material.color.setHex(s.local?hue[i]:white)
    })
    shots.forEach((shot,i)=>{
      const p=s.players[i]
      shot.visible=p.pulse>0
      if(!shot.visible)return
      shot.position.set(p.x,.18,p.z)
      shot.material.color.setHex(hue[i])
      shot.scale.setScalar(1-(p.pulse/.28)**2)
    })
    enemies.forEach((enemy,i)=>{
      const {face,hits,mark,sparks}=enemy,target=e.threats[i]
      face.visible=!!target&&!target.dead
      if(target?.dead&&!enemy.dead){
        enemy.start=t
        sparks.position.set(target.x,.69,target.z)
        sparks.rotation.x=pod.rotation.x
      }
      enemy.dead=!!target?.dead
      const age=t-enemy.start
      sparks.visible=enemy.dead&&age<.29
      if(sparks.visible)sparks.scale.setScalar(.36+age*3)
      mark.visible=false
      if(!face.visible)return
      const {x,z}=target
      face.position.set(x,.621+.053*Math.sin(10*t+i),z)
      face.rotation.set(pod.rotation.x,0,.11*Math.sin(8*t+i))
      hits.forEach((dot,j)=>{
        const on=target.hits[j]!=null
        dot.material.color.setHex(on?hue[target.hits[j]]:slate)
        dot.scale.setScalar(on?1.16:.74)
      })
      frame.labels.push({center:x,level:face.position.y*frame.lift-z*frame.pitch+.16,w:1.07,h:1.47})
      mark.position.set(x,i*.012,z)
      mark.visible=first===target||second===target
      mark.material.color.setHex(target.hits.length?mint:gold)
    })
  }
}

// Face the paired consoles toward the lane camera. Keep the role strip
// below the pilots so neither P1/P2 pointers nor a jump can obscure it.
function concertOrWorkshop(root,seats,kit,duet){
  const {T,build,group,dark,white,glow}=kit
  const stage=group(root,0,1.42,-2.25)
  stage.rotation.x=-.79
  const update=duet?concert(stage,kit):workshop(stage,seats,kit)
  const names=duet?['Call','Reply']:['Supply','Build']
  const tags=names.map((name,j)=>new T.SpriteMaterial({map:lettering(T,name,j?'#a32265':'#15568d')}))
  const width=Math.min(1.89,8/(seats-1)-.114)
  const examples=group(root)
  examples.visible=false
  const shell=build(examples,({box})=>box(dark,0,0,0,width,1.42,.134),glow)
  const border=build(examples,({box})=>box(white,0,0,-.08,width+.084,1.51,.12),glow)
  const check=build(examples,({box})=>{
    box(mint,-.18,-.06,0,.39,.139,.095,0,0,-.78)
    box(mint,.113,.039,0,.652,.139,.095,0,0,.87)
  },glow)
  const rest=build(examples,({box})=>{
    for(const side of sides)box(0xbbcaec,.122*side,0,0,.129,.41,.12)
  },glow)
  const miss=build(examples,({box})=>{
    for(const side of sides)box(rose,0,0,0,.645,.152,.122,0,0,.785*side)
  },glow)
  const icons=duet?[build(examples,({ball,box})=>{
    ball(mint,-.074,-.1,0,.208,.142,.11,.42)
    box(mint,.077,.073,0,.113,.426,.11)
    box(mint,.193,.216,0,.282,.14,.11,0,0,-.31)
  },glow)]:parts(examples,kit)
  const stations=Array.from({length:seats},()=>{
    const base=group(root)
    base.rotation.x=stage.rotation.x
    copy(base,shell)
    const edge=copy(base,border,true)
    const symbols=[miss,check,rest,...icons].map(icon=>{
      const m=copy(base,icon)
      m.position.set(0,-.288,.154)
      return m
    })
    const label=new T.Sprite(tags[0])
    label.position.set(0,.345,.169)
    label.scale.set(width-.053,.583,1)
    base.add(label)
    return {base,edge,symbols,label}
  })
  return (s,t,seat)=>{
    update(s,t)
    stations.forEach(({base,edge,symbols,label},i)=>{
      const p=s.players[i]
      base.position.set(p.x,1.54,5.31)
      const index=p.missed?0:p.hit?1:!p.ready?2:duet?3:3+p.part
      symbols.forEach((m,j)=>m.visible=index===j)
      label.material=tags[Number(p.role===names[1])]
      edge.material.color.setHex(p.missed?rose:p.hit?mint:p.ready?gold:local(s,seat,i)?white:slate)
    })
  }
}

function concert(stage,{T,build,group,glow,dark,white}){
  // A pair of radio hosts trade a pulse. The illuminated part of the
  // timeline is the scoring window, independent of the browser frame rate.
  const bar=new T.BoxGeometry()
  build(stage,({box,add})=>{
    add(bar,dark,0,-.852,0,9.39,.41,.263)
    add(bar,slate,0,-.852,.148,9,.209,.09)
    add(bar,mint,9*(.58-.5),-.852,.202,9*.68,.209,.079)
    box(dark,0,.348,0,4.48,1.677,.442)
  },glow)
  const beat=build(stage,({box})=>{
    box(dark,0,0,0,.26,.591,.14)
    box(white,0,0,.073,.155,.534,.095)
  },glow)
  const radios=sides.map((side,j)=>{
    const color=j?rose:sky
    const radio=group(stage,side*3.403,.415,0)
    build(radio,({ball,box})=>{
      box(dark,0,0,0,2.281,1.724,.624)
      box(color,0,.042,.166,2.087,1.542,.611)
      box(dark,0,0,.391,1.768,1.111,.327)
      for(const side of sides){
        box(gold,side*1.092,-.016,.113,.344,.786,.57)
        ball(white,side*.462,.066,.559,.109,.206,.082)
        ball(color,side*.596,-.127,.562,.101,.045,.065)
      }
      box(white,0,.694,.463,.454,.094,.117)
    })
    const halo=build(radio,({box})=>box(color,0,0,-.289,2.525,1.951,.311),glow)
    const mouth=build(radio,({ball})=>ball(color,0,-.134,.562,.154,.155,.073),glow)
    return {radio,halo,mouth}
  })
  const light=build(stage,({box})=>box(white,0,0,0,.201,1,.194),glow.clone())
  const meter=Array.from({length:13},(_,i)=>{
    const m=i?copy(stage,light):light
    m.position.set((i-6)*.306,.35,.227)
    return m
  })
  return (s,t)=>{
    const {progress,reply}=s.event
    beat.position.set(9*(progress-.5),-.852,.279)
    radios.forEach(({radio,halo,mouth},j)=>{
      const turn=!!reply===!!j
      const active=s.players.some(p=>p.role===(j?'Reply':'Call')&&p.hit)
      halo.visible=turn
      mouth.scale.y=active?1.28:turn?.72+.33*Math.sin(19*t):.24
      radio.scale.setScalar(turn?1.03+.044*Math.sin(10*t):.845)
      radio.rotation.z=turn?.045*Math.sin(10*t):0
    })
    const open=s.players.some(p=>p.ready)
    const sent=s.players.some(p=>p.hit&&p.role===(reply?'Reply':'Call'))
    light.material.color.setHex(sent?mint:open?reply?rose:sky:slate)
    meter.forEach((bar,i)=>{
      const phase=i*(reply?-1:1)-12*progress
      bar.scale.y=.138+(open||sent?1.085:.289)*Math.abs(Math.cos(phase*.8))
    })
  }
}

function parts(parent,{build,glow,white}){
  const panel=build(parent,({box})=>{
    box(sky,0,0,0,.828,.563,.114)
    for(const x of [-.247,0,.247])for(const y of [-.115,.115])
      box(0x2153b5,x,y,.062,.204,.184,.063)
  },glow)
  const coil=build(parent,({box})=>{
    box(white,0,0,0,.723,.2,.127)
    for(const x of [-.192,0,.192])box(0xff9e36,x,0,.07,.129,.535,.243,0,0,-.19)
  },glow)
  return [panel,coil]
}

function workshop(stage,seats,kit){
  const {T,build,group,white,dark,glow}=kit
  const count=Math.floor(seats/2)
  const satellite=group(stage)
  build(satellite,({box,ball})=>{
    box(dark,0,0,0,1.991,.154,.151)
    box(white,0,0,0,.853,1.08,.51)
    box(dark,0,0,.221,.728,.758,.211)
    box(gold,0,.546,0,.594,.133,.352)
    for(const side of sides)ball(mint,side*.141,0,.342,.058,.13,.034)
    ball(0xf77749,0,-.532,0,.251,.155,.216)
  })
  const [panel,coil]=parts(satellite,kit)
  const other=copy(satellite,panel)
  panel.position.set(-.968,0,.149)
  other.position.set(.968,0,.149)
  coil.position.set(0,.832,.138)
  const width=9.91/count
  const bar=new T.BoxGeometry()
  const lamp=build(stage,({box})=>box(white,0,0,0,.531,.163,.11),glow)
  const stations=Array.from({length:count},(_,i)=>{
    const toy=i?copy(stage,satellite):satellite
    const x=(i-(count-1)/2)*width
    toy.position.x=x
    const [,wing,antenna,second]=toy.children
    wing.material=second.material=glow.clone()
    antenna.material=glow.clone()
    const timer=build(stage,({add})=>add(bar,gold,.5,0,0,1,.098,.096),glow)
    build(stage,({add})=>add(bar,dark,x,-.971,0,width-.14,.237,.195),glow)
    timer.position.set(x-(width-.32)/2,-.969,.11)
    const lamps=Array.from({length:3},()=>copy(stage,lamp,true))
    return {toy,timer,lamps,wing,antenna}
  })
  stage.remove(lamp)
  return (s,t)=>{
    stations.forEach(({toy,timer,lamps,wing,antenna},i)=>{
      const team=s.players.filter(p=>p.station===i)
      const sent=team.some(p=>p.hit&&p.role==='Supply')
      const done=team.some(p=>p.hit&&p.role==='Build')
      const panel=team.some(p=>p.part===0)
      toy.position.y=.312+.063*Math.sin(4*t+i)
      toy.rotation.z=done?.223*Math.sin(10*t):.048*Math.sin(t*3+i)
      toy.scale.setScalar(Math.min(1.21,width/3.24)*(done?1.077:.969))
      wing.material.color.setHex(done||sent&&panel?white:slate)
      antenna.material.color.setHex(done||sent&&!panel?white:slate)
      timer.scale.x=(width-.32)*(1-s.event.progress)
      lamps.forEach((m,j)=>{
        m.visible=!!team[j]
        if(!m.visible)return
        m.material.color.setHex(kit.hue[s.players.indexOf(team[j])])
        m.position.set(toy.position.x+(j-(team.length-1)/2)*.585,-.711,.074)
      })
    })
  }
}
