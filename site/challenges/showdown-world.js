const sides=[-1,1], gold=0xffd338, mint=0x47ffae, red=0xff4761, ink=0x112043
const local=(s,i,seat)=>s.local?i<2:i===seat
const clamp=x=>Math.max(0,Math.min(1,x))
const row=(i,n,step)=>(i-(n-1)/2)*step
export function props(root,id,seats,kit){
  return {latch,suds,gobble,snore}[id](root,seats,kit)
}

// The orthographic camera pitches to fit the HUD. These shelves keep the
// play controls on a consistent baseline while leaving room for real depth.
function at(o,f,x,y,z=0){
  o.position.set(x,y*f.lift+z*f.pitch,z*f.lift-y*f.pitch)
  o.rotation.x=-Math.asin(f.pitch)
}
function pilot(f,i,x,y,z,scale){
  f.pilots[i]={x,y:y*f.lift+z*f.pitch,z:z*f.lift-y*f.pitch,scale,noMarker:true}
}

// Only refresh the badge texture on a change of value, never for motion.
function badge(root,T){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=80
  const c=canvas.getContext('2d'), map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  root.add(sprite)
  let last=''
  return (f,text,x,y,h,color,mine=false,w=h*(text.length*.56+.54))=>{
    sprite.visible=!!text
    if(!text)return
    const key=[text,color,mine,(w/h).toFixed(2)].join()
    if(key!==last){
      last=key
      const width=80*w/h
      map.repeat.x=width/canvas.width
      const tint='#'+color.toString(16).padStart(6,'0')
      c.clearRect(0,0,canvas.width,80)
      c.lineWidth=6
      c.fillStyle=mine?tint:'#101935'
      c.strokeStyle=mine?'#fff':tint
      c.beginPath()
      c.roundRect(4,4,width-8,72,32)
      c.fill()
      c.stroke()
      c.fillStyle=mine?'#101935':'#fff'
      c.font='1000 56px system-ui'
      c.textAlign='center'
      c.fillText(text,width/2,60,width-20)
      map.needsUpdate=true
    }
    const limit=(f.width-w)/2
    x=Math.max(-limit,Math.min(limit,x))
    y=Math.max(f.floor+h/2,Math.min(f.ceiling-h/2,y))
    sprite.scale.set(w,h,1)
    sprite.position.set(x,y*f.lift,-y*f.pitch)
    sprite.renderOrder=mine?30:22
  }
}
const name=(s,i,mine)=>mine?(s.local?'P'+(i+1):'YOU'):String(i+1)

