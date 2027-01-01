// Palm Bay weather station. All contacts and warnings use the host clock.
// Only decorative movement uses the renderer clock.
import { deck, rampRadius, lipRadius, lipHalf, supported } from './tremors.js'

const ink=0x142341, steel=0x355078, ice=0x50edff, gold=0xffcf38, mint=0x5affb9
const red=0xff4a53, coral=0xef6134, cream=0xfff8d9, tau=Math.PI*2
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=x=>Math.max(0,Math.min(1,x))
const mine=(s,seat,i)=>s.local?i<2:seat===i
const frozen=e=>e.finishedAt??e.time

export function props(root,id,seats,k){
  const weather=bay(root,id,k)
  const draw={faultline,knuckle,gimbal,vane}[id](root,seats,k)
  return (s,t,seat,f)=>{
    weather(s,t,f)
    draw(s,t,seat,f)
  }
}

// A much lower water plane stays behind falling pilots. Keep the station
// outside the playable outline even on displays that crop the islands.
export function bay(root,id,{group,build,T,glow,white}){
  const sea=group(root)
  // Revisit the same coast in daylight, at sunset and on night watch.
  const dusk=['inlay','caliper','whisker','spritz'].includes(id)
  const night=['gondola','vapor','tiller','warren'].includes(id)
  const [deep,shadow,reef,surf,foam,glint]=night?
    [0x24365e,0x18264c,0x2d5881,0x3386a0,0x58bdc4,0x4980ac]:dusk?
    [0x655e9d,0x524882,0xb37399,0xe88d87,0xffc898,0xbe8eac]:
    [0x2884a9,0x216e96,0x42adbf,0x62c5c4,0x9fe1d4,0x5eb2cc]
  build(sea,({add})=>{
    add(new T.BoxGeometry(),deep,0,-.15,0,252,.3,252)
  },glow)
  const shade=build(sea,({disk})=>disk(shadow,.37,.026,-.5,4.38,.042),glow)
  const ripples=build(sea,({add})=>{
    const box=new T.BoxGeometry()
    for(let j=1;j<=169;j++){
      const a=j*2.4,r=2.59+Math.sqrt(j)*1.09
      const x=r*Math.sin(a),z=r*Math.cos(a)
      add(box,j%4?glint:foam,x,.084,z,.25+j%5*.128,.02,.074)
      if(j%3===1)add(box,glint,x+.24,.084,z+.151,.22,.02,.055)
    }
  },glow)
  const islet=group(sea,-7.34,0,4.75)
  build(islet,({ball,box,disk,add})=>{
    disk(foam,0,0,0,2.71,.23)
    ball(0xe1b873,0,.094,0,2.42,.45,2.38)
    ball(night?0x85779a:dusk?0xf8bb83:0xffdd9c,0,.16,0,2.34,.45,2.3)
    const leaf=new T.SphereGeometry(1,9,6)
    for(const [x,z,h] of [[.95,0,1.34],[-.17,-.86,1.75],[-1,.71,1.13]]){
      ball(0x9b7b49,x+.18,.566,z-.13,.58,.05,.49)
      box(0xb76731,x,.44+h/2,z,.24,h,.24,0,0,-.2)
      for(let j=0;j<7;j++){
        const a=j*tau/7+h
        const color=night?j%2?0x155378:0x318188:j%2?0x279763:0x86c548
        add(leaf,color,x+.11*h+.45*Math.cos(a),h+.41,z+.45*Math.sin(a),.71,.125,.266,0,-a,-.21*Math.cos(a))
      }
    }
  })
  const mast=group(sea,7.22,0,-2.35)
  for(const island of [islet,mast]){
    build(island,({disk,ring})=>{
      disk(reef,0,.012,0,3.85,.018)
      disk(surf,0,.032,0,3.13,.025)
      ring(foam,0,.041,0,island===islet?2.729:2.356,.06)
    },glow)
  }
  build(mast,({ball,box,disk,ring})=>{
    disk(foam,0,.03,0,2.36,.14)
    disk(steel,0,.21,0,1.74,.42)
    ring(gold,0,.4,0,1.61,.111)
    disk(ink,0,.48,0,1.36,.253)
    disk(cream,0,1.05,0,.879,1.09)
    disk(coral,0,1.04,0,.907,.42)
    disk(ink,0,1.61,0,1.04,.176)
    ball(cream,0,1.68,0,.79,.464,.79)
    if(night){
      disk(ink,0,2.12,0,.803,.154)
      disk(gold,0,2.584,0,.598,.782)
      ball(coral,0,2.998,0,.846,.424,.846)
    }else{
      box(steel,0,2.28,0,.187,1.32,.187)
      ball(coral,0,2.95,0,.196)
    }
  })
  const instrument=build(mast,({box,ball})=>{
    if(night){
      box(cream,0,-.131,.545,.496,.537,.308)
      ball(gold,0,-.135,1.65,.186,.071,.811)
      return
    }
    if(dusk){
      // A weather balloon moored to the mast.
      ball(coral,0,.71,0,.876,1.079,.876)
      ball(cream,0,.71,0,.897,.377,.897)
      ball(gold,0,1.73,0,.278,.109,.278)
      return
    }
    for(let i=0;i<3;i++){
      const a=i*tau/3,x=Math.sin(a),z=Math.cos(a)
      box(ink,.49*x,0,.49*z,.085,.086,1,0,a)
      ball(i===0?gold:white,x,0,z,.273)
    }
  })
  instrument.position.y=2.72
  return (s,t,f)=>{
    sea.position.set(0,-10,-10*f.lift/f.pitch)
    // Frame the two islands in opposite corners on tall phones. On
    // wider screens the camera reveals them on either side of the game.
    const tall=f.ceiling-f.floor>f.width*.916
    const elapsed=id==='faultline'?frozen(s.event):0
    const scale=1-.33*clamp((elapsed-3)/.86)-.165*clamp((elapsed-6)/.9)
    shade.scale.setScalar(scale)
    for(const island of [islet,mast])island.scale.setScalar(scale*(tall?.809:1))
    if(tall){
      const x=f.width*.41
      islet.position.set(-x,0,Math.max(5.79*scale,-f.floor+.3*scale)/f.pitch)
      mast.position.set(x,0,-Math.max(5.8*scale,f.ceiling-1.51*scale)/f.pitch)
    }else{
      islet.position.set(-8.46*scale,0,3.91*scale)
      mast.position.set(8.031*scale,0,-2.35*scale)
    }
    if(dusk)instrument.position.y=2.73+.143*Math.sin(2*t)
    else instrument.rotation.y=(night?.73:2.43)*t
    ripples.position.x=Math.sin(t*.74)*.378
  }
}

