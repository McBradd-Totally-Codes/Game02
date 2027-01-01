// Each keyboard pilot gets a personal survey, flask and sewing machine.
// Guest screens use the same view with only their own event data.
const ink=0x122144, cream=0xfff7da, gold=0xffd036, mint=0x59ffb1
const red=0xff5461, ice=0x53efff, sides=[-1,1], tau=Math.PI*2
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=x=>Math.min(1,Math.max(0,x))
const pair=[ice,0xff795f]

export function props(root,id,seats,k){
  if(id==='luggage')return luggage(root,k)
  if(id==='hem')return tailor(root,k)
  const fields=[]
  return (s,t,seat,f)=>{
    const duo=s.local, tall=duo&&f.ceiling-f.floor>f.width*.89
    const scale=duo?Math.min(f.width/(tall?12.4:25),(f.ceiling-f.floor)/((tall?2:1)*(12*f.pitch+1.6))):1
    const pilots=duo?[0,1]:[seat]
    for(const view of fields)view.base.visible=false
    s.players.forEach((p,i)=>{
      const own=pilots.includes(i)
      f.pilots[i]={x:p.x,y:.14,z:p.z,scale:own?.78:.43,hidden:!own&&(duo||p.found)}
    })
    pilots.forEach((i,j)=>{
      if(!fields[j]){
        const base=k.group(root)
        fields[j]={base,animate:(id==='choir'?choir:dew)(base,k)}
      }
      const {base,animate}=fields[j],p=s.players[i]
      const x=duo&&!tall?sides[j]*6.23*scale:0
      const y=duo?(f.ceiling+f.floor)/2-.52*scale-(tall?sides[j]*(f.ceiling-f.floor)/4:0):0
      base.visible=true
      base.position.set(x,y*f.lift,-y*f.pitch)
      base.scale.setScalar(scale)
      f.pilots[i]={x:x+p.x*scale,y:base.position.y+.17*scale,z:base.position.z+p.z*scale,scale:.83*scale}
      animate(s.event,p,f,scale,duo?pair[j]:cream)
    })
  }
}

function readout(parent,{T}){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=96
  const c=canvas.getContext('2d'), map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  sprite.renderOrder=22
  parent.add(sprite)
  let last
  return (text,x,y,z,h,color,ratio)=>{
    sprite.visible=!!text
    if(!text)return
    sprite.position.set(x,y,z)
    sprite.scale.set(h*ratio,h,1)
    const key=[text,color,ratio].join()
    if(key===last)return
    last=key
    const w=96*ratio
    c.clearRect(0,0,512,96)
    c.beginPath()
    c.roundRect(4,4,w-8,88,36)
    c.fillStyle='#101c3a'
    c.fill()
    c.strokeStyle='#'+color.toString(16).padStart(6,'0')
    c.lineWidth=7
    c.stroke()
    c.font='1000 61px system-ui'
    c.fillStyle='white'
    c.textAlign='center'
    c.fillText(text,w/2,70,w-25)
    map.repeat.x=w/512
    map.needsUpdate=true
  }
}

// One soft contact texture shared by every prop in a work area.
function shadows(root,{T},flat=true){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const c=canvas.getContext('2d'),gradient=c.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'rgba(9,15,39,.78)')
  gradient.addColorStop(.56,'rgba(9,15,39,.49)')
  gradient.addColorStop(1,'rgba(9,15,39,0)')
  c.fillStyle=gradient
  c.fillRect(0,0,64,64)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  const geometry=new T.CircleGeometry(1,20)
  return (rx,ry)=>{
    const spot=new T.Mesh(geometry,material)
    root.add(spot)
    spot.scale.set(rx,ry,1)
    if(flat)spot.rotation.x=-Math.PI/2
    return spot
  }
}