// A broad central reel matches the mouse's world coordinates exactly. The
// smaller reels around it track the same grips for the other racers.
function latch(root,seats,{T,group,build,hue,white,dark,glow,tau}){
  const cap=new T.CylinderGeometry(1,1,1,40)
  const hoop=new T.TorusGeometry(.34,.079,6,28)
  const drums=hue.slice(0,seats).map(color=>{
    const mount=group(root)
    const axle=group(mount,0,0,-2.68)
    axle.rotation.x=.13
    const reel=build(axle,({add,box})=>{
      add(cap,0x305493,0,0,0,2.68,5.74,2.68)
      for(let j=0;j<20;j++){
        const a=tau*j/20
        box(j%2?0x3f66a7:0x355896,2.65*Math.sin(a),0,2.65*Math.cos(a),.42,5.73,.13,0,a)
      }
      for(const side of sides){
        add(cap,dark,0,side*2.98,0,2.92,.41,2.92)
        add(cap,color,0,side*3,0,2.96,.207,2.96)
        for(let j=0;j<18;j++){
          const a=tau*j/18
          box(white,2.95*Math.sin(a),side*3,2.95*Math.cos(a),.36,.209,.055,0,a)
        }
      }
    })
    build(axle,({add})=>{
      for(let j=0;j<10;j++)add(cap,0x17376a,0,row(j,10,.51),0,2.718,.057,2.718)
    })
    const flag=build(mount,({box,ball})=>{
      box(white,0,.38,0,.084,1.13,.084)
      ball(gold,0,.99,0,.104)
      for(let j=0;j<4;j++)for(let k=0;k<2;k++)
        box((j+k)%2?white:ink,.13+j*.23,.78-.23*k,0,.24,.24,.11)
    })
    flag.position.set(-.5,2.46,1.05)
    const pin=build(mount,({ball})=>{
      ball(ink,0,0,0,.276,.276,.178)
      ball(color,0,0,.105,.205)
    })
    const line=build(mount,({box})=>box(gold,0,.5,0,.078,1,.081),glow)
    const aim=group(mount)
    build(aim,({ball,box})=>{
      box(ink,0,0,0,1.55,.384,.19)
      ball(ink,0,0,.091,.419,.419,.182)
      ball(gold,0,0,.245,.243)
      ball(white,-.066,.082,.437,.081)
    })
    const arc=build(aim,({box,add})=>{
      add(hoop,white,0,0,.26,1,1,1)
      for(const side of sides){
        box(white,.56*side,0,.11,.44,.13,.12)
        box(white,.737*side,0,.11,.072,.351,.11)
      }
    },glow.clone())
    const dot=build(mount,({box})=>box(white,0,0,0,.11,.54,.143),glow.clone())
    const rail=build(mount,({box})=>{
      box(ink,0,0,0,4.97,.108,.086)
      for(let j=0;j<=10;j++)box(white,row(j,11,.48),0,.06,.038,.154,.06)
    })
    const crown=build(mount,({ball,box})=>{
      box(gold,0,0,0,1.45,.32,.25)
      for(let j=-1;j<=1;j++){
        box(gold,j*.53,.3,0,.266,.67,.23,0,0,-j*.37)
        ball(white,j*.65,.603,0,.132)
      }
    })
    return {mount,reel,flag,pin,line,aim,arc,rail,dot,crown,tag:badge(root,T)}
  })
  return (s,t,seat,f)=>{
    const rivals=seats-(s.local?2:1)
    let other=0
    s.players.forEach((p,i)=>{
      const {mount,reel,flag,pin,line,aim,arc,rail,dot,crown,tag}=drums[i]
      const mine=local(s,i,seat), j=mine?i:other++
      const side=j%2?1:-1
      const n=Math.floor((rivals+(j%2?0:1))/2)
      const r=mine?(s.local?.89:1):s.local?.29:Math.min(.437,1.38/n)
      const x=mine?(s.local?(i?2.9:-2.9):0):s.local?row(j,rivals,4.18):4.47*side
      const y=mine?(s.local?-.38:.53):s.local?3.59:.57-row(Math.floor(j/2),n,7.9/n)
      at(mount,f,x,y)
      mount.scale.setScalar(r)
      reel.rotation.y=s.event.time*.55
      flag.rotation.y=.33*Math.sin(t*6)
      const done=p.grips===10
      const py=-2.56+p.grips*.358-(p.stun?.22*Math.sin(p.stun/.3*Math.PI):0)
      const anchor=py+1.11
      pin.position.set(p.anchor,anchor,.23)
      line.position.set(p.x,py+.44,.28)
      line.scale.y=Math.hypot(p.anchor-p.x,.67)
      line.rotation.z=Math.atan2(p.x-p.anchor,.67)
      aim.visible=dot.visible=rail.visible=!done
      const tint=p.stun?red:p.near?mint:gold
      aim.position.set(p.target,py+1.96,.416)
      arc.material.color.setHex(tint)
      arc.scale.x=s.event.reach/.7
      rail.position.set(0,py+1.96,.3)
      dot.position.set(p.x,py+1.96,.967)
      dot.material.color.setHex(p.near?mint:white)
      crown.visible=!!p.won
      crown.position.set(p.x,py+1.83,.54)
      flag.visible=!p.won
      pilot(f,i,x+p.x*r,y+py*r,1.1*r,.792*r)
      const text=p.won?'WIN':name(s,i,mine)
      const h=Math.max(mine?.75:.54,(mine?16:13)/f.unit)
      tag(f,text,mine?x:x+(s.local?1.41*side:.96*side),mine?y-r*3.21:y-r*1.71,h,p.won?gold:hue[i],mine)
    })
  }
}
// A single dynamic tube per skater. Its centerline and age come from the
// host samples so a thin new wake becomes dangerous at the correct crossing.
function wake(root,{T,hue,build,glow},seat){
  const length=22, edges=6
  const geo=new T.CylinderGeometry(1,1,1,edges,length-1,true)
  // CylinderGeometry indexes angular columns first. Reorder by sample so a
  // short wake's draw range never reads an old or uninitialized position.
  const indices=[]
  for(let j=0;j<length-1;j++)for(let k=0;k<edges;k++){
    const a=j*(edges+1)+k,b=a+edges+1
    indices.push(a,b,a+1,a+1,b,b+1)
  }
  geo.setIndex(indices)
  const pos=geo.attributes.position
  const colors=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3)
  geo.setAttribute('color',colors)
  const tint=new T.Color(hue[seat])
  const trail=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true}))
  trail.frustumCulled=false
  root.add(trail)
  const spot=build(root,({ball})=>ball(hue[seat],0,0,0,.145),glow)
  return (p,e)=>{
    const points=p.trail
    // Even a single sampled point can cause a hit after the safe interval.
    spot.visible=points.length===1
    if(spot.visible){
      const [x,z,time]=points[0]
      spot.position.set(x,.085,z)
      spot.scale.setScalar(e.time-time<.45?.5:1)
    }
    trail.visible=points.length>1
    if(!trail.visible)return
    const count=Math.min(points.length,length)
    geo.setDrawRange(0,(count-1)*edges*6)
    for(let j=0;j<count;j++){
      const [x,z,time]=points[j], age=e.time-time
      const a=points[Math.max(0,j-1)],b=points[Math.min(j+1,count-1)]
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
      const width=(age<.45?.031:.096)*clamp((2.5-age)*3)
      for(let k=0;k<=edges;k++){
        const fi=k/edges*Math.PI*2, idx=j*(edges+1)+k
        const d=width*Math.cos(fi)
        pos.setXYZ(idx,x-d*Math.sin(angle),.089+seat*.002+width*Math.sin(fi),z+d*Math.cos(angle))
        const v=(age<.45?.49:.95)+.29*Math.sin(fi)
        colors.setXYZ(idx,tint.r*v,tint.g*v,tint.b*v)
      }
    }
    colors.needsUpdate=pos.needsUpdate=true
  }
}

