// Only idle motion runs on the display clock. All hits and targets are host state.
const gold=0xffcd28, mint=0x4dffc2, red=0xff4169, white=0xfffcf0, ink=0x121435
const trim=[0x24cde9,0xff9064,0xa484ff,0x85df65], sides=[-1,1]
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const local=(s,i,seat)=>s.local?i<2:i===seat

export function props(root,id,count,kit){
  const stations=[]
  return (s,t,seat,frame)=>{
    s.event.teams.forEach((team,j)=>{
      const station=stations[j]??=makeStation(root,id,j,team.seats,kit)
      const {position}=station.base
      if(frame.singleRow)position.set((j-(s.event.teams.length-1)/2)*5.3,0,0)
      else if(frame.singleColumn)position.set(0,0,j?2.65:-2.65)
      else position.set(team.x,0,team.z)
      if(team.seats.includes(seat))frame.pointer={x:team.x-position.x,z:team.z-position.z}
      station.animate(team,s,t,seat,frame)
    })
  }
}

function makeStation(root,id,j,ids,kit){
  const base=kit.group(root)
  const update={jelly,flutes,eclipse,circus}[id](base,ids,trim[j],kit)
  return {base,animate:update}
}

// One small texture per readout. An open outline becomes a filled badge
// as soon as the pilot has helped the team.
function badge(base,T){
  const canvas=document.createElement('canvas')
  canvas.width=256
  canvas.height=80
  const c=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const m=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  base.add(m)
  let last=''
  return (text,x,y,z,h,color,filled,ratio=1)=>{
    m.visible=!!text
    if(!text)return
    const key=[text,color,filled,ratio].join()
    if(key!==last){
      last=key
      const tint='#'+color.toString(16).padStart(6,'0'), w=80*ratio
      c.clearRect(0,0,256,80)
      c.beginPath()
      c.roundRect(4,4,w-8,72,34)
      c.fillStyle=filled?tint:'#111739'
      c.fill()
      c.lineWidth=7
      c.strokeStyle=filled?'white':tint
      c.stroke()
      c.fillStyle=filled?'#111739':'white'
      c.textAlign='center'
      c.font='1000 56px system-ui'
      c.fillText(text,w/2,60,w-20)
      map.repeat.x=w/256
      map.needsUpdate=true
    }
    m.position.set(x,y,z)
    m.scale.set(h*ratio,h,1)
    m.renderOrder=22
  }
}

function deck(base,tint,color,{build,glow}){
  build(base,({box,ball})=>{
    box(ink,0,-.34,0,5.13,.59,5.13)
    box(tint,0,-.21,0,5.1,.34,5.1)
    box(color,0,-.073,0,4.88,.146,4.88)
    for(const x of sides)for(const z of sides)ball(tint,x*2.25,-.01,z*2.25,.12)
  })
  return build(base,({box})=>{
    for(const a of sides)for(const b of sides){
      box(white,a*2.42,.012,b*1.81,.073,.069,.71)
      box(white,a*1.81,.012,b*2.42,.71,.069,.073)
    }
  },glow)
}

// Cylinder or cone aligned between two points in the station's coordinates.
function cable(base,color,{T},beam=false){
  const m=new T.Mesh(new T.CylinderGeometry(beam?.06:.044,beam?.61:.044,1,16),
    new T.MeshBasicMaterial({color,transparent:beam,opacity:beam?.33:1,depthWrite:!beam}))
  base.add(m)
  const up=new T.Vector3(0,1,0), v=new T.Vector3()
  return (x,y,z,u,h,w,power=1)=>{
    if(beam)m.material.opacity=.34*power
    v.set(u-x,h-y,w-z)
    m.scale.y=v.length()
    m.position.set((u+x)/2,(h+y)/2,(w+z)/2)
    m.quaternion.setFromUnitVectors(up,v.normalize())
  }
}