function basin(root,water,{build,glow}){
  build(root,({disk,ring,box})=>{
    disk(ink,0,-.44,0,6,.69)
    disk(water?0x00bedf:0xdc7040,0,-.26,0,6.02,.33)
    ring(water?ice:gold,0,-.089,0,5.92,.136)
    disk(ink,0,-.06,0,5.88,.103)
    for(let j=0;j<48;j++){
      const a=tau*j/48
      box(j%4?cream:gold,5.7*Math.sin(a),.02,5.7*Math.cos(a),j%4?.064:.18,.048,j%4?.17:.37,0,a)
    }
  })
  build(root,({disk,ring,box})=>{
    disk(water?0x157fbe:0x187568,0,-.012,0,5.55,.023)
    for(let j=1;j<=4;j++)ring(water?0x329ac8:0x308c78,0,0,0,1.32*j,.033)
    for(let i=0;i<16;i++){
      const a=tau*i/16
      if(water){
        const r=3.4+1.37*Math.cos(a*5)
        for(let j=0;j<3;j++)box(0x44abc9,r*Math.sin(a)+.157*j,.011,r*Math.cos(a)+.133*(j%2),.254,.017,.062,0,j%2?-.656:.656)
      }else{
        for(const side of sides){
          const b=a+.04*side
          box(0x43a38b,4.98*Math.sin(b),.011,4.98*Math.cos(b),.094,.019,.59,0,a+side*.79)
        }
        box(0x2e907e,3.3*Math.sin(a),.011,3.3*Math.cos(a),.082,.019,i%2?.33:.826,0,a)
      }
    }
  },glow)
}

// Clip the translucent bearings to the compass. Their edges have different
// dash patterns, repeated around the exact buds included in that bearing.
function bearing(root,index,{T,build,glow}){
  const tint=[ice,gold,0xff9dff][index], steps=32
  const g=new T.CircleGeometry(1,steps)
  const points=g.attributes.position
  g.setIndex(list(steps,j=>[0,j+2,j+1]).flat())
  const fan=new T.Mesh(g,new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.29,depthWrite:false}))
  fan.frustumCulled=false
  root.add(fan)
  const edge=build(root,({box})=>{
    const n=[1,16,28][index]
    for(let j=0;j<n;j++)box(tint,(j+.5)/n,0,0,(index?.6:1)/n,.025,.071)
  },glow)
  const edges=[edge,edge.clone()]
  root.add(edges[1])
  const mark=build(root,({box,ring})=>{
    const r=.42+index*.106
    if(!index)return ring(tint,0,.12,0,r,.051)
    const n=index===1?9:16
    for(let j=0;j<n;j++){
      const a=tau*j/n
      box(tint,r*Math.sin(a),.116,r*Math.cos(a),.63*tau*r/n,.09,.086,0,a)
    }
  },glow)
  const marks=list(7,()=>{const m=mark.clone();root.add(m);return m})
  mark.visible=false
  let previous
  return (sample,e)=>{
    fan.visible=!!sample
    for(const line of edges)line.visible=!!sample
    marks.forEach((m,i)=>{
      m.visible=!!sample?.buds.includes(i)
      if(m.visible)m.position.set(e.buds[i].x,0,e.buds[i].z)
    })
    if(!sample)return
    const {angle,half,fork}=sample,{x,z}=e.forks[fork],y=.035+index*.012
    const key=[angle,half,x,z].join()
    if(key===previous)return
    previous=key
    points.setXYZ(0,x,y,z)
    for(let j=0;j<=steps;j++){
      const a=angle+half*(2*j/steps-1),dx=Math.cos(a),dz=Math.sin(a)
      const d=dx*x+dz*z, length=Math.sqrt(d*d+5.51**2-x*x-z*z)-d
      points.setXYZ(j+1,x+dx*length,y,z+dz*length)
      if(j===0||j===steps){
        const line=edges[j?1:0]
        line.position.set(x,y+.033,z)
        line.scale.x=length
        line.rotation.y=-a
      }
    }
    points.needsUpdate=true
  }
}