// Keep badges off faces in the last seconds, even if every pilot has
// converged on one bead. A displaced marker gets a short colored leader.
function bubbleTag(f,blocked,px,top,h,w){
  const limit=(f.width-w)/2
  let best=Infinity,x=px,y=top
  for(const j of [0,1,-1,2,-2,3,-3]){
    const level=top+j*h*1.33
    if(level+h/2>f.ceiling||level-h*.75<f.floor)continue
    for(const k of [0,-1,1,-2,2,-3,3,-4,4]){
      const center=Math.max(-limit,Math.min(limit,px+k*h*1.26))
      const cost=(px-center)**2+(top-level)**2
      if(cost>=best)continue
      if(blocked.some(b=>Math.abs(b.y-level)<(b.h+h)*.626&&Math.abs(b.x-center)<(b.w+w)*.5))continue
      best=cost
      x=center
      y=level
      if(cost===0)return {x,y,w,h}
    }
  }
  return {x,y,w,h}
}

function suds(root,seats,kit){
  const {T,build,group,hue,white,glow}=kit
  const pool=build(root,({disk,ring})=>{
    disk(0x25557e,0,-.37,0,5.36,.57)
    disk(0x173966,0,-.087,0,5.32,.164)
    for(const r of [1.35,2.65,4])ring(0x30638d,0,-.007,0,r,.027)
    ring(0x5798dc,0,-.334,0,5.351,.101)
  })
  const edge=build(root,({ring})=>ring(white,0,.018,0,5.31,.086),glow.clone())
  const beads=Array.from({length:8},()=>build(root,({ball,ring})=>{
    ring(gold,0,.02,0,.394,.041)
    ball(0xffba14,0,.251,0,.29)
    ball(white,-.066,.485,.089,.099)
    ball(0xffeca9,.17,.135,.166,.098)
  }))
  const arc=new T.TorusGeometry(1,.046,6,25,2.17)
  const skaters=hue.slice(0,seats).map((color,i)=>{
    const soap=group(root)
    const glass=glow.clone()
    glass.transparent=true
    glass.depthWrite=false
    glass.opacity=.32
    build(soap,({ball})=>ball(color,0,0,0,1),glass)
    const shine=build(soap,({add,ball})=>{
      add(arc,0x93fffe,0,0,0,1,1,1,0,0,.39)
      add(arc,0xffb0ec,0,0,0,1,1,1,0,0,2.56)
      add(arc,0x9daaff,0,0,0,1,1,1,0,0,4.64)
      ball(white,-.46,.535,.701,.216,.086,.074,.66)
      ball(white,-.717,.216,.634,.074)
    },glow)
    const flash=build(root,({ring})=>ring(white,0,.099,0,.794,.078),glow.clone())
    const duck=build(root,({ball})=>{
      ball(gold,0,.25,0,.392,.244,.45)
      ball(gold,.278,.489,.244,.25)
      ball(ink,.154,.589,.435,.041)
      ball(0xff702c,.361,.441,.487,.185,.081,.119)
      ball(color,-.291,.234,.149,.163,.116,.24)
      ball(gold,-.216,.379,-.366,.144,.159,.23,.62)
    })
    const skins=Array.from({length:3},()=>build(root,({ball})=>ball(white,0,0,0,.103),glow.clone()))
    const leader=build(root,({box})=>box(color,0,.5,0,.036,1,.04),glow)
    return {soap,shine,flash,duck,skins,leader,line:wake(root,kit,i),tag:badge(root,T)}
  })
  return (s,t,seat,f)=>{
    const e=s.event
    pool.scale.x=pool.scale.z=edge.scale.x=edge.scale.z=s.radius/5.3
    edge.material.color.setHex(e.time>=10?red:e.time>9?gold:0x76f8ff)
    beads.forEach((bead,j)=>{
      const b=e.beads[j]
      bead.visible=!!b
      if(b){
        bead.position.set(b.x,.073+.061*Math.sin(t*4+j),b.z)
        bead.rotation.y=t*.96
      }
    })
    const labels=s.players.map(p=>({x:p.x,y:(p.skins?1.21:.57)*f.lift-p.z*f.pitch,w:.78,h:.56}))
    for(const b of e.beads)labels.push({x:b.x,y:.31*f.lift-b.z*f.pitch,w:.58,h:.49})
    for(const mine of [true,false])s.players.forEach((p,i)=>{
      if(local(s,i,seat)!==mine)return
      const {soap,shine,flash,duck,skins,leader,line,tag}=skaters[i]
      const r=mine?.595:seats>5?.406:.493
      const popped=!p.skins, bend=p.stun?.47:p.skins===1?.79:.96
      line(p,e)
      soap.visible=!popped
      duck.visible=popped
      duck.position.set(p.x,.028,p.z)
      duck.rotation.y=Math.sin(p.angle)*.8
      soap.scale.set(r*(2-bend),r*bend,r)
      soap.position.set(p.x,r*bend,p.z)
      shine.rotation.set(-Math.asin(f.pitch),0,.33*Math.sin(t*3+i))
      flash.visible=!popped&&!!(p.danger||p.shield||p.won)
      flash.material.color.setHex(p.won?gold:p.shield?white:red)
      flash.position.set(p.x,0,p.z)
      flash.scale.setScalar((1+.11*Math.sin(t*18))*r/.58)
      const scale=popped?.32:r*.98
      const y=popped?.399:r*bend*1.89
      f.pilots[i]={x:p.x,y,z:p.z,scale,ground:0,noMarker:true}
      const text=p.won?'WIN':name(s,i,mine)
      const h=Math.max(mine?.687:.56,(mine?16:13)/f.unit)
      const w=h*(.56*text.length+.54)
      const level=(y+1.76*scale)*f.lift-p.z*f.pitch+.52*scale*f.pitch+h*.83
      const top=Math.min(f.ceiling-h/2,level)
      const pos=bubbleTag(f,labels,p.x,top,h,w)
      const {x,y:dy}=pos
      labels.push(pos)
      leader.visible=Math.abs(x-p.x)+Math.abs(dy-top)>.25
      if(leader.visible){
        const base=level-h*.83
        at(leader,f,p.x,base,-.3)
        leader.scale.y=Math.hypot(dy-base,x-p.x)
        leader.rotation.z=Math.atan2(p.x-x,dy-base)
      }
      tag(f,text,x,dy,h,p.won?gold:hue[i],mine,w)
      skins.forEach((dot,j)=>{
        dot.visible=!popped&&!p.won
        at(dot,f,x+row(j,3,.275),dy-h*.57,4)
        dot.material.color.setHex(j>=p.skins?ink:p.skins===1?red:white)
      })
    })
  }
}