function pose(f,i,p,e,x,y,z,scale,ground=y){
  const fall=p.out?clamp((e.time-p.fellAt)/.59):0
  f.pilots[i]={x,y:y-5.9*fall*fall,z,ground,scale:scale*(1-.65*fall),hidden:fall>=1}
}

function impact(root,{build,glow,white}){
  const burst=build(root,({box})=>{
    for(let j=0;j<9;j++){
      const a=j*tau/9
      box(j%2?gold:white,.59*Math.cos(a),.59*Math.sin(a),0,.39,.112,.083,0,0,a)
    }
  },glow)
  return (p,e,f,y)=>{
    const progress=(e.time-p.bump)/.195
    burst.visible=progress>=0&&progress<1
    if(!burst.visible)return
    burst.position.set(p.x,y+.42+2.25*f.pitch,p.z+2.25*f.lift)
    burst.rotation.x=-Math.asin(f.pitch)
    burst.scale.setScalar(.57+progress*.596)
  }
}

// Two shearing banks, each with its own bob. The lit vein empties into
// the nearest cleat, then the whole float drops out from under the deck.
function faultline(root,n,k){
  const {group,build,glow,white,T}=k
  const shape=new T.Shape()
  const bevel=.214
  for(const [i,x,z] of [[0,-1,1-bevel],[1,-1,-1+bevel],[2,-1+bevel,-1],[3,1-bevel,-1],
    [4,1,-1+bevel],[5,1,1-bevel],[6,1-bevel,1],[7,-1+bevel,1]]){
    shape[i?'lineTo':'moveTo'](x,z)
  }
  shape.closePath()
  const rock=new T.ExtrudeGeometry(shape,{depth:.67,bevelSize:.033,bevelThickness:.042,bevelSegments:1})
  const stone=build(root,({add,box,ball})=>{
    add(rock,ink,0,-.878,0,.957,1,.957,-Math.PI/2)
    add(rock,steel,0,-.797,0,.96,.967,.961,-Math.PI/2)
    add(rock,0x507795,0,-.36,0,.925,.92,.458,-Math.PI/2)
    for(const s of [-1,1]){
      box(ink,0,-.012,s*.728,1.692,.056,.196)
      ball(cream,s*.789,.027,.723,.062)
      ball(cream,s*.789,.027,-.724,.062)
    }
  })
  const vein=build(root,({box})=>{
    for(const s of [-1,1])box(white,0,.033,s*.727,1.423,.048,.127)
  },glow)
  const crack=build(root,({box})=>{
    for(const s of [-1,1]){
      box(red,0,.03,0,.217,.067,1.18,0,s*.798)
      box(gold,0,.071,0,.058,.04,1.06,0,s*.798)
    }
  },glow)
  root.remove(stone,vein,crack)
  const tiles=list(25,()=>{
    const body=group(root),surface=stone.clone(),line=vein.clone(),cross=crack.clone()
    body.add(surface,line,cross)
    surface.material=stone.material.clone()
    line.material=glow.clone()
    return {body,surface,line,cross}
  })
  let layout
  return (s,t,seat,f)=>{
    const e=s.event,time=frozen(e)
    const key=e.columnFirst+':'+e.nose
    if(layout!==key){
      layout=key
      for(const tile of deck(e,0)){
        const before=deck(e,tile.drop-.0001).find(a=>a.id===tile.id)
        tiles[tile.id].end=before
      }
    }
    const afloat=deck(e,time)
    tiles.forEach(({body,surface,line,cross,end},i)=>{
      const tile=afloat.find(a=>a.id===i)??end
      const left=tile.drop-time,fall=clamp(-left*1.56)
      body.visible=fall<1
      if(!body.visible)return
      body.position.set(tile.x+tile.x*fall*.082,tile.y-6*fall*fall,tile.z+tile.z*fall*.082)
      body.rotation.z=(i%2?1:-1)*fall*.55
      const warning=left<=3.00001&&tile.drop<15
      surface.material.color.setHex(warning?0xffac90:tile.drop===15?0x9cffcb:white)
      cross.visible=warning
      cross.scale.setScalar(1+.131*Math.sin(13*time))
      line.material.color.setHex(warning?left<1?red:gold:tile.drop===15?mint:ice)
      line.scale.x=Math.max(.01,warning?left/3:tile.drop/15)
    })
    s.players.forEach((p,i)=>pose(f,i,p,e,p.x,p.y+.062,p.z,mine(s,seat,i)?.731:.587))
    f.pointer={x:0,z:(s.players[seat].y+.062)*f.lift/f.pitch}
  }
}