function choir(root,k){
  const {T,group,build,glow}=k
  basin(root,false,k)
  const shadow=shadows(root,k)
  const fans=list(3,i=>bearing(root,i,k))
  const forks=list(3,i=>{
    const base=group(root)
    const shade=shadow(.997,1.163)
    build(base,({ring,disk})=>{
      disk(ink,0,.039,0,.69,.07)
      disk(0xaa6034,0,.087,0,.54,.094)
      ring(gold,0,.115,0,.55,.061)
      disk(ink,0,.15,0,.365,.093)
    })
    const light=build(base,({ring})=>ring(0xffffff,0,.104,0,.97,.07),glow.clone())
    const fork=build(base,({box,ball})=>{
      box(gold,0,.36,0,.222,.69,.214)
      box(gold,0,.65,0,.81,.197,.224)
      for(const side of sides){
        box(0xffae21,side*.307,1,0,.212,.892,.224)
        ball(cream,side*.307,1.44,0,.151,.203,.141)
      }
    })
    return (e,p)=>{
      const {x,z}=e.forks[i],heard=p.fans.some(f=>f.fork===i)
      base.position.set(x,0,z)
      shade.position.set(x+.113,.021,z-.151)
      light.material.color.setHex(heard?mint:p.fork===i?cream:gold)
      light.scale.y=p.fork===i?2.1:1
      fork.rotation.x=-.37
      fork.rotation.z=heard?.107*Math.sin(27*e.time):.052*Math.sin(e.time*4+i)
    }
  })
  const bud=build(root,({disk,ball,add})=>{
    disk(ink,0,.069,0,.386,.055)
    for(let j=0;j<5;j++){
      const a=tau*j/5
      ball(0x88cc82,.234*Math.cos(a),.152,.234*Math.sin(a),.148,.087,.147)
    }
    add(new T.DodecahedronGeometry(1),0xf8bded,0,.33,0,.312,.33,.312)
    ball(cream,-.092,.522,.108,.097,.102,.084)
  })
  const buds=list(7,()=>{const m=bud.clone();root.add(m);return m})
  const shades=list(7,()=>shadow(.604,.59))
  bud.visible=false
  const singer=build(root,({ball,box})=>{
    ball(gold,0,0,0,.481)
    ball(ink,0,-.07,.431,.11,.158,.074)
    for(const side of sides){
      ball(ink,.194*side,.103,.414,.045,.079,.052)
      ball(red,.272*side,-.048,.378,.081,.055,.045)
      box(cream,.48*side,.123,0,.21,.61,.153,0,0,-side*.83)
    }
  })
  const probe=build(root,({ring})=>ring(0xffffff,0,.143,0,.798,.064),glow.clone())
  return (e,p)=>{
    fans.forEach((show,i)=>show(p.fans[i],e))
    forks.forEach(show=>show(e,p))
    const chosen=p.stun?p.wrong:p.near
    probe.visible=chosen>=0&&p.samples>=2&&!p.found
    if(probe.visible){
      probe.position.set(e.buds[chosen].x,0,e.buds[chosen].z)
      probe.material.color.setHex(p.stun?red:cream)
    }
    const open=e.singer>=0?e.singer:p.found?p.fans[0].buds.find(i=>p.fans.every(f=>f.buds.includes(i))):-1
    singer.visible=false
    buds.forEach((m,i)=>{
      const {x,z}=e.buds[i]
      m.position.set(x,0,z)
      shades[i].position.set(x+.061,.025,z-.052)
      m.rotation.z=p.wrong===i?.24*Math.sin(43*e.time):0
      m.visible=open!==i
      if(!m.visible){
        singer.visible=true
        singer.rotation.x=-.75
        singer.position.set(x,.63+.09*Math.sin(14*e.time),z)
      }
    })
  }
}

