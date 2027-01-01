import { limits } from './clash.js'

// Host state drives targets, timers and results. Only the toys' idle motion
// uses the local clock. Repeated pieces share their mesh data.
const gold=0xffd232, mint=0x69ffb7, rose=0xff447d, plum=0x53294f
const flat=-Math.PI/2
const mine=(s,seat,i)=>s.local?i<2:i===seat

export function props(root,id,seats,kit){
  if(id==='crown')return heist(root,seats,kit)
  if(id==='bank')return vault(root,seats,kit)
  if(id==='bluff')return signal(root,seats,kit)
  if(id==='curl')return glide(root,seats,kit)
}

function repeat(n,mesh){
  return Array.from({length:n},(_,i)=>{
    if(!i)return mesh
    const copy=mesh.clone()
    mesh.parent.add(copy)
    return copy
  })
}

function cutout(T,points){
  const shape=new T.Shape()
  points.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x,y))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:.04,bevelEnabled:false})
}

function starShape(T){
  return cutout(T,Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5,r=i%2?.111:.245
    return [Math.sin(a)*r,Math.cos(a)*r]
  }))
}

function heist(root,seats,{T,build,group,hue,white,dark,glow,tau}){
  const count=seats>4?2:1
  const halo=group(root)
  // The silhouette wraps around the helmet so the local pointer can
  // sit above the holder without obscuring the halo.
  build(halo,({ring,ball,box,add})=>{
    ring(0xad4524,0,-.055,0,.794,.118)
    ring(0xffad16,0,.025,0,.794,.114)
    for(const sign of [-1,1]){
      for(let j=0;j<3;j++){
        box(0xffbd14,sign*(1.04-.046*j),.244-j*.139,0,.598-j*.121,.136,.149,0,0,sign*.31)
      }
      ball(white,sign*.792,.09,0,.088)
    }
    add(new T.ConeGeometry(.22,.4,5),0xffb307,0,.127,.78,1,1,1)
  })
  build(halo,({ring,ball})=>{
    ring(0xffeb61,0,.107,0,.786,.051)
    ball(rose,0,.153,.911,.118)
    ball(white,-.038,.212,.996,.035)
  },glow)
  const halos=repeat(count,halo)
  const zones=repeat(count,build(root,({ring,box})=>{
    ring(dark,0,.037,0,1,.044)
    ring(gold,0,.071,0,1,.028)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      box(gold,Math.sin(a)*.899,.04,Math.cos(a)*.899,.061,.062,.107,0,a)
    }
  },glow))
  const domes=repeat(count,build(root,({ball})=>ball(mint,0,.96,0,1.08,1.27,1.08),
    new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.29,depthWrite:false})))
  const guards=repeat(count,build(root,({ring})=>ring(mint,0,.12,0,1,.062),glow))
  const waves=hue.slice(0,seats).map(color=>build(root,({ring})=>ring(color,0,.13,0,1,.048),glow))
  return (s,t,seat,frame)=>{
    s.event.halos.forEach(({x,z,owner},i)=>{
      const p=s.players[owner],guarded=p?.shield>0
      const cx=p?p.x:x,cz=p?p.z:z
      halos[i].position.set(cx,(p?1.84:.88)+.059*Math.sin(t*5),cz)
      halos[i].rotation.set(p?.48-Math.asin(frame.pitch):-.27,0,.095*Math.sin(4*t+i))
      zones[i].visible=!guarded
      zones[i].position.set(cx,0,cz)
      zones[i].rotation.y=t*.51
      zones[i].scale.set(limits.reach,1,limits.reach)
      domes[i].visible=guards[i].visible=guarded
      domes[i].position.set(cx,0,cz)
      guards[i].position.set(cx,0,cz)
    })
    s.players.forEach((p,i)=>{
      const wave=waves[i]
      wave.visible=p.pulse>0
      wave.position.set(p.x,0,p.z)
      wave.scale.setScalar(limits.reach*(1-.83*(p.pulse/limits.pulse)**2))
    })
  }
}