// The lips tuck under the walking surface and extend to lipRadius.
// Their twin chevrons point inwards, even at an oblique bearing.
function ramps(root,n,k,rain){
  const {build,group,glow,white}=k
  const pivot=rain?3.99:3,length=lipRadius-pivot
  const lips=list(n,()=>{
    const bearing=group(root),hinge=group(bearing,pivot,rain?.398:0)
    build(hinge,({box})=>{
      box(ink,length/2,-.21,0,length,.38,2*lipHalf)
      box(coral,length/2,-.063,0,length,.12,2*lipHalf-.068)
      for(const side of [-1,1]){
        box(gold,length/2,.007,side*(lipHalf-.087),length,.044,.115)
        for(let j=0;j<2;j++)box(cream,length-.443-j*.514,.019,side*.17,.161,.047,.481,0,side*.718)
      }
    })
    const bar=build(hinge,({box})=>box(white,0,.034,0,.124,.066,1.105),glow.clone())
    bar.position.x=length-.112
    return {bearing,hinge,bar}
  })
  return s=>{
    const time=frozen(s.event)
    const drop=clamp((time-2.5)*2.31)
    lips.forEach(({bearing,hinge,bar},i)=>{
      bearing.visible=drop<1
      bearing.rotation.y=-s.players[i].start
      hinge.rotation.z=(rain?.23:0)-drop*drop*1.775
      bar.scale.z=Math.max(.01,1-time/2.5)
      bar.material.color.setHex(time>1.6?red:ice)
    })
  }
}