// Put pairs of inner/outer vertices in angle order. The seam, the seal and
// the case timer can all change length without rebuilding their meshes.
function ribbon(T,n){
  const g=new T.CircleGeometry(1,2*n)
  g.setIndex(list(n,j=>[0,1,2,2,1,3].map(q=>2*j+q)).flat())
  return g
}

function clock(root,r,width,{T},flat=false){
  const g=ribbon(T,120)
  for(let i=0;i<=120;i++)for(let j=0;j<2;j++){
    const radius=r+width*(j-.5),a=tau*i/120
    g.attributes.position.setXYZ(i*2+j,-radius*Math.sin(a),radius*Math.cos(a),0)
  }
  const mesh=new T.Mesh(g,
    new T.MeshBasicMaterial({color:mint,side:T.DoubleSide}))
  if(flat)mesh.rotation.x=-Math.PI/2
  root.add(mesh)
  return (amount,color)=>{
    mesh.material.color.setHex(color)
    mesh.geometry.setDrawRange(0,6*Math.ceil(120*clamp(amount)))
  }
}

function dew(root,k){
  const {group,build,glow,T}=k
  basin(root,true,k)
  const shadow=shadows(root,k)
  shadow(1.067,1.083).position.y=.027
  build(root,({disk,ring,ball})=>{
    for(let i=0;i<9;i++){
      const a=tau*i/9
      ball(0x31c871,.62*Math.cos(a),.071,.62*Math.sin(a),.344,.085,.34)
    }
    disk(ink,0,.11,0,.827,.115)
    disk(0x14a793,0,.18,0,.602,.067)
    ring(cream,0,.217,0,.469,.056)
    disk(0x1c578a,0,.217,0,.358,.084)
  })
  const seal=clock(group(root,0,.19,0),.75,.145,k,true)
  const cloud=build(root,({ball})=>{
    ball(0xe1f7ff,0,0,0,.685,.194,.44)
    ball(cream,-.054,.14,-.11,.406,.37,.352)
    for(const side of sides)ball(0xf0fcff,.433*side,.086,0,.298,.268,.328)
  })
  cloud.visible=false
  const beads=list(3,i=>{
    const pad=group(root)
    const shade=shadow(1.067,.984)
    build(pad,({disk,ring})=>{
      disk(0x175fa4,0,.013,0,.707,.026)
      ring(ink,0,.044,0,.65,.092)
    })
    const rim=build(pad,({ring})=>ring(0xffffff,0,.092,0,.65,.056),glow.clone())
    const puff=cloud.clone()
    pad.add(puff)
    const amount=readout(pad,k)
    const drops=build(pad,({ball,add})=>{
      const tip=new T.ConeGeometry(.106,.229,10)
      for(let j=0;j<2**i;j++){
        const x=(j-(2**i-1)/2)*.249
        ball(ice,x,0,.367,.113,.129,.113)
        add(tip,ice,x,.142,.367,1,1,1)
      }
    })
    return (e,p,f,scale)=>{
      const {x,z,value}=e.clouds[i],used=p.used.includes(i),near=p.near===i
      pad.position.set(x,0,z)
      shade.position.set(x+.046,.032,z-.053)
      puff.visible=drops.visible=!used
      puff.position.y=.428+.057*Math.cos(e.time*4+i)
      drops.position.y=puff.position.y-.156
      rim.material.color.setHex(used?0x5299cd:near?mint:gold)
      rim.scale.y=near?2.4:1
      const h=Math.min(1.02,Math.max(.676,16/f.unit/scale))
      const y=puff.position.y+.299
      amount(used||near?'':String(value),0,y,-.188,h,gold,1)
      if(!used&&!near){
        const base=root.position
        f.labels.push({center:base.x+scale*x,level:(base.y+y*scale)*f.lift-(base.z+(z-.188)*scale)*f.pitch,w:h*scale,h:h*scale})
      }
    }
  })
  const tether=build(root,({box})=>{
    for(let j=0;j<10;j++)box(cream,0,0,(j+.5)/10,.085,.061,.062)
  },glow)
  const burst=build(root,({ball})=>{
    for(let j=0;j<10;j++){
      const a=tau*j/10
      ball(j%2?cream:ice,.84*Math.sin(a),0,.84*Math.cos(a),.113,.16,.107)
    }
  })
  const time=readout(root,k),back=readout(root,k)
  return (e,p,f,scale,color)=>{
    beads.forEach(show=>show(e,p,f,scale))
    const urgent=p.diving&&Math.min(14-e.time,p.seal)<p.back+.45
    seal(p.diving?p.seal/5:1,urgent?red:gold)
    tether.visible=p.diving
    tether.rotation.y=Math.atan2(p.x,p.z)
    tether.position.y=.119
    tether.scale.z=Math.hypot(p.x,p.z)
    burst.visible=!!p.stun
    if(p.stun){
      const age=clamp(1-2*p.stun)
      burst.scale.setScalar(.49+1.5*age)
      burst.position.set(p.x,.43+Math.sin(age*Math.PI),p.z)
    }
    const h=Math.min(1,Math.max(.675,18/f.unit/scale))
    const x=6-2.16*h,z=-5.68-.27/f.pitch
    const base=root.position
    for(const side of sides)f.labels.push({
      center:base.x+side*x*scale,level:base.y*f.lift-(base.z+z*scale)*f.pitch,w:h*4.24*scale,h:h*scale
    })
    time('Seal '+(p.diving?p.seal:5).toFixed(1),-x,0,z,h,urgent?red:color,4.24)
    back('Back '+(p.diving?p.back:0).toFixed(1),x,0,z,h,urgent?red:color,4.24)
  }
}

