import { canopy as sag, turncoat as spin, cameo as photo, canopyHeight, weightHeight, rotate, cameoScore, laneCenter, silk, snareEnd } from './masque.js'

const ink=0x131633, violet=0x593863, teal=0x21757a, navy=0x262453
const amber=0xffba49, ivory=0xfff3bf, scarlet=0xff4567, ice=0x5df6eb
const sides=[-1,1], tau=2*Math.PI
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))

// The seating arrangement is shared, even in a two-player local match.
// Keep a fixed projection for the arena so steering stays screen-relative.
export function props(root,id,seats,k){
  const screen=k.group(root), stage=k.group(screen)
  const pitch=.9, lift=Math.sqrt(1-pitch*pitch)
  stage.rotation.x=Math.asin(pitch)
  skyline(screen,k)
  const draw={canopy,turncoat,cameo,silkrun}[id](stage,k,seats)
  const chips=list(seats,()=>medallion(screen,k))
  const clock=medallion(screen,k)
  const pins=list(seats,i=>contactPin(screen,k,i))
  return (s,t,seat,f)=>{
    const space=f.ceiling-f.floor
    const wide=f.width>space*1.6
    const scale=Math.min(f.width/11.4,space/(wide?10.2:11.5))
    const mid=(f.ceiling+f.floor)/2
    screen.rotation.x=-Math.asin(f.pitch)
    screen.position.set(0,mid*f.lift,-mid*f.pitch)
    screen.scale.setScalar(scale)
    f.pointer={x:0,z:mid/(scale*pitch),sx:1/scale,sz:f.pitch/(scale*pitch)}
    const local=i=>s.local?i<2:i===seat
    const px=scale*f.unit
    const {event:e}=s
    const size=Math.min(1.08,Math.max(.74,18/px))
    const left=Math.max(0,Math.ceil((840-e.tick)/60))
    const clockSize=wide?Math.min(2.1,Math.max(1.24,24/px)):size
    clock(e.end||!left?'✦':left,wide?6.8:0,wide?3.7:5.16,clockSize,left<=3?scarlet:amber)
    const occupied=[]
    const reserve=(x,y,h)=>occupied.push({x,y,w:h*8/7,h})
    reserve(wide?6.8:0,wide?3.7:5.16,clockSize)
    const scores=draw(s,local)
    const bodies=[]
    s.players.forEach((p,i)=>{
      const y=id==='canopy'?canopyHeight(e,p.x,p.z):0
      const level=mid+scale*(lift*y-pitch*p.z)
      const depth=scale*(pitch*y+lift*p.z)
      const ground=level*f.lift+depth*f.pitch
      const pose=f.pilots[i]={
        x:p.x*scale,z:depth*f.lift-level*f.pitch,ground,
        y:ground+scale*(p.y-y)*lift/f.lift,
        scale:scale*(local(i)?.54:.46),depth:scale*(local(i)?1.7:.85),
        noMarker:true, headPitch:-.46, yaw:p.angle,
        run:Math.min(1,Math.hypot(p.vx,p.vz)*36)
      }
      if(p.out)pose.hidden=true
      if(e.end||e.tick===840)pose.run=0
      if(p.lunge||p.burst||p.stun||p.hop)pose.stroke=p.stun?1:.55
      const [text,tint]=scores[i]
      const originY=lift*p.y-pitch*p.z
      pins[i](null)
      if(!p.out)bodies.push({i,originX:p.x,originY,x:p.x,y:originY,
        radius:local(i)?.53:.43,local:local(i)})
      const side=i%2?1:-1
      const row=Math.floor(i/2)
      const chipX=wide?side*6.7:side*(1.46+row*1.13)
      const chipY=wide?1.5-row*1.7:5.16
      chips[i](text,chipX,chipY,wide?1.35:.78,tint,local(i))
      reserve(chipX,chipY,wide?1.35:.78)
    })
    spread(bodies)
    if(s.local)placeLabels(bodies,occupied,px,f.width/scale,space/scale)
    for(const point of bodies){
      const {i,x,y,originX,originY}=point
      const pose=f.pilots[i]
      pose.x+=(x-originX)*scale
      pose.z-=(y-originY)*scale/f.pitch
      pins[i](point)
    }
  }
}