// Profile a solid by rings. All rings on the ramp share the simulation's
// polar outline. The collector uses the same quadratic rise as pilot feet.
function profile(T,rows,outline=()=>1){
  const g=new T.CylinderGeometry(1,1,1,96,rows.length-1,true)
  const a=g.attributes.position
  for(let j=0;j<a.count;j++){
    const [r,y]=rows[Math.floor(j/97)]
    const x=a.getX(j),z=a.getZ(j),scale=r*outline(Math.atan2(z,x))
    a.setXYZ(j,x*scale,y,z*scale)
  }
  g.computeVertexNormals()
  return g
}

function launchPad(root,e,{build,T}){
  const radial=a=>rampRadius(e,a)
  return build(root,({add,ring,box,disk})=>{
    const layer=(c,rows)=>add(profile(T,rows,radial),c,0,0,0,1,1,1)
    layer(0x82434b,[[0,0],[.615,0]])
    layer(0x975456,[[.615,0],[.63,0],[.889,0]])
    layer(ink,[[.89,0],[.918,0]])
    layer(gold,[[.918,0],[.962,0]])
    layer(coral,[[.962,0],[.99,-.038],[1,-.155],[1,-.39]])
    layer(ink,[[1,-.39],[.99,-.706],[.921,-.813],[.33,-.938]])
    ring(gold,0,-.892,0,1.59,.133)
    disk(ink,0,-.81,0,1.376,.72)
    disk(ink,0,.005,0,1.21,.027)
    ring(0xd18f63,0,.029,0,1.077,.04)
    for(const side of [-1,1])box(0xff9c4d,side*.633,.031,0,.163,.042,.596)
    for(let j=0;j<3;j++)box(0xdf9057,0,.031,(j-1)*.301,.963,.048,.137,0,j%2?.235:-.235)
    for(let j=0;j<24;j++){
      const a=j*tau/24,r=radial(a)*.834
      box(0xf8a559,r*Math.cos(a),.005,r*Math.sin(a),.19,.044,.089,0,-a)
    }
  })
}