function cloth(parent,k,width,z,paint){
  const {T}=k,g=ribbon(T,60)
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(122*3),3))
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.frustumCulled=false
  parent.add(mesh)
  const color=new T.Color()
  return (radii,e,closed)=>{
    const n=radii.length
    g.setDrawRange(0,6*(closed?n:Math.max(n-1,0)))
    for(let i=0;i<n+(closed?1:0);i++){
      const a=(i+1)*tau/60,j=i%n
      color.setHex(paint(j,Math.abs(radii[j]-e.profile[j])<=e.tolerance))
      for(let side=0;side<2;side++){
        const r=radii[j]+width*(side-.5)
        g.attributes.position.setXYZ(i*2+side,r*Math.cos(a),r*Math.sin(a),z)
        g.attributes.color.setXYZ(i*2+side,color.r,color.g,color.b)
      }
    }
    g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true
  }
}

function sewingMachine(panel,k){
  const {build,group,glow}=k, plate=group(panel), wheel=group(panel)
  const shade=shadows(panel,k,false)
  const headShadow=shade(.54,.952)
  shade(1.68,1.619).position.set(.074,-.059,.157)
  plate.rotation.x=Math.PI/2
  build(plate,({ring,disk,box})=>{
    disk(ink,0,-.293,0,3.94,.55)
    disk(0x5b396f,0,-.069,0,3.83,.098)
    ring(0xf295a0,0,-.066,0,3.89,.11)
    disk(ink,0,.022,0,1.467,.141)
    disk(0x234b73,0,.108,0,1.263,.113)
    ring(cream,0,.137,0,1.34,.129)
    for(let i=0;i<60;i++){
      const a=tau*i/60
      box(i%5?0xb67a99:cream,3.725*Math.sin(a),.013,3.725*Math.cos(a),.061,.049,i%5?.108:.24,0,a)
    }
  })
  const edge=cloth(wheel,k,.82,.032,()=>ink)
  const band=cloth(wheel,k,.72,.043,j=>j%2?0xffcc61:0xffdd83)
  const line=cloth(wheel,k,.046,.056,()=>0xb76d33)
  const seam=cloth(wheel,k,.18,.098,(_,good)=>good?0x08814b:0xc82750)
  const thread=cloth(wheel,k,.084,.11,(_,good)=>good?mint:0xff8499)
  const head=group(panel)
  build(head,({ball,box})=>{
    box(ink,0,0,.24,.237,1.011,.166)
    box(cream,0,.083,.34,.126,.99,.166)
    ball(ink,0,0,.406,.243,.24,.157)
    box(ink,0,.7,.2,.552,.636,.438)
    for(const side of sides){
      box(cream,0,.7+side*.178,.452,.615,.112,.116)
      box(cream,side*.501,.71,.55,.206,.109,.093,0,0,-side*.75)
      box(cream,side*.501,.589,.55,.206,.109,.093,0,0,side*.75)
    }
  })
  const spindle=build(head,({ball,box})=>{
    box(0xffffff,0,.699,.45,.491,.302,.123)
    ball(0xffffff,0,0,.489,.163,.162,.142)
  },glow.clone())
  const guide=build(panel,({box})=>{
    for(const side of sides)box(cream,side*.36,0,.142,.084,.648,.102)
  },glow)
  build(panel,({box})=>{
    box(ink,0,-4.28,0,5.59,.589,.36)
    for(let j=0;j<12;j++)box(0x48577f,(j-5.5)*.427,-4.28,.179,.327,.325,.12)
    box(gold,1.282,-4.28,.25,.077,.701,.141)
  })
  const strips=list(12,j=>build(panel,({box})=>box(j<9?mint:gold,(j-5.5)*.427,-4.28,.273,.338,.357,.136),glow))
  const tag=readout(panel,k)
  let pattern='',count=-1
  return (e,p,duo,i)=>{
    const key=e.profile.join()
    if(key!==pattern){
      pattern=key
      count=-1
      for(const draw of [edge,band,line])draw(e.profile,e,true)
    }
    if(count!==p.seam.length){
      count=p.seam.length
      seam(p.seam,e,false)
      thread(p.seam,e,false)
    }
    wheel.rotation.z=-tau*e.progress
    head.position.set(p.needle,0,.12+.075*Math.cos(tau*e.time*5))
    headShadow.position.set(p.needle+.091,.238,.124)
    guide.position.x=e.target
    spindle.material.color.setHex(Math.abs(p.needle-e.target)<=e.tolerance?mint:red)
    strips.forEach((m,j)=>m.visible=p.good>=5*(j+1))
    tag((duo?'P'+(i+1)+' ':'')+p.percent,0,-.9,2,.722,p.fitted?mint:duo?pair[i]:cream,duo?3.86:2.5)
  }
}