// Separate only the displayed bodies. The colored pin remains at the
// actual feet and the catch, punch and steering geometry never move.
function spread(pilots){
  for(let pass=0;pass<14;pass++){
    let moved=false
    for(let i=0;i<pilots.length;i++){
      const a=pilots[i]
      for(let j=i+1;j<pilots.length;j++){
        const b=pilots[j]
        const dx=b.x-a.x,dy=b.y-a.y
        const min=a.radius+b.radius
        const distance=Math.hypot(dx,dy)
        if(distance>=min-.002)continue
        const angle=distance<.001?(i+j)*2.4:Math.atan2(dy,dx)
        const overlap=min-distance
        const pushX=Math.cos(angle)*overlap,pushY=Math.sin(angle)*overlap
        const share=a.local&&!b.local?0:b.local&&!a.local?1:.5
        a.x-=pushX*share
        a.y-=pushY*share
        b.x+=pushX*(1-share)
        b.y+=pushY*(1-share)
        moved=true
      }
    }
    for(const p of pilots){
      p.x=Math.min(5.08,Math.max(-5.08,p.x))
      p.y=Math.min(4.43,Math.max(-4.57,p.y))
    }
    if(!moved)break
  }
}

// Account for the cap height inside the badge, then find the closest
// clear position around each local helmet in the playable screen area.
function placeLabels(bodies,occupied,px,width,height){
  const h=Math.max(.55,24/px), w=h*8/7
  for(const p of bodies){
    occupied.push({x:p.x,y:p.y+.27,w:2*p.radius,h:2*p.radius+.26})
    occupied.push({x:p.originX,y:p.originY,w:.38,h:.38})
  }
  for(const p of bodies){
    if(!p.local)continue
    const side=p.i===0?-1:1
    let best=Infinity
    for(let ring=0;ring<12;ring++){
      const radius=.62+w/2+ring*.32
      for(let j=0;j<16;j++){
        const a=tau*j/16
        const x=p.x+side*radius*Math.cos(a),y=p.y+.27+radius*Math.sin(a)
        if(Math.abs(x)+w/2>width/2||Math.abs(y)+h/2>height/2)continue
        if(occupied.some(b=>Math.abs(b.x-x)<(b.w+w)/2+.08&&Math.abs(b.y-y)<(b.h+h)/2+.08))continue
        const cost=radius+.15*(1-Math.cos(a))
        if(cost<best){
          best=cost
          p.label={x,y,w,h}
        }
      }
      if(p.label)break
    }
    if(p.label)occupied.push(p.label)
  }
}

function contactPin(screen,k,i){
  const color=k.hue[i]
  const anchor=k.group(screen)
  const stem=k.build(anchor,({box})=>{
    box(ink,.5,0,0,1,.13,.04)
    box(color,.5,0,.035,1,.068,.043)
  },k.glow)
  const pin=k.build(anchor,({ball})=>{
    ball(ink,0,0,0,.18)
    ball(color,0,0,.075,.13)
  },k.glow)
  const halo=k.build(screen,({add})=>{
    add(new k.T.TorusGeometry(.48,.054,6,32),ivory,0,0,0,1,1,1)
  },k.glow)
  const label=medallion(screen,k)
  const leader=k.build(screen,({box})=>{
    box(ink,.5,0,0,1,.145,.04)
    box(color,.5,0,.035,1,.087,.043)
  },k.glow)
  return point=>{
    leader.visible=!!point?.label
    anchor.visible=!!point
    halo.visible=!!point?.local
    label(null)
    if(!point)return
    const {x,y,originX,originY,local}=point
    const dx=x-originX,dy=y-originY,length=Math.hypot(dx,dy)
    anchor.visible=length>.045
    anchor.position.set(originX,originY,2.8)
    stem.rotation.z=Math.atan2(dy,dx)
    stem.scale.x=length
    pin.scale.setScalar(local?1.14:1)
    if(!local)return
    halo.position.set(x,y+.27,2.5)
    if(point.label){
      const target=point.label
      leader.position.set(x,y+.27,2.4)
      leader.rotation.z=Math.atan2(target.y-y-.27,target.x-x)
      leader.scale.x=Math.hypot(target.x-x,target.y-y-.27)
      label('P'+(i+1),target.x,target.y,target.h,color,true)
    }
  }
}