function knuckle(root,n,k){
  const {T,build,glow,white,hue}=k
  const open=ramps(root,n,k,false)
  let spin,ramp
  // Coils compress on Plant. The dark footprint directly under the boot
  // is distinct from the ring showing where momentum will take the pilot.
  const spring=new T.TorusGeometry(.128,.044,6,52,2.62*tau)
  const {position,uv}=spring.attributes
  for(let i=0;i<position.count;i++)position.setZ(i,position.getZ(i)+uv.getX(i))
  spring.computeVertexNormals()
  const gear=list(n,i=>{
    const boots=build(root,({add,box})=>{
      for(const side of [-1,1]){
        add(spring,gold,side*.178,.022,0,1,1,1,-Math.PI/2)
        box(ink,side*.178,0,0,.333,.29,.456)
        box(hue[i],side*.178,1,0,.313,.219,.408)
      }
    })
    const target=build(root,({disk,ring})=>{
      disk(ink,0,0,0,.44,.043)
      ring(white,0,.041,0,.45,.081)
    },glow.clone())
    const hazard=build(root,({box})=>{
      for(const sign of [-1,1])box(white,0,.066,0,.13,.088,.69,0,sign*.78)
    },glow)
    const streak=build(root,({box})=>{
      for(const z of [.12,.36,.6,.84])box(hue[i],0,.069,z,.104,.079,.148)
    },glow)
    // Plant changes the forecast to a pair of bright grips on the deck.
    // Keep them until the next launch, including after the tap window.
    const grips=build(root,({box})=>{
      for(const side of [-1,1])for(const direction of [-1,1]){
        box(ink,side*.512,0,direction*.164,.219,.093,.465,0,side*direction*.47)
        box(gold,side*.512,.041,direction*.164,.13,.073,.37,0,side*direction*.47)
      }
    },glow)
    return {boots,target,hazard,streak,grips,spark:impact(root,k)}
  })
  return (s,t,seat,f)=>{
    const e=s.event
    if(spin!==e.spin){
      if(ramp){
        ramp.removeFromParent()
        ramp.geometry.dispose()
      }
      spin=e.spin
      ramp=launchPad(root,e,k)
    }
    open(s)
    s.players.forEach((p,i)=>{
      const {boots,target,hazard,streak,grips,spark}=gear[i]
      const local=mine(s,seat,i),r=local?.745:.62
      const h=p.planted?.111:p.y>.02?.36:.221
      const y=p.y+.092+h
      pose(f,i,p,e,p.x,y,p.z,r,.064)
      boots.visible=!p.out
      boots.position.set(p.x,p.y+.092,p.z)
      boots.scale.set(r,h,r)
      boots.rotation.y=Math.sin(p.angle)*.84
      grips.visible=local&&p.planted&&!p.out
      grips.position.set(p.x,.112,p.z)
      spark(p,e,f,y)
      const x=p.shadowX,z=p.shadowZ,dx=x-p.x,dz=z-p.z
      const length=Math.hypot(dx,dz)
      const show=local&&!p.out&&length>.26
      target.visible=streak.visible=show
      const safe=supported(s,{x,z},rampRadius(e,Math.atan2(z,x)),e.time+(p.flight??0))
      hazard.visible=show&&!safe
      if(!show)return
      const limit=Math.min(1,(f.width/2-.56)/Math.abs(x||.01),
        (z>0?-f.floor-.46:f.ceiling-.46)/(Math.abs(z||.01)*f.pitch))
      target.position.set(x*limit,.149,z*limit)
      hazard.position.copy(target.position)
      target.material.color.setHex(safe?hue[i]:red)
      streak.position.set(p.x,.066,p.z)
      const sx=target.position.x-p.x,sz=target.position.z-p.z
      streak.rotation.y=Math.atan2(sx,sz)
      streak.scale.z=Math.hypot(sx,sz)
    })
  }
}

// A vertical shear keeps the horizontal play coordinates fixed. The
// gimbal can rock without shifting a single collision or pilot shadow.
const slope=.244
function cant(group,x,z,y=0,tx=0,tz=0){
  group.matrixAutoUpdate=false
  group.matrix.set(1,0,0,tx, x,1,z,y, 0,0,1,tz, 0,0,0,1)
  group.matrixWorldNeedsUpdate=true
}

function barrel(root,rim,{build,T}){
  build(root,({add,ring,box})=>{
    const layer=(color,rows)=>add(profile(T,rows),color,0,0,0,1,1,1)
    const rows=(start,end)=>list(6,i=>{
      const r=start+(end-start)*i/5
      return [r,.025*r*r]
    })
    layer(0x27789f,rows(0,1.8))
    layer(0x318baa,rows(1.8,rim-.29))
    layer(ink,rows(rim-.29,rim-.211))
    layer(cream,rows(rim-.211,rim-.044))
    layer(steel,[[rim-.044,.42],[rim,.372],[rim,.161],[rim-.295,-.368],[rim-.692,-.657],[.62,-1.079]])
    ring(ice,0,.145,0,rim-.036,.078)
    ring(gold,0,-.338,0,rim-.335,.104)
    for(const r of [1.81,2.86])ring(0x4ba5bf,0,.025*r*r,0,r,.036)
    for(let j=0;j<24;j++){
      const a=j*tau/24
      box(0x9bdddf,3.58*Math.cos(a),.309,3.58*Math.sin(a),j%3?.198:.387,.071,.087,0,-a)
    }
  })
}

