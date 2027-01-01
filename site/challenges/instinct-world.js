// The subject, lens and hatchling are three-dimensional toys seen from
// the same orthographic camera. Keep the controls aligned to the floor.
const ink=0x111b3d, cream=0xfff8db, sun=0xffd135, ice=0x5ceaff
const coral=0xff5366, mint=0x54ffb2, sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=x=>Math.max(0,Math.min(1,x))
const home=(s,i,seat)=>s.local?i<2:i===seat
const row=(i,n,step)=>(i-(n-1)/2)*step

export function props(root,id,seats,kit){
  const panel=kit.group(root)
  const scene={customs,nap,shutter,kernels}[id](panel,seats,kit)
  const crew=id==='nap'?null:lineup(panel,seats,kit)
  const clock=crew&&deadline(panel,{customs:1,shutter:2.4,kernels:1.5}[id],kit)
  return (s,t,seat,f)=>{
    panel.rotation.x=-Math.asin(f.pitch)
    if(crew){
      crew(s,seat,f)
      clock(s.event,s,seat,f)
    }
    else s.players.forEach((_,i)=>f.pilots[i]={hidden:true})
    scene(s.event,s,seat,f)
  }
}

function deadline(panel,duration,{group,build,glow}){
  const track=group(panel)
  build(track,({box})=>box(ink,0,0,-.12,5.261,.287,.215))
  const timer=build(track,({box})=>box(sun,.5,0,0,1,.136,.126),glow)
  timer.position.x=-2.5
  return (e,s,seat,f)=>{
    track.visible=e.phase==='play'&&!(s.id==='shutter'&&s.players.some((p,i)=>home(s,i,seat)&&p.photo))
    track.position.y=Math.min(f.ceiling-.297,4.895)
    timer.scale.x=5*clamp(1-e.age/duration)
  }
}

function tag(parent,{T}){
  const canvas=document.createElement('canvas')
  canvas.width=640
  canvas.height=96
  const ctx=canvas.getContext('2d'), map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  sprite.renderOrder=24
  parent.add(sprite)
  let last
  return (text,x,y,w,h,color=cream,filled=false)=>{
    sprite.visible=!!text
    if(!text)return
    sprite.position.set(x,y,3)
    sprite.scale.set(w,h,1)
    const width=Math.round(96*w/h), key=[text,color,width,filled].join('/')
    if(key===last)return
    last=key
    const tint='#'+color.toString(16).padStart(6,'0')
    map.repeat.x=width/canvas.width
    ctx.clearRect(0,0,canvas.width,96)
    ctx.fillStyle=filled?tint:'#111b3d'
    ctx.strokeStyle=filled?'#fff':tint
    ctx.lineWidth=6
    ctx.beginPath()
    ctx.roundRect(4,4,width-8,88,38)
    ctx.fill()
    ctx.stroke()
    ctx.font='1000 65px system-ui'
    ctx.textAlign='center'
    ctx.fillStyle=filled?'#111b3d':'white'
    ctx.fillText(text,width/2,71,width-21)
    map.needsUpdate=true
  }
}

function lineup(panel,n,k){
  const names=list(n,()=>tag(panel,k))
  return (s,seat,f)=>{
    const step=Math.min(2.16,11/n)
    const h=Math.max(.61,Math.min(.98,16/f.unit))
    const y=Math.max(f.floor+h/2,-4.71)
    const scale=Math.min(.8,step*.48)
    s.players.forEach((p,i)=>{
      const x=row(i,n,step), local=home(s,i,seat)
      const feet=y+h*.43
      f.pilots[i]={x,y:feet*f.lift+4*f.pitch,z:-feet*f.pitch+4*f.lift,scale,noMarker:true}
      const mark=s.id==='customs'&&p.sent>=0?p.sent===s.event.critter?'+1':'×':
        s.id==='kernels'&&p.choice>=0?p.choice?'R':'S':''
      const label=mark||(local&&s.local?'P'+(i+1):String(i+1))
      names[i](label,x,y,h*(label.length>1?1.34:1),h,mark==='×'?coral:mark==='+1'?mint:k.hue[i],local)
    })
  }
}