function tailor(root,k){
  const machines=[]
  return (s,t,seat,f)=>{
    const duo=s.local, h=f.ceiling-f.floor,tall=duo&&h>f.width*1.09
    const scale=Math.min(f.width/(duo&&!tall?17.32:8.66),h/(tall?17.8:8.9))
    s.players.forEach((_,i)=>f.pilots[i]={hidden:true})
    for(const {panel} of machines)panel.visible=false
    const pilots=duo?[0,1]:[seat]
    pilots.forEach((i,j)=>{
      if(!machines[j]){
        const panel=k.group(root)
        machines[j]={panel,draw:sewingMachine(panel,k)}
      }
      const {panel,draw}=machines[j]
      const x=duo&&!tall?sides[j]*4.32*scale:0
      const y=(f.floor+f.ceiling)/2+(.29-(tall?sides[j]*4.45:0))*scale
      panel.visible=true
      panel.position.set(x,y*f.lift,-y*f.pitch)
      panel.rotation.x=-Math.asin(f.pitch)
      panel.scale.setScalar(scale)
      draw(s.event,s.players[i],duo,i)
      const level=y-.621*scale,depth=scale*1.23
      f.pilots[i]={x,y:level*f.lift+depth*f.pitch,z:-level*f.pitch+depth*f.lift,scale:scale*.97,noMarker:true}
    })
  }
}