// A weighted plumb bob under the front edge reads like a compass, even
// with no horizon visible. Its displacement shows strength and direction.
function plumb(root,n,{group,build,glow,white}){
  // Mount in the gap between the two nearest boarding lips, including
  // on a six-seat crew where a pilot boards exactly at six o'clock.
  const angle=n<3?tau/4:Math.round(n/4)*tau/n
  const x=Math.cos(angle),z=Math.sin(angle)
  const dial=group(root)
  build(dial,({ball,box,disk,ring})=>{
    box(steel,-.73*x,-.17,-.73*z,.399,.296,1.7,0,Math.atan2(x,z))
    disk(ink,0,0,0,.762,.26)
    ring(cream,0,.121,0,.709,.064)
    ball(white,0,.176,0,.093)
    for(let j=0;j<4;j++){
      const a=j*tau/4
      box(white,.557*Math.cos(a),.15,.557*Math.sin(a),.139,.047,.079,0,-a)
    }
  })
  const arm=build(dial,({box})=>box(gold,0,.206,.5,.091,.082,1),glow)
  const weight=build(dial,({ball})=>{
    ball(coral,0,.232,0,.182)
    ball(gold,-.058,.356,.028,.083)
  })
  dial.position.set(x*4.82,-.316,z*4.82)
  return (e,f)=>{
    dial.rotation.x=Math.acos(f.pitch)
    const r=Math.hypot(e.tiltX,e.tiltZ)
    const length=.527*Math.sqrt(r)
    arm.rotation.y=Math.atan2(e.tiltX,e.tiltZ)
    arm.scale.z=Math.max(.001,length)
    const m=length/Math.max(.001,r)
    weight.position.set(e.tiltX*m,0,e.tiltZ*m)
  }
}

function storm(root,k){
  const {group,build,T,white,glow}=k
  const gem=new T.DodecahedronGeometry(1)
  const rock=build(root,({add,ball})=>{
    add(gem,0xb3edff,0,0,0,.663,.713,.704,.562,0,.614)
    add(gem,0x68bce2,-.395,-.147,.263,.256,.285,.225)
    add(gem,white,.294,.342,-.282,.384,.371,.383)
    ball(white,-.266,.517,.317,.134)
  })
  const zone=group(root),marked=group(root),closing=group(root)
  build(zone,({ring,box})=>{
    ring(ink,0,0,0,1,.055)
    ring(red,0,.044,0,1,.037)
    for(let j=0;j<12;j++){
      const a=j*tau/12
      box(cream,.886*Math.cos(a),.038,.886*Math.sin(a),.107,.049,.064,0,-a)
    }
  },glow)
  build(closing,({ring})=>ring(gold,0,.067,0,1,.039),glow)
  build(marked,({disk,box})=>{
    disk(ink,0,0,0,.443,.056)
    for(const side of [-1,1])box(red,0,.047,0,.163,.051,.723,0,side*.786)
  },glow)
  const chips=list(12,i=>build(root,({add})=>{
    add(gem,i%2?white:ice,0,0,0,.092,.227,.139)
  }))
  const dent=group(root)
  build(dent,({disk,ring,box})=>{
    disk(0x225174,0,.007,0,.413,.046)
    ring(0x56b4d1,0,.04,0,.421,.075)
    for(let i=0;i<5;i++){
      const a=tau*i/5
      box(ink,.539*Math.cos(a),.032,.539*Math.sin(a),.431,.059,.065,0,-a)
    }
  })
  // The rim of a circle on y=.025*(x²+z²) lies in this exact plane.
  function place(node,h,r=0){
    const y=.025*(h.x*h.x+h.z*h.z+r*r)+.065
    cant(node,.05*h.x,.05*h.z,y,h.x,h.z)
    if(r)node.matrix.scale(new T.Vector3(r,1,r))
  }
  return e=>{
    const h=e.hail,d=e.dent
    zone.visible=marked.visible=!!h&&!e.done
    rock.visible=closing.visible=false
    if(zone.visible){
      const left=h.at-e.time
      place(zone,h,e.blast)
      place(marked,h)
      closing.visible=left>.12
      place(closing,h,Math.max(.01,clamp(left/3.3)*e.blast))
      const q=clamp(1-left/1.21)
      rock.visible=q>0
      const y=.025*(h.x*h.x+h.z*h.z)+.675
      rock.position.set(h.x+(h.x>0?1:-1)*(1-q)*2.47,y+4.8*(1-q*q),h.z-1.7*(1-q))
      rock.rotation.set(2*q,3*q,-4*q)
    }
    dent.visible=!!d
    if(d)place(dent,d)
    const age=d?clamp((e.time-d.at)/.621):1
    chips.forEach((chip,i)=>{
      chip.visible=age<1
      if(!chip.visible)return
      const a=tau*i/12,r=.28+age*(i%2?2.53:1.89)
      const x=d.x+r*Math.cos(a),z=d.z+r*Math.sin(a)
      chip.position.set(x,.025*(x*x+z*z)+.19+5*age*(1-age),z)
      chip.scale.setScalar(1-age)
      chip.rotation.set(i+age*4,0,-a+age*8)
    })
  }
}