function medallion(parent,{T}){
  const c=document.createElement('canvas')
  c.width=128
  c.height=112
  const pen=c.getContext('2d'),map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  tag.renderOrder=20
  parent.add(tag)
  let last
  return (text,x,y,h,tint,local=false)=>{
    tag.visible=text!==null
    if(!tag.visible)return
    tag.position.set(x,y,8)
    tag.scale.set(h*8/7,h,1)
    const key=[text,tint,local].join('/')
    if(last===key)return
    last=key
    pen.clearRect(0,0,128,112)
    pen.beginPath()
    pen.roundRect(6,6,116,100,28)
    pen.fillStyle='#131633'
    pen.fill()
    pen.strokeStyle='#'+tint.toString(16).padStart(6,'0')
    pen.lineWidth=local?13:8
    pen.stroke()
    pen.fillStyle=local?'#ffffff':'#fff3cf'
    pen.font='bold 76px system-ui'
    pen.textAlign='center'
    pen.textBaseline='middle'
    pen.fillText(text,64,59,92)
    map.needsUpdate=true
  }
}

function skyline(parent,{build,glow}){
  build(parent,({box,ball})=>{
    box(ink,0,0,-8,64,40,.1)
    for(let j=-24;j<=24;j++){
      const x=j*.92, y=2.5*Math.cos(j*2.81)+1.3*Math.sin(j*.78)
      box(navy,x,y-8,-7.8,.91,16,.12)
      box(violet,x,y-.12,-7.68,1,.28,.12)
      for(let i=0;i<3;i++)box(i===1?ivory:amber,x+.2*(i-1),y-.46,-7.5,.088,.19,.1)
      ball(amber,x,y+.22,-7.69,.07)
      ball(ivory,x,y+5+(j*j%7)*.6,-7.6,.04)
    }
    for(const side of sides){
      for(let j=0;j<11;j++){
        const x=side*(5.1+j*.74), y=4.6+Math.cos(j*.65)
        ball(amber,x,y,-7,.12,.18,.12)
        box(scarlet,x,y+.12,-7,.18,.08,.18)
      }
    }
  },glow)
}

function circle(parent,k,r){
  k.build(parent,({disk,ring,box})=>{
    disk(ink,0,-.33,0,r+.18,.56)
    disk(navy,0,-.06,0,r,.1)
    ring(amber,0,0,0,r,.066)
    ring(violet,0,0,0,r-.23,.08)
    for(let j=0;j<72;j++){
      const a=j*tau/72
      box(j%3?ivory:amber,r*Math.sin(a),.026,r*Math.cos(a),.19,.05,.07,0,a)
    }
  })
}

function arrow(parent,k,color){
  return k.build(parent,({box})=>{
    box(color,0,0,0,.14,.05,.76)
    for(const d of sides)box(color,d*.145,0,.31,.14,.05,.5,0,-d*.76)
  },k.glow)
}

// A continuous sheet follows the same height field as the pilots. The
// radial panels share seam vertices, including the fixed outer hem.
function sheet(parent,{T},points,indices,colors){
  const g=new T.BoxGeometry()
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  const pos=new T.Float32BufferAttribute(points.flat(),3)
  g.setAttribute('position',pos)
  g.setAttribute('color',new T.Float32BufferAttribute(colors.flatMap(c=>new T.Color(c).toArray()),3))
  g.setIndex(indices)
  g.clearGroups()
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.76}))
  mesh.frustumCulled=false
  parent.add(mesh)
  return height=>{
    for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)))
    pos.needsUpdate=true
    g.computeVertexNormals()
  }
}