function boots({ball,box},x,y,z,size){
  box(0xe53f27,x,y+.13*size,z,.34*size,.46*size,.4*size)
  ball(cream,x,y+.31*size,z,.208*size,.093*size,.239*size)
  ball(0xff6028,x,y,z+.13*size,.232*size,.2*size,.324*size)
  ball(0x631f31,x,y-.12*size,z+.117*size,.24*size,.102*size,.3*size)
}

function plume({ball},side,x,y,z,r){
  for(let j=0;j<3;j++){
    ball(j===0?ice:j===1?0x27a6ed:0x397bd0,x+side*r*(.48-j*.052),y+r*(.44-j*.274),z+j*.04,
      (.65-j*.062)*r,.231*r,.197*r,side*(.7-j*.31))
  }
}

function chick(parent,{build,group,white}){
  const toy=group(parent)
  build(toy,({ball})=>{
    ball(sun,0,.08,0,.91,.92,.81)
    ball(cream,0,-.15,.39,.78,.63,.51)
    for(const side of sides){
      ball(sun,.116*side,1,0,.153,.34,.135,-side*.6)
      ball(white,.36*side,.253,.64,.205,.248,.146)
      ball(ink,.36*side,.253,.718,.148,.212,.114)
      ball(white,.36*side-.043,.33,.831,.054)
      ball(0xff7a72,.53*side,-.066,.748,.128,.073,.044)
    }
    ball(0xe74417,0,-.052,.89,.172,.106,.134)
    ball(0xff8e0c,0,.053,.945,.228,.111,.143)
  })
  const wings=sides.map(side=>{
    const hinge=group(toy,.64*side,.03,.026)
    build(hinge,p=>plume(p,side,0,0,0,1.04))
    return hinge
  })
  const feet=[2,4].map(n=>build(toy,p=>{
    for(let i=0;i<n;i++)boots(p,row(i,n,.548),-.91,.45,1.08)
  }))
  return {toy,pose(critter,t,badFeet=false,badWings=false){
    feet.forEach((m,i)=>{
      m.visible=critter.boots===2+2*i
      m.scale.setScalar(badFeet?1.34:1)
    })
    wings.forEach((m,i)=>{
      m.visible=critter.wings
      m.rotation.z=sides[i]*.16*Math.sin(t*12)
      m.scale.setScalar(badWings?1.35:1)
    })
  }}
}