function gobble(root,seats,{T,build,group,hue,white,dark,glow}){
  const basalt=new T.DodecahedronGeometry(1)
  const belt=group(root)
  build(belt,({box,ball})=>{
    box(dark,0,0,0,10.8,1.15,.81)
    box(0x8d4560,0,.13,0,10.8,.761,.97)
    for(const side of sides){
      ball(0x384a77,5.21*side,0,0,.592,.592,.68)
      ball(gold,5.21*side,0,.53,.291,.291,.22)
      box(gold,side*.155,-.037,.679,.519,.139,.109,0,0,-side*.78)
    }
  })
  const links=Array.from({length:13},()=>build(belt,({box})=>box(0xeeb16e,0,.014,.517,.25,.779,.1,0,0,-.34)))
  const timer=build(belt,({box})=>box(mint,.5,-.541,.71,1,.171,.17),glow)
  timer.position.x=-4.62
  const rocks=[0,1].map(j=>{
    const rock=build(belt,({add,ball})=>{
      add(basalt,j?0x77638c:0xff6026,0,0,0,1,.875,.89,.27,.37)
      for(let k=-1;k<=1;k++)ball(j?0xbcaafd:gold,k*.41,.65-.12*Math.abs(k),0,.127)
    })
    return {rock,tag:badge(root,T)}
  })
  const cone=new T.CylinderGeometry(1.06,1.957,2.88,10)
  const volcanoes=hue.slice(0,seats).map(color=>{
    const mount=group(root)
    const peak=group(mount)
    build(peak,({add,ball,box,ring,disk})=>{
      add(cone,0x723d56,0,-.277,0,1,1,.81)
      disk(0x392e55,0,-1.754,0,2.029,.33)
      disk(color,0,-1.877,0,2.056,.11)
      ring(0xfa482d,0,1.21,0,.963,.217)
      disk(0x361f42,0,1.26,0,.848,.134)
      for(const side of sides){
        for(let j=0;j<3;j++)add(basalt,j===1?0x533857:0x8d5064,side*(1.58-j*.196),-.965+.625*j,.63,.466,.705,.56,.37,j,.13*side)
        ball(white,side*.51,.724,1,.354,.411,.261)
        ball(dark,side*.45,.759,1.227,.152,.206,.124)
        ball(white,side*.42,.844,1.339,.048)
        ball(0xff7946,side*.996,.338,.931,.23,.122,.12)
        box(0xff6837,side*.96,1.04,.61,.246,.52,.349)
      }
      box(0xda623c,0,-.649,1.421,2.48,1.877,.441)
      box(ink,0,-.649,1.561,2.347,1.734,.468)
    })
    // Identical slot meshes allow one draw range each for the stored and
    // projected chunks. Unused sockets remain visible through the cutaway.
    function slots(color,size,depth){
      const tile=new T.RoundedBoxGeometry(1,1,1,1,.12)
      const tiles=build(peak,({add})=>{
        for(let k=0;k<12;k++)
          add(tile,color,row(k%4,4,.536),-1.152+Math.floor(k/4)*.5,depth,size,size*.901,.156)
      },glow.clone())
      const count=tiles.geometry.attributes.position.count/12
      return (start,n,tint)=>{
        if(tint)tiles.material.color.setHex(tint)
        tiles.geometry.setDrawRange(start*count,n*count)
        tiles.visible=n>0
      }
    }
    slots(0x404365,.456,1.801)(0,12)
    const pile=slots(0xffb51d,.477,1.876), preview=slots(white,.383,1.96)
    const flame=build(peak,({ball})=>{
      for(let j=-2;j<=2;j++)ball(j%2?0xff5528:gold,j*.256,.23,0,.26,1.05-.256*Math.abs(j),.325,-j*.29)
    },glow)
    flame.position.y=1.36
    const overflow=build(peak,({box})=>{
      for(const side of sides)box(red,0,0,0,1.33,.246,.144,0,0,.77*side)
    },glow)
    overflow.position.set(0,-.652,2.021)
    return {mount,peak,pile,preview,flame,overflow,tag:badge(root,T)}
  })
  return (s,t,seat,f)=>{
    const e=s.event, open=e.phase==='play'
    at(belt,f,0,3.5)
    links.forEach((link,j)=>link.position.x=4.65-(j*.72+e.progress*4.32)%9.36)
    timer.scale.x=Math.max(.001,(1-e.progress)*9.24)
    rocks.forEach(({rock,tag},j)=>{
      const value=j?e.next:e.front
      const x=(j?3.82:-.49)-1.79*e.progress
      rock.visible=!!value&&open
      rock.position.set(x,.23,.94)
      rock.rotation.z=e.progress*3.4
      const h=Math.max(.762,16/f.unit)
      tag(f,value&&open?(j?'Next ':'Bite ')+value:!j?'End':'',x,3.637,h,j?0xd1b9ff:gold,!j)
    })
    const rivals=seats-(s.local?2:1)
    let other=0
    s.players.forEach((p,i)=>{
      const {mount,peak,pile,preview,flame,overflow,tag}=volcanoes[i]
      const mine=local(s,i,seat),j=mine?i:other++
      const side=j%2?1:-1
      const n=s.local?rivals:Math.floor((rivals+(j%2?0:1))/2)
      const r=mine?(s.local?.943:1.185):Math.min(s.local?.401:.65,1.18/n)
      const x=mine?(s.local?(i?3.21:-3.21):0):s.local?0:4.244*side
      const y=mine?-.325:-.285-row(s.local?j:Math.floor(j/2),n,5.97/n)
      at(mount,f,x,y)
      mount.scale.setScalar(r)
      peak.rotation.x=.144
      peak.rotation.z=p.stun?.057*Math.sin(t*41):0
      const done=p.pile===12
      const spit=mine&&p.choice===1
      const excess=p.pile+e.front>12
      const show=mine&&open&&!done
      pile(0,p.pile)
      const start=spit?Math.max(0,p.pile-1):p.pile
      preview(start,show?(spit?Math.min(1,p.pile):Math.min(12-start,e.front)):0,excess||spit?red:mint)
      overflow.visible=show&&excess&&!spit||!!p.stun
      flame.visible=done||p.shield>0
      flame.scale.y=(done?.868:.482)+.105*Math.sin(t*21)
      pilot(f,i,x-r*1.56,y-r*1.707,r*1.935,r*.67)
      const h=Math.max(mine?.724:.51,(mine?16:13)/f.unit)
      const title=p.won?'WIN':name(s,i,mine)
      tag(f,title,x,y-r*2.06,h,p.won?gold:hue[i],mine)
    })
  }
}