function canopy(stage,k){
  const {build,group}=k
  const steps=128, rows=24, points=[], indices=[], colors=[]
  const rim=sag.apothem
  for(let i=0;i<=rows;i++){
    for(let j=0;j<steps;j++){
      const a=(j/steps-1/16)*tau
      const r=i/rows*rim/Math.cos((j%16-8)*tau/steps)
      points.push([r*Math.sin(a),0,r*Math.cos(a)])
      colors.push(i===rows||j%16===0||i===rows-1&&j%2?amber:i%6===0?0x477b8e: j%32<16?teal:0x235c72)
      const n=i*steps+j, next=i*steps+(j+1)%steps
      if(i)indices.push(n-steps,next-steps,n,n,next-steps,next)
    }
  }
  const fabric=sheet(stage,k,points,indices,colors)
  build(stage,({box,ball})=>{
    for(let j=0;j<8;j++){
      const a=j*tau/8, x=Math.sin(a), z=Math.cos(a)
      box(ink,x*rim,-.25,z*rim,2*rim*Math.tan(tau/16),.32,.16,0,a)
      const edge=a+tau/16
      ball(amber,rim*Math.sin(edge)/Math.cos(tau/16),0,rim*Math.cos(edge)/Math.cos(tau/16),.15)
      box(amber,5.5*Math.sin(edge),-.16,5.5*Math.cos(edge),.06,.08,1.8,0,edge)
    }
  })
  const weights=[]
  return ({event:e,players})=>{
    const tick=e.end||e.tick
    fabric((x,z)=>canopyHeight(e,x,z))
    // Replay can follow a finish that froze a weight in midair.
    for(let i=e.weights.length;i<weights.length;i++)weights[i].root.visible=false
    e.weights.forEach((w,i)=>{
      if(!weights[i]){
        const root=group(stage), body=group(root)
        build(body,({ball,ring,box})=>{
          ball(ink,0,0,0,sag.hit,.68*sag.hit,sag.hit)
          ring(scarlet,0,0,0,sag.hit,.08)
          ring(amber,0,.48*sag.hit,0,.7*sag.hit,.045)
          box(amber,0,.84*sag.hit,0,.22,.3,.24)
          for(const d of sides)box(ivory,0,.71*sag.hit,0,.64,.07,.12,0,d*.78)
        })
        const cord=build(body,({box})=>box(amber,0,1,0,.047,2,.047))
        const points=[],indices=[],colors=[]
        for(let j=0;j<64;j++){
          const a=tau*j/64, x=Math.sin(a),z=Math.cos(a)
          for(const r of [0,sag.hit-.07,sag.hit-.03,sag.hit+.04]){
            points.push([x*r,0,z*r])
            colors.push(r<sag.hit-.03?ink:j%4?scarlet:ivory)
          }
          const n=4*j, next=(n+4)%256
          for(let v=0;v<3;v++)indices.push(n+v,next+v,n+v+1,n+v+1,next+v,next+v+1)
        }
        const mark=group(root), drape=sheet(mark,k,points,indices,colors)
        weights.push({root,body,mark,drape,cord})
      }
      const {root,body,mark,drape,cord}=weights[i]
      const age=tick-w.at
      root.visible=age>=-sag.warning&&age<55
      if(!root.visible)return
      root.position.set(w.x,canopyHeight(e,w.x,w.z)+.045,w.z)
      const height=weightHeight(e,w)
      body.position.y=height-root.position.y+.68*sag.hit
      body.rotation.y=age*.09
      cord.scale.y=Math.max(.05,(6-height)/2)
      mark.visible=age<=0
      if(mark.visible)drape((x,z)=>canopyHeight(e,w.x+x,w.z+z)-root.position.y+.037)
    })
    return players.map((p,i)=>[p.out?'×':e.end?p.awake?'✓':'×':p.hop?'↑':p.cooldown?'…':'●',k.hue[i]])
  }
}