function gimbal(root,n,k){
  const bowl=k.group(root)
  let ready=false
  const lips=ramps(bowl,n,k,true),hail=storm(bowl,k),dial=plumb(root,n,k)
  const sparks=list(n,()=>impact(root,k))
  // The regular rig shadow remains level. Fit the contact patch under
  // each boot to the local tangent, including at the steep outer rim.
  const shade=k.glow.clone()
  shade.transparent=true
  shade.opacity=.37
  shade.depthWrite=false
  const patches=list(n,()=>k.build(bowl,({disk})=>disk(ink,0,0,0,.359,.016),shade))
  k.build(root,({disk,ball,ring})=>{
    disk(ink,0,-1.84,0,1.019,1.391)
    ball(gold,0,-1.49,0,1.321)
    ring(steel,0,-1.187,0,1.354,.187)
  })
  return (s,t,seat,f)=>{
    const e=s.event
    if(!ready){
      barrel(bowl,e.rim,k)
      ready=true
    }
    cant(bowl,-slope*e.tiltX,-slope*e.tiltZ)
    lips(s)
    dial(e,f)
    hail(e)
    s.players.forEach((p,i)=>{
      const y=p.y-slope*(e.tiltX*p.x+e.tiltZ*p.z)+.062
      pose(f,i,p,e,p.x,y,p.z,mine(s,seat,i)?.751:.564)
      patches[i].visible=!p.out
      cant(patches[i],.05*p.x,.05*p.z,p.y+.046,p.x,p.z)
      sparks[i](p,e,f,y)
    })
    f.pointer={x:0,z:f.pilots[seat].ground*f.lift/f.pitch}
  }
}

// The roof and its pressure gauge face the raised camera. North on the
// gauge stays up on screen, as does north on each pilot's smaller fin.
function face(o,f,x,y,d=0){
  o.position.set(x,y*f.lift+d*f.pitch,d*f.lift-y*f.pitch)
  o.rotation.x=-Math.asin(f.pitch)
}

function arrow(T){
  const shape=new T.Shape()
  shape.moveTo(0,.93)
  for(const [x,y] of [[.76,.117],[.313,.117],[.313,-.703],[-.313,-.703],[-.313,.117],[-.76,.117]])shape.lineTo(x,y)
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:.07,bevelSize:.035,bevelThickness:.025,bevelSegments:2})
}