function customs(panel,n,k){
  const {build,group,T,glow,hue,tau,white}=k
  const rim=new T.TorusGeometry(1,.108,8,36)
  build(panel,({add,ball,box})=>{
    for(let j=0;j<3;j++)ball([0x232c55,0x167473,0x3dab85][j],0,.26,-2.8+j*.17,5.83-j*.083,3.99-j*.08,.66)
    for(let i=0;i<28;i++){
      const a=tau*i/28,x=Math.cos(a),y=Math.sin(a)
      ball(i%2?0x80db5a:0x4eb66c,5.43*x,.26+3.68*y,-2.11,.24,.38,.261,a-.4)
      if(i%2)ball(i%4===1?cream:sun,5.38*x,.26+3.58*y,-1.88,.125)
    }
    for(const side of sides)box(0x21836f,0,0,-1.88,8,.58,.18,0,0,side*.512)
    add(rim,0x21756e,0,0,-1.59,1.9,1.68,1)
    add(rim,cream,0,0,-1.45,1.73,1.51,1)
    ball(0x28467d,0,0,-1.55,1.75,1.52,.42)
  })
  const carousel=build(panel,({ball})=>{
    for(let i=0;i<14;i++)ball(i%2?sun:cream,1.6*Math.sin(i*tau/14),1.6*Math.cos(i*tau/14),-.88,.082)
  },glow)
  const burrows=list(4,i=>{
    const sign=group(panel)
    const count=i%2?4:2
    build(sign,p=>{
      const {add,ball}=p
      ball(0x653647,0,0,-1.28,1.53,1.095,.538)
      ball(ink,0,0,-1.03,1.31,.911,.414)
      add(rim,0xe39653,0,0,-.78,1.377,.902,1.16)
      for(let j=0;j<count;j++)boots(p,row(j,count,.624),i<2?-.193:.029,-.42,1.212)
      if(i<2)for(const side of sides)plume(p,side,.233*side,.231,-.38,.748)
    })
    return {sign,label:tag(panel,k)}
  })
  const baby=chick(panel,k)
  const dispatch=list(2,i=>{
    const chute=group(panel)
    build(chute,({box})=>{
      box(ink,.5,0,0,1,.416,.13)
      box(white,.5,0,.091,1,.272,.085)
    })
    const strip=build(chute,({box})=>box(white,.5,0,.159,1,.175,.06),glow.clone())
    const border=build(panel,({add})=>add(rim,white,0,0,0,1,.743,1),glow.clone())
    const courier=chick(panel,k)
    return {chute,strip,border,courier}
  })
  return (e,s,seat,f)=>{
    const critter=e.burrows[e.critter]
    const h=Math.max(.66,Math.min(1.046,17/f.unit))
    carousel.rotation.z=e.time*.54
    e.burrows.forEach(({x,z,boots,wings},i)=>{
      const {sign,label}=burrows[i],y=-z*f.pitch+.351
      sign.position.set(x*1.126,y,0)
      label(boots+(wings?' Wings':' Bare'),sign.position.x,y-.98,Math.min(3.82,4.166*h),h,wings?ice:sun)
    })
    baby.toy.visible=!!critter
    if(!critter)return
    const errors=s.players.filter((p,i)=>home(s,i,seat)&&p.sent>=0&&p.sent!==e.critter)
    const wrongFeet=errors.some(p=>e.burrows[p.sent].boots!==critter.boots)
    const wrongWings=errors.some(p=>e.burrows[p.sent].wings!==critter.wings)
    baby.pose(critter,e.time,wrongFeet,wrongWings)
    const u=clamp(e.age/.179)
    baby.toy.rotation.z=.064*Math.sin(e.time*7)
    baby.toy.position.set(0,.117*Math.sin(e.time*7),.16)
    baby.toy.scale.setScalar(.8+.24*u+.164*Math.sin(u*Math.PI))
    dispatch.forEach(({chute,strip,border,courier},j)=>{
      const i=s.local?j:seat, p=s.players[i]
      const dest=(s.local||!j)?e.burrows[p.sent>=0?p.sent:p.aim]:null
      chute.visible=border.visible=!!dest
      courier.toy.visible=!!dest&&p.sent>=0
      if(!dest)return
      const x=dest.x*1.126,y=-dest.z*f.pitch+.351
      const color=p.sent<0?hue[i]:p.sent===e.critter?mint:coral
      strip.material.color.setHex(color)
      border.material.color.setHex(color)
      border.position.set(x,y,-.16)
      border.scale.setScalar(1.61+j*.24)
      chute.position.set(0,s.local?row(j,2,.364):0,-.749)
      chute.rotation.z=Math.atan2(y-chute.position.y,x)
      chute.scale.x=Math.hypot(x,y-chute.position.y)
      if(p.sent<0)return
      const u=clamp((e.time-p.sentAt)/.432)
      const success=p.sent===e.critter
      const progress=success?clamp(u*1.48):Math.sin(Math.PI*u)
      courier.toy.position.set(x*progress,y*progress+.49*Math.sin(u*Math.PI),1.61)
      courier.toy.scale.setScalar(.58*(1-u*u))
      courier.toy.visible=u<1
      courier.pose(critter,e.time,wrongFeet,wrongWings)
    })
  }
}
// During play only the sealed shell and the local acknowledgements are
// visible. Nothing in that branch depends on elapsed or wall-clock time.
function nap(panel,n,k){
  const {T,build,group,glow,white,hue}=k
  const pod=group(panel)
  const lip=new T.TorusGeometry(1,.105,10,60)
  build(pod,({ball,box,add})=>{
    ball(0x273369,0,-.292,-1.183,5.156,2.916,1.61)
    ball(0xa3bfff,0,0,-.844,5.102,2.869,1.471)
    add(lip,white,0,.038,.066,4.488,2.46,2.7)
    ball(0x392764,0,.091,-.471,4.446,2.448,.925)
    for(const side of sides){
      box(0x253160,4.813*side,-.134,-.353,1.04,1.66,1.29)
      box(0x8985ea,4.889*side,-.085,-.187,.844,1.354,1.297)
      box(0x332550,3.355*side,-2.073,-1.143,1.177,1.369,1.239,0,0,.387*side)
    }
  })
  const cover=build(pod,({ball,add})=>{
    const shell=new T.SphereGeometry(1,48,32)
    add(shell,0x5654c5,0,.098,.13,4.37,2.382,1.26)
    add(lip,0x292863,0,.098,.673,4.136,2.254,.98)
    add(lip,0x211e4d,0,.098,1.08,3.538,1.746,2.41)
    add(shell,0x2d326d,0,.098,1.058,3.637,1.824,1.021)
    ball(0x5d66ac,-1.516,1.191,1.71,.738,.144,.124,.258)
  })
  const bed=group(pod)
  build(bed,({box,ball})=>{
    box(0xb8a7ff,-1.521,.096,.393,4.261,3.384,.817,0,0,.129)
    box(white,-1.505,.165,.531,4.128,3.3,.891,0,0,.129)
    ball(0xb38aff,1.259,.048,.61,2.282,1.741,.88)
  })
  const cat=group(bed,-1.552,.211,1)
  build(cat,({ball,add,box})=>{
    for(const side of sides){
      for(const [size,color,z] of [[1,0xf39039,0],[.62,0xff8994,.183]])
        add(new T.ConeGeometry(.497,1.19,8),color,side*.843,.962,z,size,size,size,0,0,-side*.43)
    }
    ball(0xffb765,0,0,.062,1.395,1.137,.933)
    for(const side of sides){
      ball(cream,.193*side,-.288,.957,.33,.239,.121)
      ball(0xff888c,.751*side,-.265,.829,.187,.104,.069)
      for(const d of sides){
        box(ink,.534*side+d*.109,.078,.953,.308,.095,.108,0,0,.313*d)
        box(0x833f19,1.004*side,-.341+.132*d,.774,.418,.051,.071,0,0,.143*side*d)
      }
      ball(0xcd6926,.35*side,.773,.693,.105,.222,.054,.17*side)
    }
    ball(ink,0,-.219,1.084,.151,.094,.084)
  })
  const quilt=group(bed,1.483,0,1.774)
  build(quilt,({ball,box})=>{
    ball(0x7869ed,.114,0,0,2.24,1.757,.656)
    box(0x5fdbea,-1.251,0,.181,.61,3.358,.668,0,0,.133)
    for(const side of sides){
      ball(cream,-1.524,.703*side,.556,.372,.279,.223)
      for(let j=0;j<2;j++)box(0xffc653,-.529+1.31*j,.573*side,.605,.344,.344,.136,0,0,.785)
    }
  })
  const meter=build(pod,({ball})=>{
    for(const side of sides)ball(white,side*4.917,-.072,.472,.218,.411,.124)
  },glow.clone())
  const marks=list(2,()=>tag(panel,k))
  const results=group(panel)
  const columns=list(4,i=>{
    const pile=group(results)
    const pad=build(pile,({box})=>{
      box(i%2?0x9951d3:0x087c9d,0,0,0,2.167,.438,1.293,.21)
      box(i%2?0xf3bfff:0xb9f5ff,0,.085,.059,2.149,.437,1.273,.21)
    })
    list(10,j=>{
      const pillow=j===0?pad:pad.clone()
      if(j)pile.add(pillow)
      pillow.position.y=.48*j
      pillow.rotation.z=.052*Math.sin(5*j+i)
    })
    return {pile,title:tag(results,k),seconds:tag(results,k)}
  })
  return (e,s,seat,f)=>{
    const dark=e.phase==='play', reveal=e.phase==='reveal'
    const h=Math.min(1.064,Math.max(.846,20/f.unit))
    pod.visible=!reveal
    cover.visible=dark
    bed.visible=meter.visible=!dark
    results.visible=reveal
    marks.forEach((mark,j)=>{
      const i=s.local?j:seat
      const taps=dark&&(s.local||!j)?s.players[i].taps:0
      const text=taps?(s.local?'P'+(i+1)+' ':'')+'✓'.repeat(taps):''
      mark(text,s.local?row(j,2,3.752):0,-3.472,s.local?3.291:1.988,h,hue[i],true)
    })
    if(dark)return
    if(!reveal){
      const puff=(1-Math.cos(e.time*k.tau))*.5
      meter.material.color.setHex(puff>.5?mint:0x7656c3)
      quilt.scale.set(1+.13*puff,1+.158*puff,1+.267*puff)
      cat.rotation.z=.064+.12*puff
      cat.position.y=.121+.179*puff
      return
    }
    columns.forEach(({pile,title,seconds},j)=>{
      const i=s.local?Math.floor(j/2):seat
      pile.visible=s.local||j<2
      if(!pile.visible){title('');seconds('');return}
      const x=row(j,s.local?4:2,s.local?2.85:3.928)
      const time=s.players[i].lengths[j%2]
      pile.position.set(x,-2.012,0)
      const height=(time||0)*clamp(e.age/.39)
      pile.children.forEach((pillow,m)=>{
        const count=Math.ceil(time||0)
        const thickness=count?height/count:0
        pillow.visible=m<count&&height>0
        pillow.scale.y=Math.max(.001,thickness)
        pillow.position.y=m*.48*thickness
      })
      const w=s.local?2.8:3.75
      title((s.local?'P'+(i+1)+' · ':'')+(j%2?'5 s':'3 s'),x,-3.101,w,h,hue[i],true)
      seconds(time===undefined?'—':time.toFixed(2)+'s',x,-1.15+.48*(time||0),w,h,cream)
    })
  }
}
// The same wing hinges pose the flying insects and the instant photos.
// Shape, color and antennae stay distinct even with both wings folded.
function firefly(parent,i,{T,group,build,white,glow}){
  const bug=group(parent)
  const color=[0xff6ba4,ice,0xff992b][i]
  const edge=[0x942c69,0x158ea9,0xa63e16][i]
  build(bug,({ball,box})=>{
    ball(ink,0,-.144,.112,.261,.591,.241)
    ball(color,0,-.138,.163,.215,.532,.251)
    ball(ink,0,.216,.139,.432,.394,.349)
    for(const side of sides){
      box(ink,.231*side,.616,.117,.069,.491,.079,0,0,-side*(.34+.19*i))
      ball(color,(.32+.031*i)*side,.81-.044*i,.143,.107)
      ball(white,side*.16,.237,.449,.113,.132,.086)
      ball(ink,side*.16,.233,.504,.064,.098,.043)
    }
    ball(color,0,.061,.456,.128,.053,.04)
  })
  build(bug,({ball})=>ball(0xffee65,0,-.544,.301,.188,.203,.149),glow)
  const blades=sides.map(side=>{
    const wing=group(bug,.152*side,0,-.057)
    build(wing,({add,ball})=>{
      if(i===0){
        ball(edge,.576*side,.272,0,.695,.476,.237,side*.697)
        ball(color,.601*side,.271,.054,.562,.394,.232,side*.697)
        ball(edge,.482*side,-.391,0,.449,.358,.174,-side*.52)
        ball(color,.48*side,-.39,.075,.354,.275,.158,-side*.52)
        ball(cream,.733*side,.431,.262,.158,.175,.067)
      }else if(i===1){
        for(const d of sides){
          ball(edge,.691*side,.247*d,0,.817,.194,.136,side*d*.226)
          ball(ice,.703*side,.251*d,.048,.708,.144,.125,side*d*.226)
        }
      }else{
        const shape=new T.Shape()
        shape.moveTo(0,1)
        shape.lineTo(1,0)
        shape.lineTo(0,-1)
        shape.lineTo(-1,0)
        shape.closePath()
        const diamond=new T.ExtrudeGeometry(shape,{depth:.4,bevelSize:.047,bevelThickness:.2,bevelSegments:2})
        add(diamond,edge,.654*side,.042,0,.749,.865,.254,0,0,side*.39)
        add(diamond,color,.649*side,.045,.111,.623,.721,.226,0,0,side*.39)
        ball(sun,.697*side,.064,.316,.127,.249,.053,-side*.432)
      }
    })
    return wing
  })
  return {bug,pose(spread){
    blades.forEach((m,j)=>m.rotation.y=sides[j]*(1-spread)*1.355)
  }}
}