function vault(root,seats,{T,build,hue,white,dark,glow}){
  const point=new T.ConeGeometry(1,1,6)
  const crown=new T.CylinderGeometry(.59,1,1,6)
  const gem=build(root,({add,box})=>{
    add(point,0xff3381,0,-.148,0,.328,.309,.328,Math.PI)
    add(crown,0xff79ae,0,.078,0,.328,.155,.328)
    for(const a of [0,Math.PI/2])box(white,-.137,.127,.223,.156,.046,.044,0,0,a)
  })
  const gems=repeat(limits.gems,gem)
  const bases=repeat(limits.gems,build(root,({disk})=>disk(plum,0,.023,0,.288,.046),glow))
  const banks=repeat(4,build(root,({ring,disk,box})=>{
    disk(dark,0,.034,0,1,.075)
    disk(0x075950,0,.079,0,.879,.023)
    ring(mint,0,.092,0,.93,.069)
    box(dark,0,.126,.405,1.23,.085,.267)
    box(mint,0,.164,.405,1.09,.052,.128)
    for(const x of [-.62,.62])box(mint,x,.127,-.078,.093,.083,.34)
  },glow))
  const arrow=cutout(T,[[-.131,.485],[.131,.485],[.131,-.012],[.398,-.012],[0,-.398],[-.398,-.012],[-.131,-.012]])
  const drops=repeat(4,build(root,({add})=>add(arrow,white,0,.16,0,1,1,1,flat),glow))
  const cargo=hue.slice(0,seats).map(color=>build(root,({box})=>{
    box(color,0,0,0,1.371,.422,.12)
    box(dark,0,0,.046,1.314,.353,.111)
    for(let j=-2;j<=2;j++)box(plum,j*.245,0,.111,.172,.172,.03,0,0,.785)
  },glow))
  // Share the five fill patterns. A full tray costs the same as one gem.
  const fills=Array.from({length:5},(_,count)=>build(cargo[0],({box})=>{
    for(let i=0;i<=count;i++){
      const x=(i-2)*.245
      box(0xff72ac,x,0,.148,.173,.173,.052,0,0,.785)
      box(white,x-.032,.041,.193,.092,.046,.045,0,0,.785)
    }
  },glow))
  for(const tray of cargo.slice(1))for(const fill of fills)tray.add(fill.clone())
  const impacts=repeat(seats,build(root,({ring})=>ring(rose,0,.158,0,.73,.082),glow))
  return (s,t,seat,frame)=>{
    const e=s.event
    gems.forEach((m,i)=>{
      const g=e.gems[i]
      m.visible=bases[i].visible=!!g
      if(g){
        bases[i].position.set(g.x,0,g.z)
        m.position.set(g.x,.487+.081*Math.sin(t*4+i),g.z)
        m.rotation.set(-Math.asin(frame.pitch)+.213,t*2+i,.19)
      }
    })
    const loaded=e.cargo[seat]||s.local&&e.cargo[1]
    e.banks.forEach(({x,z,r},i)=>{
      banks[i].position.set(x,0,z)
      banks[i].scale.set(r,1,r)
      drops[i].position.set(x,0,z-.191+(loaded?.142*Math.sin(t*8):0))
      drops[i].scale.setScalar(loaded?1.147:.842)
    })
    s.players.forEach((p,i)=>{
      const tray=cargo[i]
      tray.visible=e.cargo[i]>0
      tray.position.set(p.x,.375,p.z+1.017)
      tray.rotation.x=-Math.asin(frame.pitch)
      tray.children.forEach((fill,j)=>fill.visible=j===e.cargo[i]-1)
      impacts[i].visible=p.stun>0
      impacts[i].position.set(p.x,0,p.z)
      impacts[i].scale.setScalar(1+.12*Math.sin(t*16))
    })
  }
}