function turncoat(stage,k,seats){
  const {T,group,build,glow}=k
  const kite=new T.Shape()
  spin.vertices.forEach(({x,z},i)=>kite[i?'lineTo':'moveTo'](x,-z))
  kite.closePath()
  const base=new T.ExtrudeGeometry(kite,{depth:.42,bevelEnabled:false}).rotateX(-Math.PI/2)
  build(stage,({add,box,ball})=>{
    add(base,navy,0,-.43,0,1,1,1)
    spin.vertices.forEach(({x,z},i)=>{
      const end=spin.vertices[(i+1)%spin.vertices.length]
      const dx=end.x-x,dz=end.z-z
      const n=Math.ceil(Math.hypot(dx,dz)*4)
      for(let j=0;j<n;j++)box(j%4?amber:ivory,x+dx*j/n,0,z+dz*j/n,.21,.07,.1,0,-Math.atan2(dz,dx))
      ball(amber,x,.08,z,.19)
    })
  })
  // The two bends are separate embroidered patches. Only the upcoming
  // change appears on the bunting outside the court.
  function bend(x,z,color){
    const root=group(stage,x,.03,z)
    build(root,({box})=>{
      box(color,0,0,-.14,.14,.04,.78)
      box(color,.29,0,-.51,.71,.04,.14)
      for(const d of sides)box(color,.64,0,-.51+d*.14,.42,.05,.13,0,d*.78)
    },glow)
    return root
  }
  const now=bend(0,0,0x5a8093), next=bend(4.65,-3,amber)
  now.scale.setScalar(1.9)
  const marks=list(seats,()=>{
    const input=group(stage)
    build(input,({box})=>{
      for(const d of sides){
        box(ivory,d*.08,0,0,.048,.05,.72)
        box(ivory,d*.13,0,.48,.07,.05,.38,0,-d*.8)
      }
    },glow)
    return {input,travel:arrow(stage,k,ice)}
  })
  function flower(color){
    const root=group(stage)
    const line=build(root,({box})=>{
      for(let j=0;j<48;j++)box(color,0,0,(j+.5)/48,.055,.036,.012)
    },glow)
    const prize=group(root)
    build(prize,({ball,ring})=>{
      ring(color,0,0,0,spin.pickup,.036)
      for(let j=0;j<8;j++){
        const a=tau*j/8
        ball(j%2?color:ivory,.22*Math.sin(a),.18,.22*Math.cos(a),.148,.13,.148)
      }
      ball(amber,0,.29,0,.16)
    })
    return item=>{
      root.visible=!!item&&!item.taken
      if(!root.visible)return
      const {from,to,x,z}=item
      const dx=to.x-from.x,dz=to.z-from.z
      line.position.set(from.x,.05,from.z)
      line.rotation.y=Math.atan2(dx,dz)
      line.scale.z=Math.hypot(dx,dz)
      prize.position.set(x,.12,z)
    }
  }
  const current=flower(scarlet), ghost=flower(0x7596a7)
  return ({event:e,players},local)=>{
    current(e.prize)
    ghost(e.next)
    now.scale.x=e.turn*1.9
    next.visible=!!e.nextTurn
    next.scale.x=e.nextTurn||1
    return players.map((p,i)=>{
      const {input,travel}=marks[i]
      const {inputX:x,inputZ:z}=p
      input.visible=travel.visible=local(i)&&!!(x||z)
      if(input.visible){
        const d=rotate(x,z,e.turn)
        input.position.set(p.x+.88*x,.075,p.z+.88*z)
        input.rotation.y=Math.atan2(x,z)
        travel.position.set(p.x+.91*d.x,.08,p.z+.91*d.z)
        travel.rotation.y=Math.atan2(d.x,d.z)
      }
      return [p.catches,k.hue[i]]
    })
  }
}