function shutter(panel,n,k){
  const {build,group,T,hue,glow,tau,white}=k
  const loop=new T.TorusGeometry(1,.052,7,48)
  build(panel,({ball,add})=>{
    ball(0x183362,0,.14,-3.49,5.978,4.38,1)
    ball(0x185e7b,0,.23,-3.334,5.843,4.053,1.122)
    ball(0x103c5b,0,.227,-2.733,5.697,3.959,.721)
    for(let j=0;j<8;j++)add(loop,0x176483,Math.sin(9*j)*3.761,Math.cos(j*5.18)*2.336,-1.981,.817,.345,.087)
    for(const side of sides)for(let j=0;j<8;j++){
      const y=-2.312+j*.793,x=side*(5.445-.149*y*y)
      ball(0x0b3048,x,y,-1.511,.58,.338,.229)
      ball(j%2?0x12826e:0x278970,x,y+.128,-1.366,.583,.342,.196)
      if(j%3===0){
        for(let a=0;a<6;a++)ball(0xcf8abe,x+.2*Math.sin(a*tau/6),y+.183+.182*Math.cos(a*tau/6),-1.096,.137,.143,.188)
        ball(sun,x,y+.164,-1.04,.171)
      }
    }
  })
  const flies=list(3,i=>firefly(panel,i,k))
  const spark=build(panel,({box,ball})=>{
    for(let j=0;j<6;j++){
      const x=Math.cos(tau*j/6)*1.471,y=Math.sin(tau*j/6)*1.324
      ball(sun,x,y,0,.133)
      for(const a of [0,Math.PI/2])box(cream,x,y,.143,.127,.588,.11,0,0,a)
    }
  },glow)
  const cameras=list(2,i=>{
    const aim=group(panel)
    const rim=build(aim,({add})=>{
      add(loop,ink,0,0,0,1,1,1)
      add(loop,white,0,0,.071,.976,.976,1)
    },glow.clone())
    const corners=build(aim,({box})=>{
      for(const x of sides)for(const y of sides){
        box(white,.94*x,.738*y,0,.12,.555,.163)
        box(white,.738*x,.94*y,0,.555,.12,.163)
      }
    },glow.clone())
    const focus=build(panel,({add})=>add(loop,white,0,0,0,.6,.6,1),glow.clone())
    const photo=group(panel)
    build(photo,({box})=>{
      box(white,0,0,0,2.841,2.576,.165)
      box(0x193654,0,.237,.116,2.543,1.843,.148)
    })
    const prints=list(3,j=>firefly(photo,j,k))
    const result=tag(panel,k)
    return {aim,rim,corners,focus,photo,prints,result}
  })
  return (e,s,seat,f)=>{
    e.bugs.forEach(({x,z,spread},i)=>{
      const {bug,pose}=flies[i]
      bug.position.set(x,-z*f.pitch,.24*i-.473)
      bug.scale.setScalar(.887)
      bug.rotation.z=.106*Math.sin(e.time*7+i)
      pose(spread)
    })
    spark.visible=e.sparkle
    if(e.sparkle){
      const from=e.bugs[e.previous]||e.bugs[e.subject], to=e.bugs[e.subject]
      const u=clamp(e.age/.245)
      spark.position.set(from.x+u*(to.x-from.x),-f.pitch*(from.z+u*(to.z-from.z)),1.839)
      spark.scale.setScalar(.934+.053*Math.cos(e.time*15)-.66*Math.sin(u*Math.PI)*(e.previous>=0))
      spark.rotation.z=e.time*1.37
    }
    cameras.forEach(({aim,rim,corners,focus,photo,prints,result},j)=>{
      const i=s.local?j:seat,p=s.players[i],show=s.local||!j, shot=p.photo
      const active=show&&!shot&&e.phase==='play'
      aim.visible=active
      focus.visible=active&&p.near>=0
      photo.visible=show&&!!shot
      result('')
      if(active){
        aim.position.set(p.x,-p.z*f.pitch,2+j*.214)
        aim.scale.set(e.radius,e.radius*f.pitch,1)
        // Keep both seat colors visible when two lenses coincide. Only
        // the trim moves. The capture outline stays at the actual radius.
        const overlap=s.local&&j&&!s.players[0].photo&&Math.hypot(p.x-s.players[0].x,p.z-s.players[0].z)<.22
        rim.scale.setScalar(overlap?.864:1)
        rim.material.color.setHex(hue[i])
        corners.material.color.setHex(p.near<0?hue[i]:e.bugs[p.near].open?mint:white)
        if(focus.visible){
          const near=e.bugs[p.near]
          focus.material.color.setHex(hue[i])
          focus.position.set(near.x,-near.z*f.pitch,1.854)
        }
      }
      if(!photo.visible)return
      const u=clamp((e.time-shot.time)/.216)
      // Dock the print above the lake so the next handoff remains visible.
      const x=s.local?row(j,2,5.6):0,y=3.181+.69*u
      photo.scale.setScalar(.869)
      photo.position.set(x,y,3.312)
      photo.rotation.z=(j?-1:1)*(.19-.117*u)
      prints.forEach(({bug,pose},index)=>{
        bug.visible=shot.bug===index
        bug.position.set(0,.25,.589)
        bug.scale.setScalar(.765)
        pose(shot.spread)
      })
      const score=shot.points?'+'+shot.points:'Miss'
      result((s.local?'P'+(i+1)+' ':'')+score,x,y-.919,2.631,Math.max(.732,16/f.unit),shot.points?mint:coral,true)
    })
  }
}
function kernels(panel,n,k){
  const {T,group,build,glow,white,tau}=k
  const ring=new T.TorusGeometry(1,.089,8,64)
  const cabinet=group(panel)
  const drum=group(cabinet,0,.675,0)
  build(drum,({box,ball,add})=>{
    box(0x782839,0,-.136,-1.451,10.814,4.826,1.053)
    box(0xe04038,0,-.084,-1.293,10.631,4.702,1.093)
    for(const side of sides){
      box(0x561b3b,side*3.803,.135,-.684,2.996,3.514,.282)
      box(0x2f1937,side*3.803,.174,-.517,2.808,3.348,.212)
      for(let j=0;j<4;j++)ball(sun,side*(3.134+j*.586),1.963,-.449,.138)
    }
    for(let j=0;j<19;j++)box(j%2?white:coral,row(j,19,.538),-2.016,-.588,.578,.768,.297)
    ball(ink,0,0,-1.449,2.801,2.801,.949)
    add(ring,0xfc6339,0,0,-.484,2.617,2.617,3.01)
    add(ring,sun,0,0,-.373,2.416,2.416,1.866)
    ball(0x1c2452,0,0,-.451,2.345,2.345,.522)
    for(let j=0;j<20;j++){
      const a=tau*j/20
      ball(cream,2.626*Math.sin(a),2.626*Math.cos(a),-.164,.079)
    }
    // The scoop is a striped paper tub with a raised heap of popcorn.
    const cup=new T.CylinderGeometry(.956,.707,1.223,16)
    add(cup,0x1ebcda,-3.918,-.124,.028,1,1,1,.176)
    for(let j=-2;j<=2;j++)box(white,-3.918+j*.324,-.111,.92-.065*j*j,.153,1.199,.075,.363,0,-.068*j)
    for(let j=0;j<7;j++){
      const x=-3.918+row(j%4,4,.411)+(j>=4?.2:0)
      const y=.49+(j>=4?.322:0)
      ball(j%2?cream:0xffdf8c,x,y,.41,.358)
      ball(white,x+.096,y+.111,.544,.231)
    }
  })
  const flame=build(drum,({ball,add})=>{
    for(const side of sides)ball(0xff4822,.379*side,.124,0,.48,.86,.356,-.39*side)
    ball(0xff6223,0,.286,0,.611,1.022,.389,-.228)
    add(new T.ConeGeometry(.456,1.158,9),0xff6821,.058,1.084,0,1,1,1,.12,-.161,.48)
    ball(sun,0,-.058,.317,.568,.69,.224)
    ball(cream,.083,-.228,.519,.303,.453,.184,.193)
  },glow)
  flame.position.set(3.946,0,0)
  const glass=new T.MeshStandardMaterial({color:0x7fdcff,transparent:true,opacity:.105,depthWrite:false,roughness:.24})
  build(drum,({ball})=>ball(white,0,0,.031,2.42,2.42,1.261),glass)
  const golden=build(drum,({ball})=>{
    ball(0xffad14,0,0,0,.512,.573,.466)
    ball(sun,0,.088,.104,.468,.491,.404)
    ball(cream,-.156,.324,.459,.091)
    for(const side of sides)ball(ink,.153*side,.026,.484,.057,.091,.058)
    ball(0x943529,0,-.157,.486,.098,.056,.034)
  })
  const burnt=build(drum,({add,box})=>{
    const coal=new T.DodecahedronGeometry(.556)
    add(coal,0x983c36,0,0,0,1.078,1.078,1)
    add(coal,0x24192c,0,0,.121,1,1,1)
    for(const side of sides)box(coral,0,.015,.611,.157,.667,.106,0,0,side*.785)
  })
  const corn=list(6,j=>{
    const item=group(drum)
    const good=j?golden.clone():golden,bad=j?burnt.clone():burnt
    item.add(good,bad)
    const outline=build(item,({add})=>add(ring,white,0,0,.643,.71,.71,1),glow)
    return {item,good,bad,outline}
  })
  const scoop=tag(cabinet,k), roast=tag(cabinet,k), odds=tag(cabinet,k), next=tag(cabinet,k)
  return (e,s,seat,f)=>{
    cabinet.position.y=Math.min(.946,Math.max(.188,5.056+f.floor))
    const reveal=e.phase==='reveal', popped=e.draw<e.safe
    const h=Math.max(.752,Math.min(.984,17/f.unit))
    const outer=Math.min(3.219,3.74*h)
    scoop('Scoop +1',-3.978,-.637,outer,h,ice)
    roast(reveal&&!popped?'Roast 0':'Roast +3',3.978,-.637,outer,h,0xffaa52)
    odds(reveal?popped?'Pop!':'Burn!':e.safe+'/6',0,.675,1.976,h*1.09,reveal&&!popped?coral:sun,true)
    next(e.wave===6?'Last bowl':'Next '+e.next+'/6',0,-2.486,4.159,h,e.next<e.safe?coral:e.next>e.safe?mint:cream)
    flame.scale.y=.942+.113*Math.sin(e.time*17)
    corn.forEach(({item,good,bad,outline},j)=>{
      const t=Math.min(e.age,1.5)
      const a=tau*(j/6+.4*t-.116*t*t)
      const hit=e.draw===j
      good.visible=j<e.safe
      bad.visible=!good.visible
      outline.visible=hit
      item.position.set(Math.sin(a)*1.664,Math.cos(a)*1.664,.288+.128*Math.cos(a))
      item.rotation.z=.348*Math.sin(j+5*t)
      item.scale.setScalar(hit?1.192+.136*Math.sin(17*tau*(e.age-1.5)/6):1)
    })
  }
}