// Each console has the same face until the reveal, even on a shared
// keyboard. Only the sealed lock is public during voting.
function signal(root,seats,{T,build,group,hue,dark,white,glow}){
  const bolt=cutout(T,[[.096,.391],[-.283,-.052],[-.063,-.052],[-.14,-.389],[.299,.062],[.051,.062],[.204,.391]])
  const leaf=new T.Shape()
  leaf.moveTo(-.216,-.252)
  leaf.bezierCurveTo(-.604,.223,.148,.254,.288,.395)
  leaf.bezierCurveTo(.424,-.148,.116,-.46,-.216,-.252)
  const blade=new T.ExtrudeGeometry(leaf,{depth:.04,bevelEnabled:false})
  const star=starShape(T)
  const panels=hue.slice(0,seats).map(color=>{
    const desk=group(root)
    build(desk,({box,ball})=>{
      box(dark,0,0,0,1.959,1.053,.236)
      box(color,0,0,.095,1.834,.936,.126)
      box(0x24234e,0,0,.161,1.737,.841,.105)
      for(const x of [-.916,.916])ball(white,x,0,.128,.032)
    })
    const bar=build(desk,({box})=>box(white,.5,0,0,1,.091,.055),glow)
    bar.position.set(-.729,-.362,.218)
    const symbols=[
      build(desk,({add})=>add(bolt,gold,0,0,0,1,1,1),glow),
      build(desk,({add,box})=>{
        add(blade,mint,0,0,0,1,1,1)
        box(0x087164,-.056,-.071,.052,.567,.06,.038,0,0,.841)
      },glow)
    ]
    const lock=build(desk,({box,add})=>{
      add(new T.TorusGeometry(.163,.052,6,24),white,0,.157,.265,1,1,1)
      box(mint,0,-.039,.292,.552,.389,.125)
      box(dark,0,-.056,.367,.079,.159,.042)
    },glow)
    const prizes=repeat(2,build(desk,({add})=>add(star,gold,0,0,0,1,1,1),glow))
    const missed=build(desk,({box})=>{
      for(const a of [-.785,.785])box(rose,0,0,.269,.693,.131,.063,0,0,a)
    },glow)
    return {desk,symbols,bar,lock,prizes,missed}
  })
  return (s,t,seat,frame)=>{
    const e=s.event
    s.players.forEach((p,i)=>{
      const {desk,symbols,bar,lock,prizes,missed}=panels[i]
      desk.position.set(p.x,.565,p.z+.862+.565*frame.lift/frame.pitch)
      desk.rotation.x=-Math.asin(frame.pitch)
      const visible=e.reveal
      missed.visible=visible&&e.shown[i]<0
      lock.visible=!visible&&e.locked[i]
      bar.visible=!visible
      bar.scale.x=1.458*Math.max(.001,1-e.progress)
      symbols.forEach((symbol,j)=>{
        symbol.visible=visible?e.shown[i]===j:!e.locked[i]
        symbol.position.set(visible?0:j?.398:-.398,visible?0:.043,.241)
        symbol.scale.setScalar(visible?Math.min(1,.35+e.progress*5):.873)
      })
      prizes.forEach((m,j)=>{
        m.visible=visible&&e.awards[i]>j
        m.position.set(j?.564:-.564,0,.251)
        m.rotation.z=.177*Math.sin(9*t)
      })
    })
  }
}