function cameo(stage,k,seats){
  const {T,build,group,glow}=k
  circle(stage,k,photo.radius)
  const target=build(stage,({ring,box})=>{
    ring(ivory,0,0,0,photo.bands[3],.034)
    for(let j=0;j<32;j++){
      const a=j*tau/32
      box(ice,Math.sin(a)*photo.bands[3],.01,Math.cos(a)*photo.bands[3],.19,.03,.09,0,a)
    }
  },glow)
  const dais=group(stage)
  build(dais,({disk,ring,box})=>{
    photo.bands.forEach((r,i)=>{
      const color=[0xbb623e,0x985571,0x6c4f86,0x2b5e85][i]
      disk(color,0,-.027-i*.006,0,r,.052)
      ring(i?ivory:amber,0,0,0,r,.033)
      for(let j=0;j<12*(i+1);j++){
        const a=j*tau/(12*(i+1))
        box(amber,r*Math.sin(a),.014,r*Math.cos(a),.12,.03,.064,0,a)
      }
    })
  })
  // The embroiderer's hoop is always downstage, even as the dais travels.
  build(stage,({add,ball,box})=>{
    add(new T.TorusGeometry(.92,.083,8,48),amber,0,.63,4.8,1,1,1)
    for(const d of sides){
      box(amber,d*.91,.12,4.8,.22,.53,.23)
      ball(ice,d*.7,.66,4.82,.15)
      box(ice,d*.48,.16,4.45,.14,.04,.55,0,d*.6)
    }
  })
  const fans=list(seats,i=>{
    const fan=group(stage)
    const rib=new T.ConeGeometry(.11,photo.fan,5)
    build(fan,({add,box})=>{
      for(let j=-6;j<=6;j++){
        const a=j*photo.arc/6
        add(rib,j%2?k.hue[i]:ivory,Math.sin(a)*photo.fan/2,0,Math.cos(a)*photo.fan/2,
          1,1,1,-Math.PI/2,a)
        box(amber,Math.sin(a)*photo.fan,0,Math.cos(a)*photo.fan,.34,.044,.065,0,a)
      }
    },new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.7,depthWrite:false}))
    const shield=build(stage,({ring})=>ring(ice,0,0,0,.59,.044),glow)
    const relief=build(stage,({ring,disk})=>{
      disk(k.hue[i],0,0,0,.44,.1)
      ring(amber,0,.054,0,.43,.038)
    })
    const facing=arrow(stage,k,k.hue[i])
    return {fan,shield,facing,relief}
  })
  return ({event:e,players})=>{
    target.position.set(e.target.x,.019,e.target.z)
    dais.position.set(e.dais.x,.024,e.dais.z)
    return players.map((p,i)=>{
      const {fan,shield,facing,relief}=fans[i]
      relief.visible=e.tick===840&&p.band>0
      relief.position.set(p.x,.032,p.z)
      const age=e.tick-p.strike-photo.windup
      fan.visible=e.tick<840&&(!!p.windup||age>=0&&age<12)
      if(fan.visible){
        fan.position.set(p.x,.22,p.z)
        fan.rotation.y=p.fanAngle
        fan.scale.setScalar(p.windup?1-.75*p.windup/photo.windup:1)
      }
      shield.visible=e.tick<840&&!!p.shield
      shield.position.set(p.x,.08,p.z)
      facing.position.set(p.x+.69*Math.sin(p.angle),.055,p.z+.69*Math.cos(p.angle))
      facing.rotation.y=p.angle
      const value=cameoScore(e,p)
      return [value,k.hue[i]]
    })
  }
}