// Both the traveler's request and the toy in the case use the same die.
function keepsake(i,T){
  const s=new T.Shape()
  if(i===0){
    for(let j=0;j<10;j++){
      const a=tau*j/10,r=j%2?.348:.762
      s[j?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
    }
  }else if(i===1){
    s.moveTo(0,-.613)
    s.bezierCurveTo(-1.325,.295,-.422,.951,0,.394)
    s.bezierCurveTo(.422,.951,1.325,.295,0,-.613)
  }else if(i===2){
    s.moveTo(.189,.671)
    s.bezierCurveTo(-.945,.834,-.876,-.801,.16,-.624)
    s.quadraticCurveTo(.53,-.554,.68,-.162)
    s.bezierCurveTo(.033,-.385,-.31,.26,.189,.671)
  }else{
    s.moveTo(-.481,-.482)
    for(const [x,y] of [[-.678,.411],[-.268,.087],[0,.636],[.268,.087],[.678,.411],[.481,-.482]])s.lineTo(x,y)
  }
  s.closePath()
  return new T.ExtrudeGeometry(s,{depth:.155,bevelSegments:3,bevelThickness:.06,bevelSize:.046})
}

function suitcase(root,i,k){
  const {group,build,glow}=k
  const base=group(root)
  build(base,({box})=>{
    box(ink,0,-.067,0,2.691,1.985,.362)
    box(0x995235,0,0,.207,2.61,1.887,.423)
    box(0xf69b41,0,0,.362,2.478,1.772,.246)
    box(ink,0,0,.441,2.107,1.491,.169)
    for(const side of sides)box(ink,side*.278,-.937,.19,.139,.393,.145)
    box(gold,0,-1.103,.19,.712,.145,.149)
  })
  const lid=group(base,0,.887,.544)
  build(lid,({box,ball})=>{
    box(0xad4d23,0,-.887,0,2.595,1.876,.235)
    box(0xff8e28,0,-.887,.121,2.514,1.808,.202)
    for(const side of sides){
      box(0x732f32,.851*side,-.887,.227,.226,1.805,.095)
      box(gold,.851*side,-1.23,.302,.365,.324,.087)
      for(const y of [-1.65,-.14])ball(cream,.852*side,y,.274,.061)
    }
  })
  const arrow=group(lid,0,-.887,.301)
  arrow.rotation.z=-i*tau/4
  build(arrow,({box})=>{
    box(ink,0,-.018,.037,.222,.8,.153)
    for(const side of sides)box(ink,.178*side,.246,.037,.634,.216,.153,0,0,-side*.746)
  })
  const lights=sides.map((side,j)=>build(base,({box})=>{
    box(j?pair[1]:pair[0],side*1.334,0,.731,.168,2.011,.152)
    for(const y of sides)box(j?pair[1]:pair[0],side*.663,y*.981,.731,1.426,.191,.137)
  },glow.clone()))
  return {base,show:(e,pilots,duo)=>{
    const raised=e.phase==='intro'?1:e.phase==='reveal'?clamp(e.age/.13):clamp(1-e.age/.13)
    lid.rotation.x=raised*1.824
    lights.forEach((m,j)=>{
      m.visible=e.phase==='play'&&pilots[duo?j:0].aim===i
      m.material.color.setHex(duo?pair[j]:mint)
    })
  }}
}

function luggage(root,k){
  const {group,build,T}=k
  const panel=group(root), disk=group(panel)
  const shade=shadows(panel,k,false)
  const caseShadows=list(4,()=>shade(1.873,1.454))
  const visitorShadow=shade(1.421,1.683)
  visitorShadow.position.set(.098,-.134,.471)
  disk.rotation.x=Math.PI/2
  build(disk,({disk,ring,box})=>{
    disk(ink,0,-.454,0,4.44,.575)
    disk(0x49589c,0,-.275,0,4.36,.367)
    ring(0x8194d2,0,-.157,0,4.295,.105)
    ring(ink,0,-.115,0,3.04,.689)
    for(let i=0;i<32;i++){
      const a=tau*i/32
      box(i%2?0x7082bc:0x5e6cb0,3.09*Math.sin(a),.391,3.09*Math.cos(a),.513,.354,1.386,0,a)
    }
    disk(ink,0,.076,0,1.863,.553)
    disk(0x1f3966,0,.342,0,1.587,.139)
  })
  const timer=clock(group(panel,0,0,.486),1.691,.169,k)
  const cases=list(4,i=>suitcase(panel,i,k))
  const toys=list(4,i=>{
    const shape=keepsake(i,T)
    const toy=build(panel,({add})=>add(shape,[gold,red,ice,0xcea1ff][i],0,0,0,1,1,1))
    const request=build(panel,({add})=>add(shape,ink,0,0,0,1,1,1))
    return {toy,request}
  })
  const traveler=group(panel)
  build(traveler,({ball,box})=>{
    ball(ice,0,.603,.783,.765,.656,.613)
    ball(ink,0,.612,1.072,.658,.512,.442)
    for(const side of sides){
      ball(cream,.23*side,.713,1.493,.079,.132,.053)
      ball(red,.426*side,.515,1.394,.117,.065,.058)
      ball(gold,.653*side,.874,.995,.166,.235,.152)
      ball(ice,.968*side,-.321,1.762,.224,.246,.161)
    }
    box(cream,0,-.395,1.554,2.116,1.612,.182)
  })
  const tickets=[readout(panel,k),readout(panel,k)]
  return (s,t,seat,f)=>{
    const e=s.event, h=f.ceiling-f.floor
    const scale=Math.min(f.width/10.66,h/9.067)
    const y=(f.ceiling+f.floor)/2+.123*scale
    panel.position.set(0,y*f.lift,-y*f.pitch)
    panel.scale.setScalar(scale)
    panel.rotation.x=.137-Math.asin(f.pitch)
    f.pointer={x:0,z:y/f.pitch}
    const pilots=s.local?s.players.slice(0,2):[s.players[seat]]
    s.players.forEach((_,i)=>f.pilots[i]={hidden:true})
    const play=e.phase==='play'
    visitorShadow.visible=traveler.visible=play
    traveler.position.y=.048*Math.sin(e.time*6)-.433*(1-clamp(e.age/.156))**2
    timer(play?1-e.age/2.6:e.phase==='intro'?1-e.age/3:1,play&&e.age>=2.2?red:gold)
    cases.forEach(({base,show},i)=>{
      const a=tau*i/4
      base.position.set(3.45*Math.sin(a),3.065*Math.cos(a),.736)
      caseShadows[i].position.set(base.position.x+.117,base.position.y-.134,.585)
      show(e,pilots,s.local)
    })
    toys.forEach(({toy,request},i)=>{
      const index=e.cases.indexOf(i)
      toy.visible=index>=0
      if(toy.visible){
        toy.position.copy(cases[index].base.position)
        toy.position.z+=.781+.062*Math.sin(e.time*5+i)
        toy.rotation.y=.223*Math.sin(e.time*4+i)
      }
      request.visible=play&&e.owner===i
      request.position.set(0,-.41+traveler.position.y,1.735)
    })
    tickets.forEach((show,i)=>{
      const p=pilots[i]
      const text=!p?'':play?p.locked?'Sealed':'':e.phase==='reveal'?p.correct+'/4':s.local?'P'+(i+1):'Look'
      show(text,s.local?sides[i]*2.87:0,play?-1.616:s.local?-2.156:0,2.13,.76,s.local?pair[i]:cream,2.76)
    })
  }
}