// The three alarm clocks share the same X coordinates as steering. When
// several mice crowd one post, fan their seats out in two shallow rows.
function snore(root,seats,{T,group,build,hue,white,dark,glow,tau}){
  const bed=group(root)
  build(bed,({box,ball,add})=>{
    box(0x532f61,0,.58,-1.32,11.13,7.3,.75)
    box(0x986dba,0,.58,-1.057,10.92,7.19,.74)
    box(0x5055a6,0,.99,-.868,10.61,6.86,.639)
    box(0xababfb,0,3.46,-.579,10.21,2.033,.23)
    box(0x252b6a,0,-1.895,-.589,10.809,2.89,.498)
    for(let j=-6;j<=6;j++)box(0x383882,j*.793,-1.836,-.331,.162,2.761,.058,0,0,.25)
    for(const side of sides){
      box(0x914657,5.383*side,.555,-.46,.402,7.677,.566)
      for(const y of [-3.116,4.211])ball(gold,5.383*side,y,-.386,.318)
      const hook=new T.TorusGeometry(.402,.128,7,27,4.31)
      add(hook,gold,4.672*side,1.725,-.31,1,1,1,0,0,.25*Math.PI*side)
    }
    for(let j=-1;j<=1;j++){
      box(0x6c3b61,j*3,.48,-.167,2.47,1.865,.385)
      box(0xe18c68,j*3,.507,-.059,2.316,1.749,.312)
      box(0x253564,j*3,.565,.029,2.129,1.603,.275)
    }
  })
  const cushion=group(bed)
  build(cushion,({box,ball})=>{
    box(white,0,0,0,3.06,1.618,.539)
    for(const side of sides)for(const end of sides)
      ball(0xf6fafc,1.37*side,.651*end,0,.245,.257,.233)
  })
  const quilt=build(bed,({box,ball})=>{
    box(0x664ec2,0,0,0,2.619,.871,.438)
    box(0xdab1ff,0,.384,0,2.636,.212,.41)
    for(let j=-2;j<=2;j++)ball(gold,j*.458,-.038,.196,.075)
  })
  const mask=build(bed,({box,add})=>{
    box(0xa896fa,0,0,0,1.565,.531,.156)
    box(0x49347e,0,0,.064,1.475,.443,.147)
    const lid=new T.TorusGeometry(.164,.032,5,14,2.46)
    for(const side of sides)add(lid,white,side*.306,.085,.149,1,1,1,0,0,-2.812)
  })
  const aim=build(bed,({ball})=>ball(ink,0,0,0,1.197,.592,.073),glow.clone())
  aim.material.transparent=true
  aim.material.opacity=.48
  aim.material.depthWrite=false
  const pillow=build(bed,({box,ball})=>{
    box(0xc2c8fa,0,0,0,2.209,1.139,.544)
    box(white,0,0,.125,2.131,1.007,.542)
    for(const side of sides)for(const end of sides)
      ball(white,.982*side,.425*end,.083,.212,.181,.203)
  })
  const clocks=[-3,0,3].map(x=>{
    const post=group(bed,x,.65,.166)
    const alarm=build(post,({ball,box,add})=>{
      box(gold,0,-.522,0,1.591,.205,.52)
      ball(0xff563b,0,0,0,.704,.664,.516)
      ball(white,0,0,.441,.547,.498,.112)
      for(let k=0;k<12;k++)ball(dark,.407*Math.sin(tau*k/12),.381*Math.cos(tau*k/12),.536,.034)
      for(const side of sides){
        ball(gold,side*.554,.509,.012,.414,.234,.321,-side*.674)
        box(dark,side*.445,-.471,0,.15,.437,.32,0,0,side*.485)
      }
      add(new T.TorusGeometry(.798,.062,6,37),0x32264c,0,0,-.043,1,.887,1)
    })
    const hand=build(post,({box,ball})=>{
      box(dark,0,.177,.61,.099,.422,.089)
      ball(red,0,0,.667,.093)
    })
    const hammer=build(post,({box,ball})=>{
      box(white,0,.315,0,.109,.649,.105)
      ball(0xff654b,0,.669,0,.23,.155,.133)
    })
    hammer.position.set(0,.483,.182)
    const warning=build(post,({add})=>add(new T.TorusGeometry(.894,.074,6,36),white,0,0,.075,1,.892,1),glow.clone())
    const target=build(post,({box})=>{
      for(const side of sides)box(white,side*.181,0,0,.551,.151,.17,0,0,side*.698)
    },glow.clone())
    target.position.set(0,-1.014,1.182)
    return {alarm,hand,hammer,warning,target,report:badge(root,T)}
  })
  const mice=hue.slice(0,seats).map(color=>{
    const mouse=build(bed,({ball,add})=>{
      add(new T.TorusGeometry(.354,.051,6,21,4.3),0xff91b7,.491,.221,0,1,.76,1,0,0,2.18)
      ball(color,0,0,.1,.68,.441,.452)
      for(const side of sides){
        ball(color,.563*side,.417,.364,.303)
        ball(0xffbedb,.563*side,.417,.561,.16,.151,.07)
        ball(ink,.232*side,-.051,.515,.054)
      }
      ball(0xff98ad,0,-.184,.528,.099,.077,.091)
    })
    const thread=build(bed,({box})=>box(color,0,.5,0,.061,1,.067),glow)
    return {mouse,thread,tag:badge(root,T)}
  })
  const meter=badge(root,T)
  return (s,t,seat,f)=>{
    const e=s.event, giant=s.players[e.sleeper]
    at(bed,f,0,0)
    const breath=.08*Math.sin(t*3.06)
    cushion.position.set(giant.x,3.325+breath,-.156)
    quilt.position.set(giant.x,2.28+breath,1.667)
    mask.position.set(giant.x,2.97+breath,3.288)
    pilot(f,e.sleeper,giant.x,2.097+breath,.747,1.45)
    aim.position.set(e.posts[giant.post],.531,.876)
    pillow.visible=e.pillow>=0
    aim.visible=!giant.cooldown||pillow.visible
    if(pillow.visible){
      const u=clamp((e.until-e.time-.544)/.156)
      pillow.position.set(e.posts[e.pillow],.76+u*2.25,1.375)
      pillow.rotation.z=.17*Math.cos(9*t)+u*.81
      pillow.scale.y=.886+.21*u
    }
    const h=Math.max(.781,16/f.unit)
    const meterX=giant.x>0?-3.833:3.833
    meter(f,'Wake '+(e.meter>0?'+':'')+e.meter,meterX,3.601,h,e.meter===0?white:e.meter<0?0xc7b6ff:gold,true)
    clocks.forEach(({alarm,hand,hammer,warning,target,report},j)=>{
      const toy=e.toys.find(toy=>toy.post===j)
      const u=toy?clamp(1+e.time-toy.ring):0
      const event=e.outcomes.find(outcome=>outcome.post===j)
      const covered=j===e.pillow
      alarm.rotation.z=event&&!event.hit?.24*Math.cos(41*t):0
      hammer.rotation.z=toy?1.37-u*1.04:alarm.rotation.z*5
      hand.rotation.z=toy?-u*tau:-.77
      warning.visible=!!toy
      warning.material.color.setHex(covered?0x9d99fb:u>=.3-1e-8?gold:red)
      warning.scale.setScalar(1+.069*Math.sin(16*t))
      target.visible=giant.post===j
      target.material.color.setHex(giant.cooldown?0x968fe6:mint)
      const change=e.outcomes.filter(o=>o.post===j).reduce((n,o)=>n+(o.hit?-2:1),0)
      report(f,event?(change>0?'+':'')+change:toy?'!':'',e.posts[j]+.907,1.348,h*.91,
        event?(change<0?0xbcabff:gold):u>=.3-1e-8?gold:red,true)
    })
    const riders=s.players.map((p,i)=>({p,i})).filter(m=>m.i!==e.sleeper)
    const places=[]
    // Keep the less crowded end of each row centered, then fit moving
    // neighbors around it. The control line always ends on the actual post.
    const rows=seats>5?2:1
    for(let line=0;line<rows;line++){
      const batch=riders.filter((m,j)=>j%rows===line).sort((a,b)=>a.p.x-b.p.x)
      let lo=-5
      for(const {p,i} of batch){
        const mine=local(s,i,seat), radius=mine?.94:.547
        const pack=batch.filter(m=>m.p.post===p.post)
        const center=p.x+row(pack.findIndex(m=>m.i===i),pack.length,1.167)
        const x=Math.max(center,lo+radius)
        places[i]={x,y:rows===1?-1.741:-1.062-line*1.437,radius}
        lo=x+radius
      }
      let hi=5
      for(const {i} of batch.reverse()){
        const a=places[i]
        a.x=Math.min(a.x,hi-a.radius)
        hi=a.x-a.radius
      }
    }
    s.players.forEach((p,i)=>{
      const {mouse,tag,thread}=mice[i], mine=local(s,i,seat)
      const sleeper=i===e.sleeper
      mouse.visible=!sleeper
      thread.visible=!sleeper
      const tint=p.won?gold:hue[i]
      const title=p.won?(e.meter?'WIN':'TIE'):name(s,i,mine)
      const height=Math.max(mine?.727:.56,(mine?16:13)/f.unit)
      if(sleeper){
        tag(f,title,p.x,2.191,height,tint,mine)
        return
      }
      const {x,y,radius}=places[i]
      const scale=rows===1?.783:.582
      mouse.position.set(x,y,.31)
      mouse.scale.setScalar(scale)
      mouse.rotation.z=p.stun?.23*Math.sin(35*t):.053*Math.sin(5*t+i)
      thread.position.set(x,y,.096)
      thread.scale.x=mine?1.31:.484
      thread.scale.y=Math.hypot(e.posts[p.post]-x,-.211-y)
      thread.rotation.z=Math.atan2(x-e.posts[p.post],-.211-y)
      pilot(f,i,x,y+.133*scale,.654,scale*.864)
      tag(f,title,x,y-.361*scale-height/2,height,tint,mine,Math.min(2*radius,height*(.56*title.length+.54)))
    })
  }
}