function glide(root,seats,{T,build,group,hue,white,dark,glow,tau}){
  const target=group(root)
  build(target,({ring,disk,box})=>{
    disk(0x204590,0,.024,0,1,.042)
    ring(white,0,.044,0,1,.027)
    disk(0xdef9ff,0,.053,0,.715,.022)
    disk(0xe43755,0,.078,0,.391,.028)
    disk(white,0,.1,0,.135,.021)
    for(let j=0;j<4;j++){
      const a=tau*j/4
      box(white,1.112*Math.sin(a),.045,1.112*Math.cos(a),.034,.046,.21,0,a)
    }
  },glow)
  const star=starShape(T)
  const stones=hue.slice(0,seats).map(color=>{
    const puck=group(root)
    build(puck,({disk,ring})=>{
      disk(dark,0,.081,0,1,.126)
      disk(color,0,.214,0,.995,.212)
      ring(white,0,.343,0,.838,.067)
      disk(color,0,.361,0,.757,.169)
    },glow)
    const badge=build(puck,({add})=>add(star,dark,0,.464,0,2.43,2.43,1,flat),glow)
    const trail=build(root,({box})=>{
      for(const sign of [-1,1])box(color,.143*sign,.174,-.472,.104,.072,.862)
    },glow)
    const win=build(root,({ring})=>ring(mint,0,.191,0,.456,.04),glow)
    const best=build(puck,({ring,add})=>{
      ring(gold,0,.395,0,.969,.159)
      add(star,dark,0,.517,0,3.24,3.24,1,flat)
      add(star,gold,0,.572,0,2.324,2.324,1,flat)
    },glow)
    return {puck,badge,trail,win,best}
  })
  // The reticle follows the unimpeded stopping point. Pucks can still
  // deflect one another after launch.
  const guides=[0,1].map(()=>{
    const line=build(root,({box})=>{
      for(let i=1;i<=12;i++){
        box(dark,0,.137,i/13,.122,.044,.046)
        box(white,0,.164,i/13,.064,.039,.032)
      }
    },glow)
    const mark=build(root,({ring,box})=>{
      ring(dark,0,.151,0,.454,.091)
      for(let j=0;j<4;j++){
        const a=tau*j/4
        box(dark,.504*Math.sin(a),.154,.504*Math.cos(a),.133,.076,.314,0,a)
      }
    },glow)
    const rim=build(mark,({ring,disk})=>{
      ring(white,0,.216,0,.454,.047)
      disk(white,0,.229,0,.123,.041)
    },glow.clone())
    return {line,mark,rim}
  })
  return (s,t,seat,frame)=>{
    const e=s.event
    target.position.set(e.target.x,0,e.target.z)
    target.scale.set(e.target.r,1,e.target.r)
    e.pucks.forEach(({x,z,vx,vz,fired},i)=>{
      const {puck,badge,trail,win,best}=stones[i]
      puck.position.set(x,.132,z)
      puck.scale.set(limits.radius,1,limits.radius)
      badge.visible=mine(s,seat,i)
      const speed=Math.hypot(vx,vz)
      trail.visible=fired&&speed>.62
      trail.position.set(x,0,z)
      trail.rotation.y=Math.atan2(vx,vz)
      trail.scale.z=Math.min(1.55,speed*.17)
      best.visible=e.reveal&&e.awards[i]===3
      win.visible=e.reveal&&e.awards[i]===1
      win.position.set(x,0,z)
      win.scale.setScalar(1+.062*Math.sin(t*12))
    })
    guides.forEach(({line,mark,rim},j)=>{
      const i=j||seat
      const {x,z,power,fired}=e.pucks[i]
      line.visible=mark.visible=(!j||s.local)&&!fired&&e.progress<1
      if(!line.visible)return
      const a=Math.atan2(e.target.x-x,e.target.z-z)
      const length=limits.start+limits.travel*(power-.5)
      line.position.set(x,0,z)
      line.rotation.y=a
      line.scale.z=length
      // A late launch can aim through a cluster. Lift just the sight over
      // the pucks, compensating for camera pitch to keep the landing exact.
      const height=.78
      mark.position.set(x+length*Math.sin(a),height-.16,
        z+length*Math.cos(a)+(height-.1)*frame.lift/frame.pitch)
      const launch=Math.abs(power-.5)<=limits.sweet
      rim.material.color.setHex(launch?mint:s.local?hue[i]:gold)
      mark.scale.setScalar(launch?1.26:1)
    })
  }
}