function silkrun(stage,k,seats){
  const {group,build,glow}=k
  const road=group(stage)
  const routes=new Map()
  // Seeded geometry is constant across simulation packets and job swaps.
  function course(e){
    const leg=group(road)
    const width=e.half
    const gate=silk.gate, start=silk.start
    const strip=(z,x)=>laneCenter(e,z)+width*x
    const points=[],colors=[],indices=[]
    const count=96
    for(let j=0;j<=count;j++){
      const z=gate+(start-gate)*j/count
      for(let i=0;i<=12;i++){
        const x=strip(z,i/6-1)
        points.push([x,0,z])
        colors.push(i===0||i===12?amber:i===6?0x456885:i%2?0x2d4564:0x335274)
        const n=points.length-1
        if(i&&j)indices.push(n-14,n-1,n-13,n-13,n-1,n)
      }
    }
    sheet(leg,k,points,indices,colors)
    build(leg,({box,ball})=>{
      for(const d of sides){
        for(let j=0;j<count;j++){
          const z=gate+(start-gate)*j/count
          const nz=gate+(start-gate)*(j+1)/count
          const x=strip(z,d), nx=strip(nz,d)
          box(ink,(x+nx)/2,-.14,(z+nz)/2,.19,.25,.13,0,Math.atan2(nx-x,nz-z))
          if(j%3===0)box(ivory,x,.031,z,.088,.05,.18)
        }
        const x=strip(gate,d)
        box(amber,x,.43,gate,.24,.94,.26)
        ball(ivory,x,.98,gate,.18)
        box(scarlet,x,.49,gate,.36,.54,.21)
      }
      box(amber,strip(gate,0),.96,gate,width*2,.14,.14)
      for(let j=0;j<24;j++){
        const x=strip(gate,(j+.5)/12-1)
        box(j%2?ivory:amber,x,.044,gate,width/12,.068,.2)
        box(j%2?teal:ice,x,.81,gate,width/12,.24,.09)
      }
      const limit=gate+silk.reach
      for(let j=0;j<24;j++)box(scarlet,strip(limit,(j+.5)/12-1),.022,limit,width/16,.04,.067)
    })
    e.walls.forEach(({x,z,half,depth},i)=>{
      const wall=group(leg,x,0,z)
      build(wall,({box,ball})=>{
        box(ink,0,.06,0,2*half,.12,2*depth)
        box(i%2?violet:teal,0,.29,0,2*half,.47,2*depth)
        box(amber,0,.55,0,2*half,.06,2*depth)
        for(const d of sides){
          box(ivory,d*half,.26,0,.085,.61,2*depth)
          ball(amber,d*half,.6,0,.094)
        }
        for(let j=0;j<16;j++)box(ivory,half*(j/8-.94),.58,0,.08,.036,.06)
      })
    })
    return leg
  }
  const sash=group(stage)
  const ribbons=list(9,j=>build(sash,({box})=>{
    box(j%2?scarlet:0xe84280,0,0,0,.39,.052,.27)
    for(const d of sides)box(amber,d*.18,.025,0,.05,.04,.26)
  }))
  const clasps=sides.map(d=>build(sash,({ball,ring})=>{
    ball(amber,d*.35,.22,0,.16)
    ring(ivory,d*.35,.29,0,.14,.043)
  },glow))
  const dash=build(sash,({ring})=>ring(ice,0,0,0,.69,.071),glow)
  const guards=list(seats,i=>{
    const root=group(stage)
    const band=build(root,({box,ring})=>{
      const r=silk.tag
      for(const d of sides){
        box(scarlet,d*r,0,silk.reach/2,.065,.055,silk.reach)
        box(k.hue[i],d*r,0,silk.reach/2,.034,.072,silk.reach)
      }
      ring(scarlet,0,0,0,r,.055)
    },glow)
    const grip=build(root,({box,ball})=>{
      box(amber,0,.35,.14,2*silk.tag,.05,.09)
      for(const d of sides)ball(k.hue[i],d*silk.tag,.35,.14,.11)
    })
    const recovery=build(root,({ring})=>ring(amber,0,0,0,.57,.086),glow)
    const aim=arrow(root,k,k.hue[i])
    aim.position.z=.84
    const tip=build(root,({ring})=>ring(scarlet,0,0,0,silk.tag,.054),glow)
    return {root,band,grip,recovery,aim,tip}
  })
  return ({event:e,players},local)=>{
    if(!routes.has(e.side))routes.set(e.side,course(e))
    for(const [side,route] of routes)route.visible=side===e.side
    const courier=players[e.solo], tick=e.end||e.tick
    sash.position.set(courier.x,.17,courier.z)
    sash.rotation.y=courier.angle
    ribbons.forEach((r,j)=>{
      r.position.set(.12*Math.sin(tick*.24-j*.61),.18*Math.sin(j*.42)-.08,-.28-j*.21)
      r.rotation.y=.21*Math.cos(tick*.24-j*.61)
      r.scale.z=courier.burst?1.28:1
    })
    clasps.forEach((c,j)=>c.visible=j<courier.bursts)
    dash.visible=!!courier.burst
    return players.map((p,i)=>{
      const {root,band,grip,recovery,aim,tip}=guards[i]
      const solo=i===e.solo
      root.visible=!solo
      if(!solo){
        root.position.set(p.x,.06,p.z)
        root.rotation.y=p.angle
        band.visible=!!(p.windup||p.lunge)
        tip.visible=band.visible
        if(band.visible){
          const end=snareEnd(e,p)
          const dx=end.x-p.x,dz=end.z-p.z
          const reach=Math.hypot(dx,dz)
          root.rotation.y=Math.atan2(dx,dz)
          band.scale.z=reach/silk.reach
          tip.position.z=reach
        }
        grip.visible=!!(p.windup||p.lunge)
        grip.scale.x=p.windup?1-.67*p.windup/silk.windup:1
        recovery.visible=!!p.stun
        aim.visible=local(i)&&!p.stun&&!p.windup&&!p.lunge
      }
      const won=solo?e.outcome==='gate':e.outcome!=='gate'
      const text=e.outcome?won&&p.awake?'✓':'×':solo?p.bursts:p.stun?'…':p.windup?'!':'◆'
      return [text,k.hue[i]]
    })
  }
}