function cast(base,ids,kit,beam){
  const {T,build,hue,group,glow}=kit
  const bounds=[]
  return ids.map((i,j)=>{
    const color=hue[i], pin=group(base)
    const tag=badge(base,T), line=cable(base,color,kit,beam)
    const lead=beam?null:cable(base,color,kit)
    build(pin,({ring,ball})=>{
      ring(ink,0,.046,0,beam?.86:.165,.072)
      if(!beam)ball(color,0,.113,0,.13)
    })
    const edgeLight=build(pin,({ring})=>ring(color,0,.084,0,beam?.86:.165,.048),beam?glow.clone():glow)
    const pool=beam&&build(pin,({disk})=>disk(color,0,.014,0,.841,.008),
      new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
    const lit=build(pin,({ring})=>ring(mint,0,.088,0,beam?.76:.238,.05),glow)
    return (team,s,seat,f)=>{
      const mine=local(s,i,seat), p=s.players[i]
      const x=p.x-team.x,z=p.z-team.z
      pin.position.set(x,.003*j,z)
      const dx=j===0?-1:j===1?1:0
      // Fan the handles out when the crew converges on the same spot.
      // The colored pin and the pool stay at the actual contact coordinates.
      const u=clamp(x+dx*(beam?.87:.76),-2.17,2.17)
      const w=clamp(z+(j===2?1.24:beam?.59:.24),-1.97,2.15)
      const scale=mine?.54:.44
      const y=beam?.38:.16
      framePilot(base,f,i,u,y,w,scale)
      const power=clamp((p.focus??1)/.3)
      line(x,.14,z,u,y+.29,w,power)
      if(beam){
        pool.material.opacity=.24*power
        edgeLight.material.color.setScalar(.18+.82*power)
        lit.visible=p.cover>=0&&power>0
      }else{
        lead(team.tray.x-team.x,.34,team.tray.z-team.z,x,.14,z)
        lit.visible=Math.hypot(p.x-team.tray.x,p.z-team.tray.z)<=s.event.squeeze
      }
      const h=Math.max(mine?.55:.44,(mine?15:12)/f.unit)
      const name=mine?s.local?'P'+(i+1):'YOU':String(i+1)
      const ratio=mine?s.local?1.44:1.92:1
      if(!j){
        bounds.length=0
        for(const a of team.moths||[team.tray,team.pads[team.pad]]){
          bounds.push({x:a.x-team.x,y:(team.z-a.z)*f.pitch+.27,w:1.12,h:1})
        }
      }
      const width=ratio*h, edge=2.57-width/2
      const top=2.62*f.pitch+.4-h/2, bottom=-2.62*f.pitch-.11+h/2
      const foot=y*f.lift-w*f.pitch, above=foot+1.7*scale*f.lift+.29+h/2
      const below=foot-.13-h/2
      let tx=clamp(u,-edge,edge),ty=clamp(above,bottom,top)
      // Prefer the third tag below its pilot so the shared object remains visible.
      choose:for(const level of j===2?[below,above]:[above,below]){
        if(level<bottom||level>top)continue
        for(const shift of [0,-.56,.56]){
          const x=clamp(u+shift,-edge,edge)
          if(bounds.some(b=>Math.abs(level-b.y)<(h+b.h)*.46&&Math.abs(x-b.x)<(width+b.w)*.48))continue
          tx=x
          ty=level
          break choose
        }
      }
      bounds.push({x:tx,y:ty,w:width,h})
      tag(name,tx,ty*f.lift,-ty*f.pitch,h,color,p.helped,ratio)
    }
  })
}

function framePilot(base,f,i,x,y,z,scale){
  f.pilots[i]={x:x+base.position.x,y,z:z+base.position.z,scale,noMarker:true}
}

// Three stores the triangles of a torus as lengthwise strips. Reorder
// them into slices so a partial draw is a solid arc of the right length.
function meter(base,{T,build,glow},r,thickness,color,y){
  const shape=new T.TorusGeometry(r,thickness,6,72)
  const indices=shape.index.array, source=indices.slice()
  for(let a=0;a<72;a++)for(let b=0;b<6;b++){
    const i=(72*b+a)*6
    indices.set(source.subarray(i,i+6),(6*a+b)*6)
  }
  const arc=build(base,({add})=>add(shape,color,0,y,0,1,1,1,-Math.PI/2),glow)
  return fill=>arc.geometry.setDrawRange(0,36*Math.round(72*clamp(fill)))
}

function jelly(base,ids,tint,kit){
  const {T,build,group,glow,tau}=kit
  const rim=deck(base,tint,0x5258ac,kit)
  const handles=cast(base,ids,kit,false)
  const spots=Array.from({length:5},()=>{
    const dot=build(base,({disk,ring})=>{
      disk(0x303060,0,.015,0,.54,.025)
      ring(0x8489dc,0,.025,0,.46,.04)
    })
    return dot
  })
  const target=group(base)
  build(target,({disk,ring})=>{
    disk(0xf2732e,0,.035,0,.57,.05)
    disk(gold,0,.066,0,.46,.02)
    ring(white,0,.074,0,.56,.049)
    ring(0xfa7813,0,.088,0,.29,.037)
  },glow)
  const beacon=build(target,({box})=>{
    for(const d of sides){
      box(gold,0,.094,d*.82,.135,.09,.295)
      box(gold,d*.82,.094,0,.295,.09,.135)
    }
  },glow)
  const carriage=group(base), tray=group(carriage), pudding=group(tray)
  build(carriage,({disk,ring})=>{
    disk(0x29275d,0,.094,0,.36,.014)
    ring(white,0,.11,0,.384,.031)
  })
  build(tray,({ring,disk,ball})=>{
    disk(ink,0,0,0,.515,.108)
    ring(0x5de0ff,0,.026,0,.497,.067)
    disk(white,0,.068,0,.455,.065)
    for(const d of sides)ball(tint,d*.54,.049,0,.121)
  })
  const mold=new T.CylinderGeometry(.24,.366,.39,20)
  build(pudding,({add,ball})=>{
    add(mold,0xff508e,0,.302,0,1,1,1)
    for(let n=0;n<10;n++){
      const a=tau*n/10
      ball(0xf83282,.266*Math.sin(a),.214,.266*Math.cos(a),.117,.137,.117)
    }
    ball(0xff96c6,0,.492,0,.255,.072,.255)
    ball(white,0,.55,-.02,.16,.104,.153)
    ball(0xe2154e,.026,.684,-.035,.106)
    ball(white,-.004,.732,.028,.034)
    ball(0x77c356,.13,.737,-.045,.06,.115,.053,-.92)
    for(const d of sides){
      ball(ink,d*.13,.386,.276,.046,.066,.045)
      ball(white,d*.13-.01,.413,.311,.015)
    }
    ball(ink,0,.33,.321,.052,.026,.027)
  })
  const squeeze=build(carriage,({ring})=>ring(mint,0,.115,0,.77,.032),glow)
  const progress=meter(carriage,kit,.77,.075,gold,.14)
  return (team,s,t,seat,f)=>{
    rim.visible=ids.some(i=>local(s,i,seat))
    team.pads.forEach(({x,z},i)=>spots[i].position.set(x-team.x,0,z-team.z))
    const pad=team.pads[team.pad]
    target.position.set(pad.x-team.x,0,pad.z-team.z)
    beacon.scale.setScalar(1+.1*Math.sin(8*t))
    beacon.rotation.y=t*.63
    carriage.position.set(team.tray.x-team.x,0,team.tray.z-team.z)
    tray.position.y=.273+.037*Math.sin(t*6)
    pudding.rotation.z=.15*Math.sin(t*8)
    pudding.rotation.x=-.36
    pudding.scale.y=1+.073*Math.sin(t*11)
    squeeze.visible=team.arrived
    progress(team.settle/.35)
    handles.forEach(place=>place(team,s,seat,f))
  }
}
function eclipse(base,ids,tint,kit){
  const {build,group,glow,tau}=kit
  const lights=cast(base,ids,kit,true)
  build(base,({disk,box,ring,ball})=>{
    disk(ink,0,-.44,0,2.55,.48)
    disk(0x6862b5,0,-.28,0,2.51,.48)
    disk(0x332672,0,-.071,0,2.48,.14)
    ring(tint,0,-.06,0,2.477,.084)
    ring(gold,0,-.55,0,2.484,.066)
    for(let j=0;j<32;j++){
      const a=tau*j/32,b=Math.cos(a),c=Math.sin(a)
      box(0xffdd8c,c*2.52,-.305,b*2.52,.054,.602,.064,0,a,(j%2?1:-1)*.79)
      ball(tint,c*2.29,.003,b*2.29,.057)
      const r=1.48+.58*Math.sin(a*9)
      for(const d of sides)box(0x8c73cc,c*r,0,b*r,.041,.02,j%3?.103:.212,0,.79*d)
    }
  })
  const rim=build(base,({ring})=>ring(white,0,.009,0,2.403,.039),glow)
  const progress=meter(base,kit,2.237,.081,mint,.065)
  const moths=sides.map(()=>{
    const perch=group(base), insect=group(perch)
    const shadow=build(perch,({ball})=>{
      for(const d of sides){
        ball(ink,.359*d,.04,-.116,.46,.027,.462)
        ball(ink,.282*d,.04,.252,.374,.027,.328)
      }
    })
    build(insect,({ball,box})=>{
      ball(0x311742,0,0,0,.145,.14,.405)
      ball(0xffb543,0,.095,-.13,.146,.085,.17)
      ball(0xffb543,0,.078,.11,.114,.063,.083)
      for(const d of sides){
        box(gold,.105*d,.099,-.39,.034,.034,.31,0,-.52*d)
        ball(white,.179*d,.099,-.531,.052)
      }
    })
    const wings=sides.map(d=>{
      const wing=group(insect)
      build(wing,({ball})=>{
        for(const back of [true,false]){
          const x=d*(back?.261:.373),z=back?.161:-.172,r=back?.247:.344
          ball(0xe63b98,x,0,z,r,.093,r*.94)
          ball(0xffb326,x,.044,z,r*.87,.087,r*.8)
          ball(0x5a256e,x+d*.054,.117,z,r*.539,.042,r*.51)
        }
      })
      const sparks=build(wing,({ball})=>{
        ball(white,d*.438,.162,-.177,.12,.034,.117)
        ball(white,d*.311,.16,.16,.091,.032,.081)
      },glow.clone())
      return {wing,sparks,d}
    })
    return (team,moth,t)=>{
      perch.visible=!!moth
      if(!moth)return
      perch.position.set(moth.x-team.x,0,moth.z-team.z)
      shadow.scale.setScalar(team.lit?.51:1)
      insect.position.y=.255+.055*Math.sin(t*8)
      insect.rotation.y=.21*Math.sin(t*3)
      for(const {wing,sparks,d} of wings){
        wing.rotation.z=d*(.34+.434*Math.sin(t*13))
        sparks.material.color.setHex(team.lit?mint:team.fill>(d===1?.5:0)?gold:0xde83fb)
      }
    }
  })
  return (team,s,t,seat,f)=>{
    rim.visible=ids.some(i=>local(s,i,seat))
    lights.forEach(place=>place(team,s,seat,f))
    progress(team.fill)
    moths.forEach((show,j)=>show(team,team.moths[j],t))
  }
}

// In the stationary games the pilots stand at the fronts of their own controls.
function operators(base,ids,{T,hue,build,glow},isFlute){
  return ids.map((i,j)=>{
    const x=(j-(ids.length-1)/2)*1.55
    const label=badge(base,T), color=hue[i]
    const lamp=build(base,({ring})=>ring(white,x,.117,1.56,.534,.063),glow.clone())
    build(base,({disk,ring})=>{
      disk(ink,x,.045,1.56,.55,.099)
      ring(color,x,.099,1.56,.445,.048)
    })
    return (team,s,seat,f)=>{
      const p=s.players[i], mine=local(s,i,seat), owner=i===team.owner
      const name=mine?s.local?'P'+(i+1):'YOU':String(i+1)
      framePilot(base,f,i,x,.133+(p.shield||0)*.44,1.56,owner||mine?.675:.584)
      const h=Math.max(mine?.565:.51,(mine?15:13)/f.unit)
      const text=isFlute?name+(p.stroke?'+'+p.stroke:' –'):name
      const ratio=(mine?s.local?1.42:1.89:1)+(isFlute?.83:0)
      label(text,x,.07,2.17,Math.min(h,1.53/ratio),color,p.helped,ratio)
      lamp.visible=owner||!!p.stroke
      lamp.material.color.setHex(p.stun?red:owner?gold:mint)
    }
  })
}

function flutes(base,ids,tint,kit){
  const {build,group,hue,glow,T,tau}=kit
  const rim=deck(base,tint,0x156681,kit), players=operators(base,ids,kit,true)
  const n=ids.length*2, point=j=>4*(j/n-.5)
  const bore=new T.CylinderGeometry(1,1,1,32)
  const valve=new T.CylinderGeometry(.188,.313,.315,18)
  const hoop=new T.TorusGeometry(.216,.051,6,28)
  const z=-1.18, y=.278
  build(base,({box,add,disk,ball})=>{
    box(ink,0,.034,z,4.67,.065,.91)
    add(bore,0x238ca2,0,y,z,.19,4.44,.19,0,0,Math.PI/2)
    add(bore,0x79e4e6,0,y+.121,z,.087,4.28,.087,0,0,Math.PI/2)
    for(let j=0;j<=n;j++){
      const u=point(j)
      add(hoop,0xffac36,u,y,z,1,1,1,0,Math.PI/2)
      ball(white,u,y+.225,z,.065)
    }
    for(const side of sides)add(valve,gold,side*2.24,y,z,1,1,1,0,0,side*Math.PI/2)
    box(ink,0,.023,.2,4.59,.073,.148)
    box(0xb48752,0,.108,.198,4.49,.1,.071)
    for(const i of [-1,0,1]){
      const x=i*1.4
      add(bore,0xe29029,x,.158,-.457,.137,1.15,.137,Math.PI/2)
      disk(gold,x,.113,.18,.197,.168)
    }
  })
  const keys=ids.map((i,j)=>{
    const x=(j-(ids.length-1)/2)*1.55
    const key=group(base,x,0,.204)
    build(base,({ring,disk})=>{
      disk(ink,x,.144,.204,.389,.267)
      ring(gold,x,.269,.204,.357,.049)
    })
    build(key,({disk,ring})=>{
      disk(hue[i],0,.204,0,.239,.418)
      disk(ink,0,.425,0,.325,.094)
      disk(hue[i],0,.49,0,.299,.058)
      ring(white,0,.521,0,.267,.019)
    })
    const pips=sides.map(d=>build(key,({ball})=>ball(ink,.101*d,.531,0,.071,.041,.086)))
    return s=>{
      const p=s.players[i]
      key.position.y=.211-.093*p.stroke
      pips.forEach((pip,k)=>{
        pip.visible=p.stroke>k
        pip.position.x=p.stroke===1?.101:0
      })
    }
  })
  const nest=group(base), bird=group(base), forecast=badge(base,T)
  build(nest,({ring,ball})=>{
    ring(gold,0,0,0,.341,.093)
    ring(white,0,.093,0,.349,.031)
    for(let j=0;j<8;j++)ball(0xffb332,.34*Math.sin(j*tau/8),0,.34*Math.cos(j*tau/8),.086,.142,.086)
  })
  const marker=build(base,({ring})=>ring(white,0,0,0,.281,.051),glow.clone())
  const timer=build(base,({box})=>box(mint,.5,0,0,1,.057,.098),glow)
  timer.position.set(-1.95,.074,-2.12)
  build(base,({box})=>box(ink,0,.034,-2.12,4.04,.058,.17))
  build(bird,({ball,box})=>{
    ball(0x57efff,0,0,0,.331,.328,.303)
    ball(white,.061,-.058,.19,.237,.225,.109)
    for(const d of sides){
      ball(0x1598bc,d*.29,-.035,0,.114,.191,.13,-d*.87)
      ball(ink,.081+d*.126,.075,.268,.042,.063,.045)
      ball(white,.065+d*.126,.099,.302,.015)
    }
    ball(0xff813d,.096,-.03,.325,.092,.057,.081)
    ball(white,-.109,.238,.099,.096,.037,.041,.39)
    box(0x22adce,-.133,.324,-.046,.138,.244,.134,.02,.05,.62)
  })
  return (team,s,t,seat,f)=>{
    rim.visible=ids.some(i=>local(s,i,seat))
    const {age,phase}=s.event, launched=phase==='reveal', exact=team.target===team.sum
    const flight=launched?clamp((age-1.8)/.29):0
    const hop=Math.sin(Math.PI*flight)
    const landing=point(team.sum)
    nest.position.set(point(team.target),.541,z)
    nest.rotation.y=t*.8
    marker.position.set(landing,.612,z)
    marker.material.color.setHex(exact?mint:launched&&!team.gain?red:white)
    marker.scale.setScalar(exact?1.69:1+.124*Math.sin(9*t))
    timer.scale.x=3.9*clamp(1-age/1.8)
    bird.position.set(-2+flight*(2+landing),.751+hop*.77+.054*Math.sin(t*7),z)
    bird.rotation.set(-.59,.37,.13*Math.cos(t*5))
    bird.scale.set(1+hop*.46,1-hop*.27+.09*Math.sin(age*19),1)
    const value=launched?team.gain?'+'+team.gain:'×':team.sum+'/'+team.target
    forecast(value,-1.475,.201,-.819,Math.max(.634,14/f.unit),launched&&!team.gain?red:exact?mint:gold,true,1.97)
    keys.forEach(update=>update(s))
    players.forEach(place=>place(team,s,seat,f))
  }
}
function circus(base,ids,tint,kit){
  const {T,group,build,glow,hue,tau}=kit
  const rim=deck(base,tint,0x9d385a,kit)
  const players=operators(base,ids,kit,false)
  const active=badge(base,T)
  const pos=j=>(j-4)*.46
  const hitColor=hit=>hit==='perfect'?gold:hit==='good'?mint:red
  build(base,({box,ball})=>{
    box(ink,0,.041,-1.91,4.42,.074,.764)
    box(0xfca535,0,.018,-.448,4.69,.031,1.84)
    for(let i=-5;i<=5;i++)box(i%2?0xed3868:0xffdb9f,i*.412,.041,-.435,.408,.031,1.676)
    for(const d of sides){
      for(let i=-4;i<=4;i++)ball(i%2?gold:white,d*2.226,.091,.201*i-.458,.071)
      box(ink,0,.082,-.443+d*.642,4.21,.064,.095)
    }
  })
  const hats=Array.from({length:9},(_,j)=>{
    const x=pos(j), mark=badge(base,T)
    const cap=build(base,({disk,ring})=>{
      disk(hue[ids[j%ids.length]],x,.141,-1.92,.174,.126)
      ring(white,x,.181,-1.92,.177,.019)
    })
    return (team,e,f)=>{
      const outcome=team.history[j]||(j===e.wave&&team.hit)
      const selected=j===e.wave&&!e.done
      cap.position.y=selected?.083:0
      mark(String(j+1),x,.191+cap.position.y,-1.92,Math.min(.46,Math.max(.376,12/f.unit)),
        outcome?hitColor(outcome):selected?white:hue[ids[j%ids.length]],!!outcome||selected)
    }
  })
  const stage=group(base,0,0,-.17)
  const coil=new T.TorusGeometry(.259,.044,6,72,4*tau)
  const vertices=coil.attributes.position
  for(let j=0;j<vertices.count;j++){
    const along=j%73/72
    vertices.setZ(j,vertices.getZ(j)+along)
    vertices.setY(j,vertices.getY(j)-.56*(1-along))
  }
  build(stage,({disk,ring})=>{
    disk(ink,0,.09,.56,.36,.08)
    ring(gold,0,.136,.56,.331,.033)
  })
  const spring=build(stage,({add})=>add(coil,0x4e3093,0,0,0,1,1,1,-Math.PI/2))
  const crown=group(stage)
  const fabric=build(crown,({disk,ring})=>{
    disk(white,0,0,0,.395,.263)
    ring(white,0,-.076,0,.361,.07)
  },glow.clone())
  build(crown,({disk,ring})=>{
    disk(ink,0,.131,0,.532,.092)
    ring(white,0,.155,0,.498,.055)
    disk(0x4f3372,0,.183,0,.42,.048)
    ring(gold,0,.038,0,.393,.031)
  })
  const shadow=build(crown,({disk})=>disk(ink,0,.224,0,.371,.016),glow)
  const halo=build(crown,({ring})=>ring(white,0,.229,0,.546,.06),glow.clone())
  const hoop=build(crown,({add,ball})=>{
    add(new T.TorusGeometry(.586,.071,8,40),gold,0,.629,0,1,1,1,-.39)
    for(const d of sides)ball(white,d*.59,.629,0,.092)
  },glow)
  const clown=group(stage)
  build(clown,({ball,box,add})=>{
    ball(0x183957,0,.32,0,.275,.338,.25)
    ball(white,0,.309,.106,.23,.321,.209)
    for(const d of sides){
      ball(0xff771b,d*.113,.061,.084,.113,.068,.137)
      ball(0x183957,d*.27,.312,0,.086,.216,.098,-d*1.13)
      ball(ink,d*.101,.407,.269,.036,.054,.026)
      box(red,d*.068,.213,.313,.126,.118,.051,0,0,.78)
    }
    ball(0xff732a,0,.334,.313,.09,.044,.052)
    add(new T.ConeGeometry(.147,.278,12),red,0,.704,-.033,1,1,1,0,0,-.23)
    ball(gold,.033,.848,-.033,.069)
  })
  const rescue=build(clown,({ball,box})=>{
    box(white,-.319,.686,.001,.022,.55,.023,0,0,.186)
    ball(0xff4375,-.418,1.023,0,.206,.254,.199)
    ball(white,-.497,1.115,.143,.052,.074,.041)
  })
  return (team,s,t,seat,f)=>{
    const e=s.event, dt=e.landing-e.time, hit=team.hit, early=hit==='early'
    const caught=hit==='perfect'||hit==='good'
    const near=Math.abs(dt)<=.38
    const color=hit?hitColor(hit):near?Math.abs(dt)<=.16?gold:mint:hue[team.owner]
    rim.visible=ids.some(i=>local(s,i,seat))
    hats.forEach(set=>set(team,e,f))
    players.forEach(place=>place(team,s,seat,f))
    const travel=clamp(1-dt/(e.wave?1.07:1.55)), leap=Math.sin(travel*Math.PI)
    const x=pos(e.wave)*.817
    stage.position.x=x
    const height=.42+.048*Math.sin(t*9)+(caught?.219:early?-.16:0)
    spring.position.y=.121
    spring.scale.y=height-.122
    crown.position.y=height
    fabric.material.color.setHex(hue[team.owner])
    hoop.visible=team.hoop&&!early&&hit!=='miss'
    hoop.rotation.y=.22*Math.sin(t*5)
    shadow.scale.setScalar(.96-leap*.639)
    halo.material.color.setHex(color)
    halo.scale.setScalar(1+.51*clamp(dt))
    const swing=e.wave?.376:.474
    clown.position.set(-swing*(1-travel),height+.243+leap*.936+(caught?.145:0),leap*.534)
    clown.rotation.x=-.7
    clown.rotation.z=caught?.22*Math.sin(t*18):leap*.32
    rescue.visible=early||hit==='miss'||(e.wave>0&&dt>.42&&['miss','early'].includes(team.history[e.wave-1]))
    const pilot=team.owner, mine=local(s,pilot,seat)
    const name=mine?s.local?'P'+(pilot+1):'YOU':'P'+(pilot+1)
    const status=e.done?String(team.score):hit?caught?team.hoop?'+2':'+1':early?'Early':'Miss':near&&mine?'TAP':name
    active(status,x>0?-1.23:1.23,.324,-.494,Math.max(.652,16/f.unit),color,true,2.31)
  }
}