function weathercock(root,k,blade){
  const {build,group,T,white,glow}=k
  const roof=group(root),wheel=group(roof),bent=group(wheel)
  build(roof,({add,box,ball})=>{
    const disc=new T.CylinderGeometry(1,1,1,64)
    const hoop=new T.TorusGeometry(1,.047,8,72)
    const circle=(c,r,y,h)=>add(disc,c,0,0,y,r,h,r,Math.PI/2)
    circle(ink,2.377,-.616,.542)
    circle(0xe3743a,2.311,-.294,.22)
    circle(0xffc44d,2.204,-.204,.25)
    circle(ink,1.958,-.104,.292)
    circle(0x214f65,1.795,.022,.085)
    add(hoop,cream,0,0,.043,1.919,1.919,1)
    for(let i=0;i<24;i++){
      const a=i*tau/24,x=Math.cos(a),y=Math.sin(a)
      if(i%6)box(0x72c4c7,x*1.614,y*1.614,.091,.152,.056,.043,0,0,a)
      else ball(white,x*1.63,y*1.63,.108,.119)
    }
  })
  const ring=build(roof,({add})=>add(new T.TorusGeometry(1,.044,8,72),mint,0,0,.267,1,1,1),glow)
  const reeds=list(7,i=>{
    const stalk=group(bent,(i-3)*.21,-.581,.224)
    build(stalk,({box,ball})=>{
      const length=1.63-.19*Math.abs(i-3)
      box(i%2?0xb1e84a:0x66c856,0,length*.5,0,.098,length,.092)
      ball(i%2?gold:0xe88934,0,length,0,.119,.298,.12)
      ball(0x56b967,.125,.48,0,.097,.437,.081,-.396)
      ball(0x92dc69,-.139,.318,.016,.103,.473,.083,.474)
    })
    return stalk
  })
  const pointer=build(wheel,({add})=>{
    add(blade,ink,0,.098,.733,1.12,1.111,1)
    add(blade,gold,0,.098,.85,.924,.924,1)
  },glow)
  return (e,t,f)=>{
    face(roof,f,0,0,-.348)
    ring.visible=e.phase==='live'
    ring.scale.setScalar(1.919+1.262*clamp(1-e.age/2.4))
    wheel.rotation.z=e.wind<0?0:-e.wind*tau/4
    pointer.visible=e.wind>=0
    bent.rotation.x=e.wind<0?.859:.242
    reeds.forEach((stalk,j)=>{
      stalk.rotation.z=(3-j)*.158+.088*Math.sin(6*t+j*.592)
      stalk.rotation.x=.158*Math.cos(6*t+j)
    })
  }
}

function vane(root,n,k){
  const {build,T,group,hue,glow,white}=k
  const blade=arrow(T)
  const gauge=weathercock(root,k,blade)
  const stations=list(n,i=>{
    const base=group(root),fin=group(root)
    build(base,({disk,ring,box})=>{
      box(steel,0,-1.09,0,.337,1.864,.337)
      disk(ink,0,-.346,0,.792,.566)
      disk(steel,0,-.086,0,.772,.145)
      ring(hue[i],0,-.091,0,.737,.073)
    })
    build(fin,({add})=>{
      add(new T.CylinderGeometry(1,1,1,28),ink,0,0,0,.648,.208,.648,Math.PI/2)
      add(new T.TorusGeometry(.601,.058,7,32),hue[i],0,0,.113,1,1,1)
    })
    const needle=build(fin,({add})=>add(blade,white,0,0,.169,.522,.522,.61),glow)
    const neutral=build(fin,({ball})=>{
      for(let j=-1;j<=1;j++)ball(hue[i],j*.209,0,.197,.079)
    },glow)
    return {base,fin,needle,neutral}
  })
  return (s,t,seat,f)=>{
    const e=s.event
    gauge(e,t,f)
    const count=Math.ceil(n/2),gap=Math.min(2.418,(f.ceiling-f.floor-1.061)/count)
    const center=(f.ceiling+f.floor)/2-.585
    s.players.forEach((p,i)=>{
      const {base,fin,needle,neutral}=stations[i]
      // Keep local pilots in the first row with space for YOU / P1 / P2.
      const j=s.local?i:(n+i-seat)%n
      const side=j%2?1:-1,local=mine(s,seat,i)
      const y=center+((count-1)*.5-Math.floor(j/2))*gap
      const x=3.76*side,z=-y/f.pitch,scale=local?.804:.632
      const fall=p.out?clamp((e.time-p.fellAt)/.59):0
      base.position.set(x,-5.9*fall*fall,z)
      base.visible=fall<1
      base.scale.setScalar(1-.65*fall)
      pose(f,i,p,e,x,.045,z,scale)
      face(fin,f,5.073*side,y+.38,3)
      fin.visible=!p.out
      fin.scale.setScalar(local?1.267:1.039)
      needle.visible=p.fin>=0
      neutral.visible=p.fin<0
      needle.rotation.z=-p.fin*tau/4
    })
    f.pointer={x:s.players[seat].x,z:s.players[seat].z}
  }
}
