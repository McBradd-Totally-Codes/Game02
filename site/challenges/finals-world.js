// Finals are four independent toy stages. Only the radio and mail run use
// camera-facing shelves. The two movement games keep the exact floor plane.
const ink=0x101c40, gold=0xffce30, mint=0x51ffc1, red=0xff526b, sky=0x66e5ff
const sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const local=(s,i,seat)=>s.local?i<2:i===seat
const clamp=n=>Math.min(1,Math.max(0,n))
const row=(i,n,step)=>(i-(n-1)/2)*step

export function props(root,id,seats,kit){
  return {lodestone,crackle,molt,springtail}[id](root,seats,kit)
}

function face(o,f,x,y,z=0){
  o.position.set(x,y*f.lift+z*f.pitch,z*f.lift-y*f.pitch)
  o.rotation.x=-Math.asin(f.pitch)
}

function pose(f,i,x,y,z,scale){
  f.pilots[i]={x,y:y*f.lift+z*f.pitch,z:z*f.lift-y*f.pitch,scale,noMarker:true}
}

function plate(T,outline,depth=.1,bevel=.025){
  const shape=new T.Shape()
  outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2})
}

// Numbered sockets stay legible when the camera pulls back. Draw each
// label once per value and let releaseEvent reclaim its texture.
function badge(root,T){
  const canvas=document.createElement('canvas')
  canvas.width=384
  canvas.height=80
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,depthTest:false}))
  root.add(sprite)
  let last
  return (f,text,x,y,h,tint,mine=false)=>{
    sprite.visible=!!text
    if(!text)return
    const key=[text,tint,mine].join()
    const width=80*(.57*text.length+.52)
    if(last!==key){
      last=key
      const color='#'+tint.toString(16).padStart(6,'0')
      map.repeat.x=width/384
      c.clearRect(0,0,384,80)
      c.lineWidth=6
      c.fillStyle=mine?color:'#101c40'
      c.strokeStyle=mine?'white':color
      c.beginPath()
      c.roundRect(4,4,width-8,72,32)
      c.fill()
      c.stroke()
      c.font='1000 54px system-ui'
      c.textAlign='center'
      c.fillStyle=mine?'#101c40':'white'
      c.fillText(text,width/2,59,width-16)
      map.needsUpdate=true
    }
    face(sprite,f,x,y)
    sprite.scale.set(width*h/80,h,1)
    sprite.renderOrder=mine?25:18
  }
}

// Lift the turns of a torus along its axis to make an extensible coil.
function spring(T,tau){
  const geo=new T.TorusGeometry(.188,.064,7,96,6*tau)
  const {position,uv}=geo.attributes
  for(let i=0;i<position.count;i++)position.setZ(i,position.getZ(i)+uv.getX(i))
  geo.computeVertexNormals()
  return geo
}

function ore(root,r,drop,{T,build,group,tau,white,glow}){
  // Each band has gaps all the way through it. Shards release in three
  // staggered groups so the safe edge stays distinct during the fall.
  const n=Math.round(4*r),a=Math.PI/n-.009
  const edge=(r,sign)=>list(6,i=>{
    const t=sign*a*(i/2.5-1)
    return [r*Math.sin(t),r*Math.cos(t)]
  })
  const shard=plate(T,[...edge(r-.036,1),...edge(r-.967,-1)],.43,.021)
  const layers=list(3,j=>{
    const layer=group(root)
    build(layer,({add,box,ball})=>{
      for(let i=j;i<n;i+=3){
        const b=tau*i/n, sn=Math.sin(b),cs=Math.cos(b)
        add(shard,i%2?0x37629a:0x305585,0,-.47,0,1,1,1,-Math.PI/2,b+Math.PI)
        box(ink,(r-.25)*sn,.005,(r-.25)*cs,.76,.038,.18,0,b)
        ball(0x82a3c5,(r-.72)*sn,-.038,(r-.72)*cs,.088)
      }
    })
    const stripe=build(layer,({box})=>{
      for(let i=j;i<n;i+=3){
        const b=tau*i/n
        box(white,(r-.25)*Math.sin(b),.03,(r-.25)*Math.cos(b),.665,.045,.105,0,b)
      }
    },glow.clone())
    return {layer,stripe}
  })
  return (s,e)=>{
    const gone=s.radius<r-.1
    const warn=!gone&&e.time>drop-1.25
    layers.forEach(({layer,stripe},j)=>{
      const fall=gone?clamp((e.time-drop)*1.95+j*.085):0
      layer.visible=fall<1
      layer.position.y=-fall*fall*5
      layer.rotation.y=fall*.3*(j-1)
      layer.scale.setScalar(1+.15*fall)
      stripe.material.color.setHex(warn?red:s.radius<r+.1?gold:0x5994c3)
      stripe.scale.y=warn?2+Math.sin(e.time*15):1
    })
  }
}

function lodestone(root,n,k){
  const {T,group,build,white,hue,glow,tau}=k
  const bands=[6,9,12].map((drop,i)=>ore(root,5.4-i,drop,k))
  const magnet=new T.TorusGeometry(.56,.196,8,24,Math.PI)
  build(root,({add,ring,disk,box})=>{
    disk(ink,0,-.47,0,2.4,.88)
    disk(0x315585,0,-.104,0,2.385,.192)
    ring(0x6693cf,0,-.05,0,2.325,.07)
    ring(ink,0,-.31,0,2.397,.15)
    disk(0x1d3963,0,0,0,1.396,.014)
    add(magnet,red,0,-.055,0,1,1,.46,-Math.PI/2)
    for(const side of sides){
      box(side===1?sky:red,side*.56,.003,.266,.4,.047,.54)
      box(white,side*.56,.009,.689,.4,.043,.25)
    }
  })
  const boots=build(root,({ring,box})=>{
    ring(mint,0,.043,0,3.25,.078)
    for(let i=0;i<16;i++){
      const b=tau*i/16
      for(const side of sides)box(mint,2.83*Math.sin(b+side*.036),.035,
        2.83*Math.cos(b+side*.036),.135,.073,.35,0,b+side*.8)
    }
  },glow)
  const coil=spring(T,tau)
  const wires=list(Math.floor(n/2),()=>{
    const wire=group(root)
    const helix=build(wire,({add})=>add(coil,white,0,0,0,1,1,1),glow.clone())
    const line=build(wire,({box})=>box(ink,0,0,.5,.212,.212,1))
    return {wire,helix,line}
  })
  const pilots=hue.slice(0,n).map(color=>{
    const lock=build(root,({ring})=>ring(white,0,.085,0,.398,.078),glow.clone())
    const spark=build(root,({box})=>{
      for(let i=0;i<7;i++){
        const a=tau*i/7
        box(i%2?gold:white,.64*Math.cos(a),.64*Math.sin(a),0,.425,.095,.14,0,0,a)
      }
    },glow)
    const aim=build(root,({box})=>{
      for(const side of sides){
        box(color,side*.642,0,.003,.135,.738,.151)
        for(const j of sides)box(color,side*.531,j*.369,.003,.34,.15,.151)
      }
    },glow)
    const pointer=group(root)
    build(pointer,({box})=>{
      for(const side of sides)box(color,side*.098,.14,.727,.117,.131,.352,0,-side*.77)
    },glow)
    return {lock,spark,aim,pointer}
  })
  return (s,t,seat,f)=>{
    const e=s.event
    boots.visible=e.phase==='boots'
    bands.forEach(fn=>fn(s,e))
    let links=0
    s.players.forEach((p,i)=>{
      const {lock,spark,aim,pointer}=pilots[i]
      const mine=local(s,i,seat),r=mine?.715:.547
      f.pilots[i]={x:p.x,y:.075,z:p.z,scale:r,hidden:!!p.out}
      lock.visible=!p.out&&!!p.armed
      lock.position.set(p.x,0,p.z)
      lock.material.color.setHex(p.partner>=0?gold:p.cooldown?red:p.links?mint:hue[i])
      spark.visible=!p.out&&p.spark>0
      face(spark,f,p.x,.59*f.lift-p.z*f.pitch,5)
      spark.scale.setScalar(1+p.spark*2)
      pointer.visible=mine&&!p.out&&p.partner<0&&!p.cooldown&&e.phase!=='reveal'
      pointer.position.set(p.x,0,p.z)
      pointer.rotation.y=p.angle
      const target=s.players[p.target]
      aim.visible=pointer.visible&&e.phase==='play'&&!!target&&!target.out
      if(aim.visible){
        face(aim,f,target.x,.65*f.lift-target.z*f.pitch,8)
        aim.scale.setScalar((s.local&&i===1?1.17:1)+.058*Math.sin(t*9))
      }
      if(p.partner>i&&!p.out){
        const q=s.players[p.partner]
        const {wire,helix,line}=wires[links++]
        const x=q.x-p.x,z=q.z-p.z,dt=p.snap-e.time
        wire.position.set(p.x,.432,p.z)
        wire.rotation.y=Math.atan2(x,z)
        helix.scale.z=line.scale.z=Math.hypot(x,z)
        helix.rotation.z=dt*16
        helix.material.color.setHex(dt<.27?red:gold)
      }
    })
    wires.forEach(({wire},i)=>wire.visible=i<links)
  }
}

// Silence has no time-dependent tells. The fin, rays, eyes and dial all
// switch together on the public token, including on a guest's first frame.
function crackle(root,n,{T,group,build,white,glow,hue,tau}){
  const radio=group(root),body=group(radio)
  body.rotation.x=.153
  const rim=new T.TorusGeometry(1,.089,7,44)
  build(body,({box,ball,add})=>{
    box(ink,0,.055,-.47,7.18,3.52,1.67)
    box(0xec573b,0,.1,-.12,7.07,3.39,1.83)
    box(0xff982a,0,.057,.25,7,3.218,1.52)
    box(ink,0,.319,1,3.68,1.83,.43)
    box(0x263a60,0,.329,1.105,3.41,1.63,.316)
    box(ink,0,-.99,1,3.361,.346,.206)
    for(let j=-8;j<=8;j++)box(white,j*.182,-.935,1.136,.04,j%4?.118:.211,.042)
    box(red,0,-.98,1.196,.111,.413,.11)
    for(const side of sides){
      const x=side*2.547
      box(ink,x,-1.686,0,.828,.495,.796)
      box(ink,x,1.766,-.123,.834,.286,.64)
      box(white,x,1.964,-.123,.637,.273,.488)
      ball(ink,x,.389,1,.691,.691,.218)
      add(rim,white,x,.389,1.111,.603,.603,1)
      ball(0x3c5686,x,.389,1.132,.503,.503,.186)
      ball(ink,x,.389,1.259,.317,.317,.161)
      for(let j=-1;j<=1;j++)box(ink,x,-.816+j*.272,1,.886,.138,.176)
      box(ink,side*1.364,1.646,0,.431,.548,.54)
    }
    box(ink,0,1.816,0,3.031,.273,.591)
  })
  const off=build(body,({box,ball})=>{
    for(const side of sides)box(sky,.698*side,.434,1.28,.586,.138,.088)
    ball(sky,0,.136,1.29,.097)
  },glow)
  const on=build(body,({box,ball})=>{
    box(mint,0,.33,1.29,3.343,1.584,.125)
    for(const side of sides){
      ball(ink,.688*side,.485,1.414,.163,.294,.066)
      ball(white,.688*side-.039,.575,1.471,.061)
      ball(red,side*1.088,.128,1.44,.182,.085,.066)
    }
    ball(ink,0,.186,1.408,.251,.191,.054)
    ball(red,0,.119,1.45,.15,.085,.035)
  },glow)
  const fin=group(radio,0,2.836,.43)
  const bolt=plate(T,[[-.194,1.218],[.837,1.218],[.226,.268],[.874,.268],[-.551,-1.193],
    [-.282,-.174],[-.878,-.174]],.196,.049)
  build(fin,({add})=>{
    add(bolt,ink,0,0,-.18,1.217,1.167,1)
    add(bolt,0xff8c0b,0,0,0,1.101,1.046,1)
    add(bolt,gold,0,0,.152,1,1,1)
  },glow)
  const arcs=build(radio,({add,box})=>{
    for(const side of sides){
      for(let j=0;j<3;j++){
        const r=1.049+j*.424
        const wave=new T.TorusGeometry(r,.119,7,18,1.22)
        add(wave,j%2?white:gold,2.867*side,.211,.655,1,1,1,0,0,(side<0?Math.PI:0)-.61)
        box(white,side*(1.431+.471*j),3.809-.513*j,.33,.153,.621,.179,0,0,-side*(.517+j*.43))
      }
    }
  },glow)
  const crew=hue.slice(0,n).map(color=>{
    const base=group(root)
    build(base,({box})=>{
      box(ink,0,-.051,-.027,1.686,.558,.773)
      box(color,0,.02,.12,1.67,.296,.801)
      box(ink,0,.028,.217,1.472,.306,.786)
    })
    const antenna=build(base,({box,ball})=>{
      box(ink,0,.71,0,.132,1.421,.115)
      ball(color,0,1.436,0,.151)
    })
    const hit=build(base,({box})=>{
      box(mint,-.129,-.063,0,.484,.18,.173,0,0,-.81)
      box(mint,.17,.032,0,.73,.186,.182,0,0,.922)
    },glow)
    const cross=build(base,({box})=>{
      for(const side of sides)box(red,0,0,0,.924,.221,.206,0,0,side*.785)
    },glow)
    const wrench=build(base,({add,box})=>{
      add(new T.TorusGeometry(.342,.148,6,24,4.562),gold,0,.376,0,1,1,1,0,0,2.43)
      box(gold,0,-.376,0,.261,.879,.222)
      add(rim,gold,0,-.794,0,.156,.156,1)
    })
    wrench.rotation.z=-.51
    wrench.scale.setScalar(.722)
    return {base,antenna,hit,cross,wrench,label:badge(root,T)}
  })
  return (s,t,seat,f)=>{
    const e=s.event
    const live=!!e.token
    face(radio,f,0,Math.min(1.117,f.ceiling-4.296))
    off.visible=!live
    fin.visible=on.visible=arcs.visible=live
    fin.rotation.z=live?.079*Math.sin(18*t):0
    const step=Math.min(2.344,11.496/n)
    const y=Math.max(f.floor+.528,-3.931)
    const r=Math.min(1.2,step*.554)
    const h=Math.max(.664,Math.min(.98,16/f.unit))
    s.players.forEach((p,i)=>{
      const {base,antenna,hit,cross,wrench,label}=crew[i]
      const x=row(i,n,step),mine=local(s,i,seat)
      face(base,f,x,y+.29,4)
      base.scale.setScalar(r)
      pose(f,i,x,y+.29+r*.16,4.324,r*.778)
      antenna.position.set(.55,.141,-.245)
      antenna.rotation.z=p.claim===-1?1.608:-.1
      wrench.visible=p.wrench||(!live&&p.claim===-2&&e.previous.includes(i))
      hit.visible=!wrench.visible&&p.claim>=0
      cross.visible=!wrench.visible&&p.claim===-1
      for(const icon of [wrench,hit,cross])icon.position.set(0,2.134,1.236)
      label(f,mine?s.local?'P'+(i+1):'YOU':String(i+1),x,y,h,hue[i],mine)
    })
  }
}

// One set of cast symbols is shared between the lanterns and the clasp.
// Their silhouettes and relief remain different even without color.
function emblems(root,{T,group,build,white}){
  const symbols=list(3,()=>group(root))
  const arc=new T.TorusGeometry(.548,.107,7,26,2.518)
  build(symbols[0],({add,ball})=>{
    const coil=new T.TorusGeometry(1,.093,7,66,10.788)
    const {position,uv}=coil.attributes
    for(let i=0;i<position.count;i++){
      const angle=10.788*uv.getX(i),r=.902-.494*uv.getX(i)
      position.setXY(i,position.getX(i)-r*Math.cos(angle),position.getY(i)-r*Math.sin(angle))
    }
    add(coil,0x8effdc,.014,.037,.124,1,1,1,0,0,-.712)
    ball(white,.101,-.043,.125,.086)
  })
  build(symbols[1],({ball})=>{
    for(let j=-2;j<=2;j++){
      const a=j*.551
      ball(j%2?0xff8c12:gold,.319*Math.sin(a),.52*Math.cos(a)-.371,.134,
        .137,.451,.122,-a)
    }
    ball(white,0,-.364,.174,.254,.122,.145)
  })
  build(symbols[2],({add,ball})=>{
    add(arc,0xff669d,0,.084,.119,1,1,1,0,0,3.457)
    ball(0xffe4f3,0,.124,.171,.384,.384,.344)
    ball(white,-.117,.243,.463,.09)
  })
  return symbols
}

function molt(root,n,k){
  const {T,group,build,glow,tau,white,hue}=k
  const palette=[mint,gold,0xff83ba]
  const shell=group(root),diadem=new T.TorusGeometry(.681,.224,7,26,Math.PI)
  build(root,({disk,ring,ball,box})=>{
    disk(ink,0,-.547,0,4.978,.793)
    disk(0x14639c,0,-.317,0,4.971,.527)
    disk(0x268abc,0,-.088,0,4.873,.16)
    ring(0x74f7e6,0,-.022,0,4.833,.062)
    for(let j=0;j<32;j++){
      const a=tau*j/32
      ball(0x42c8de,4.92*Math.sin(a),-.197,4.92*Math.cos(a),.472,.176,.406)
      if(j%8!==3&&j%8!==5)continue
      const x=5.063*Math.sin(a),z=5.063*Math.cos(a)
      for(let i=-1;i<=1;i++)ball(i?0xff8278:0xff6255,x+i*.222,.032,z,.113,i?.326:.492,.103,-i*.42)
    }
    for(let j=0;j<21;j++){
      const a=j*5.67,r=2.37+Math.sin(j*7.84)*1.45
      box(0x45abcd,r*Math.sin(a),-.016,r*Math.cos(a),.614,.052,.101)
    }
  })
  const ring=new T.TorusGeometry(.785,.077,8,40)
  build(shell,({add,ball})=>{
    for(let j=-3;j<=3;j++){
      const a=j*.52
      ball(j%2?0xd68a71:0xffc085,.606*Math.sin(a),.658*Math.cos(a)-.217,-.23,.251,.711,.181,-a)
    }
    ball(ink,0,0,0,.846,.846,.242)
    add(ring,white,0,0,.108,1,1,1)
  })
  const symbols=emblems(root,k)
  const lamps=list(3,()=>{
    const sign=shell.clone()
    root.add(sign)
    const faces=symbols.map(icon=>{
      const copy=icon.clone()
      copy.position.z=.19
      sign.add(copy)
      return copy
    })
    const pad=group(root)
    build(pad,({disk,ring,ball})=>{
      disk(ink,0,.01,0,1.388,.075)
      disk(0x19597f,0,.055,0,1.218,.041)
      ring(ink,0,.059,0,1.144,.048)
      for(let j=0;j<14;j++){
        const a=j*tau/14
        ball(white,1.392*Math.sin(a),.035,1.392*Math.cos(a),.085)
      }
    })
    const border=build(pad,({ring})=>ring(white,0,.086,0,1.28,.098),glow.clone())
    const swell=build(pad,({ring})=>ring(white,0,.18,0,1.29,.077),glow.clone())
    return {sign,pad,border,swell,faces}
  })
  root.remove(shell)
  const watch=group(root)
  const latch=build(watch,({add,box})=>{
    add(diadem,gold,0,.516,-.2,1,1,1)
    for(const side of sides)box(gold,side*.681,.174,-.205,.451,.701,.315)
  })
  const dial=build(watch,({box,add,ball})=>{
    box(ink,0,0,-.328,2.237,1.706,.466)
    ball(ink,0,0,-.152,.974,.974,.24)
    add(ring,white,0,0,.081,1.064,1.064,1)
    for(const side of sides)box(gold,side*.959,0,-.094,.246,1.393,.294)
  })
  const glass=dial.material.clone()
  glass.transparent=true
  glass.opacity=.46
  glass.depthWrite=false
  const solid=dial.material
  const ghost=dial.clone()
  ghost.material=glass
  watch.add(ghost)
  for(const shape of symbols)watch.add(shape)
  const hooks=hue.slice(0,n).map(color=>{
    const hook=build(root,({ring,ball,box})=>{
      ring(color,0,.093,0,.437,.091)
      for(const side of sides){
        box(ink,side*.508,.227,0,.161,.315,.331)
        ball(gold,side*.517,.411,0,.122)
      }
    })
    return hook
  })
  return (s,t,seat,f)=>{
    const e=s.event,open=e.phase==='preview'
    const y=Math.max(f.floor+1.076,-3.678)
    face(watch,f,0,y,5)
    latch.position.set(open?-.42:0,open?.482:0,0)
    latch.rotation.z=open?.536:0
    ghost.visible=open
    dial.visible=!open
    symbols.forEach((m,j)=>{
      m.visible=j===e.emblem
      m.children[0].material=open?glass:solid
    })
    f.labels.push({center:0,level:y+.216,w:2.208,h:2.5})
    e.shells.forEach(({x,z,emblem},j)=>{
      const {sign,pad,border,swell,faces}=lamps[j]
      const u=x*1.61,v=x?-.006:Math.min(f.ceiling-1.186,4.224)
      face(sign,f,u,v,4)
      f.labels.push({center:u,level:v,w:1.98,h:1.934})
      faces.forEach((m,i)=>m.visible=i===emblem)
      pad.position.set(x,0,z)
      pad.scale.setScalar(e.radius/1.28)
      border.material.color.setHex(palette[emblem])
      const anchored=s.players.some((p,i)=>local(s,i,seat)&&p.anchor===j&&!p.out)
      const hit=e.phase==='strike'||e.phase==='reveal'
      swell.visible=anchored||hit
      swell.material.color.setHex(hit?emblem===e.emblem?mint:red:white)
      swell.scale.setScalar(1.11+.051*Math.sin(t*12))
    })
    s.players.forEach((p,i)=>{
      const mine=local(s,i,seat),anchor=p.anchor>=0
      // Directional snapping can put the whole crew in one spot. Fan out
      // the smaller visitors behind the local pilot, inside their own pad.
      const split=s.local?k.courtOffset(s,i):0
      const shell=e.shells[p.near]
      const angle=(i-seat)*tau/n
      const center=!p.x&&!p.z
      const spread=mine||(!center&&!shell)?0:center?1.03:.755
      const x=spread?(shell?.x??0)+Math.sin(angle)*spread:p.x+split
      const z=spread?(shell?.z??0)-Math.cos(angle)*spread:p.z
      f.pilots[i]={x,y:.089,z,scale:mine?.672:n>5?.399:.473,hidden:!!p.out}
      hooks[i].visible=!p.out&&anchor
      hooks[i].position.set(x,.061,z)
      hooks[i].scale.setScalar(mine?1:.609)
    })
  }
}

function courier(root,{group,build,white}){
  const bug=group(root)
  const wings=sides.map(side=>{
    const wing=build(bug,({ball})=>{
      ball(0x8aeaff,-.64,0,0,.674,.198,.134)
      ball(white,-.79,.066,.074,.332,.066,.074)
    })
    wing.position.set(-.341,.342,side*.164)
    return wing
  })
  const legs=sides.map(side=>{
    const leg=build(bug,({ball,box})=>{
      for(let j=0;j<3;j++){
        box(ink,-.306+j*.357,-.11,0,.122,.417,.141,0,0,-.44)
        ball(gold,-.238+j*.357,-.269,.053,.162,.084,.126)
      }
    })
    leg.position.set(0,.246,.323*side)
    return leg
  })
  build(bug,({ball,box})=>{
    ball(0x5e204d,-.153,.436,0,.796,.389,.532)
    ball(0xf86543,-.271,.502,0,.725,.364,.554)
    for(let j=0;j<3;j++)ball(ink,-.722+.301*j,.473,.478,.088)
    ball(0x1b6652,.542,.542,0,.497,.494,.508)
    ball(0x8dea41,.563,.606,.088,.49,.448,.496)
    for(const side of sides){
      ball(white,.624+side*.191,.684,.507,.173,.188,.097)
      ball(ink,.673+side*.191,.683,.586,.098,.143,.057)
      ball(white,.671+side*.191,.743,.626,.041)
      box(ink,.737+side*.182,1.126,.072,.057,.38,.071,0,0,-.229*side)
      ball(gold,.737+side*.228,1.321,.072,.104)
    }
    ball(ink,.64,.422,.564,.126,.056,.049)
  })
  const letter=build(bug,({box})=>{
    box(0x593657,0,0,0,.826,.603,.196)
    box(white,0,0,.086,.753,.547,.095)
    for(const side of sides)box(0xc07953,.17*side,.1,.16,.439,.061,.046,0,0,side*.65)
    box(red,0,-.041,.176,.143,.164,.064,0,0,.785)
  })
  letter.position.set(-.502,.43,.59)
  return {bug,legs,wings,letter}
}

function leafModel(root,{T,build,group,white}){
  const leaf=group(root)
  const blade=new T.SphereGeometry(1,24,12)
  const attr=blade.attributes.position
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i)
    attr.setY(i,.173*attr.getY(i)+.293*x*x*x*x)
    attr.setZ(i,attr.getZ(i)*(1-.226*x))
  }
  blade.computeVertexNormals()
  build(leaf,({add,box,ball})=>{
    add(blade,0x11705c,0,-.361,0,1,1,.989)
    add(blade,0x63cd46,0,-.19,0,.992,1,.996)
    box(0xb3f557,0,-.014,.028,1.654,.094,.066)
    for(const side of sides)for(let j=-1;j<=1;j++){
      box(0x94e94b,.182+.378*j,-.045,.318*side,.056,.057,.702,0,.566*side)
    }
    ball(0x33baff,-.644,.032,-.38,.126,.155,.126)
    ball(white,-.677,.116,-.296,.054)
    ball(0x36d1ff,-.386,.03,-.543,.074)
    box(0x49b85d,.909,.159,0,.264,.126,.135,0,0,.577)
  })
  leaf.rotation.x=.508
  return leaf
}

function mailLane(root,k,model){
  const {T,group,build,glow,white,hue}=k
  const lane=group(root),name=badge(root,T)
  const {bug,legs,wings,letter}=courier(lane,k)
  const mail=build(lane,({box,ball})=>{
    box(ink,0,.651,0,.171,1.37,.193)
    box(0x2b86e2,0,1.304,0,1.074,.981,.686)
    ball(0x2b86e2,0,1.588,0,.542,.432,.344)
    box(ink,0,1.469,.361,.722,.195,.092)
    box(white,.513,1.755,.172,.103,1.116,.105)
    box(red,.721,2.171,.184,.522,.376,.107)
  })
  const pads=list(4,()=>{
    const leaf=model.clone()
    lane.add(leaf)
    return {leaf,label:badge(root,T)}
  })
  const shadows=sides.map(side=>{
    const stamp=group(lane)
    stamp.rotation.x=.52
    const patch=build(stamp,({disk,box})=>{
      if(side<0)disk(ink,0,0,0,.371,.08)
      else box(ink,0,0,0,.604,.077,.604,0,.785)
    })
    const ring=build(stamp,({ring,box})=>{
      if(side<0)ring(white,0,.059,0,.338,.061)
      else for(const j of sides)for(const a of sides){
        box(white,.203*j,.058,.203*a,.12,.124,.604,0,-a*j*.785)
      }
    },glow.clone())
    return {stamp,patch,ring}
  })
  const shade=build(lane,({ball})=>ball(ink,0,0,0,.553,.063,.296))
  const progressBar=postmarks(lane,k)
  // Scroll with a successful landing. A miss plays to the wrong shadow
  // then rebounds to the original leaf for the entire recovery interval.
  return (s,p,i,f,t,y,r)=>{
    const {gaps,time}=s.event
    const j=p.leaf, gap=gaps[j],done=j===6
    const flying=p.jump>=0,miss=p.recover>time
    const choice=miss?p.lastJump:p.jump
    const hit=flying&&(gap===2||choice===gap)
    const progress=flying?clamp((time-p.takeoff)/(p.land-p.takeoff)):0
    const hop=miss?clamp((p.recover-time)/.9):progress
    const slide=hit?progress*progress*(3-2*progress):0
    // Even two consecutive long hops and their labels fit inside 12 units.
    const lengths=[2.981,4.203,3.592]
    const x0=-4.088
    const shift=slide*(lengths[gap]||0)
    const start=x0-shift
    const center=l=>lengths[gaps[l]]||0
    const rise=l=>.086*Math.sin(t*3.41+l*1.72)
    // Two adjacent Float labels are 2.981 units apart at their closest.
    const h=Math.min(.846,Math.max(.733,16/f.unit))
    const z=2
    face(lane,f,0,y,z)
    const next=j+Number(hit)
    let x=start
    mail.visible=false
    pads.forEach(({leaf,label},a)=>{
      const index=j+a
      const visible=index<=6&&(a<3||slide>.42)
      leaf.visible=visible
      if(a)x+=center(index-1)
      const wide=gaps[index-1]===2
      leaf.position.set(x,rise(index),0)
      leaf.scale.x=wide?1.466:1.033
      if(visible&&index===6){
        mail.visible=true
        mail.position.set(x+.632,rise(index),-.543)
      }
      const show=visible&&index>next&&x<4.596&&index<=next+2
      const selected=index===next+1&&p.queued>=0
      const text=['Float','Kick','Both'][gaps[index-1]]
      const tint=selected?gold:index===next+1?mint:sky
      label(f,show?text:'',x,y-.747-h*.5,h,tint,selected)
    })
    const origin=hit?start+center(j):start
    shadows.forEach(({stamp,patch,ring},a)=>{
      const valid=gaps[next]===a||gaps[next]===2
      stamp.visible=next<6
      stamp.position.set(origin+lengths[a],rise(next+1)+.062,0)
      patch.visible=valid
      ring.material.color.setHex(p.queued===a?gold:valid?white:0x8798b7)
      stamp.scale.setScalar(p.queued===a?1.346:1)
    })
    const bx=start+(lengths[choice]||0)*hop-(done?.384:0)
    const height=miss?-.572*Math.sin(Math.PI*hop):r*(choice?1.361:1.89)*4*hop*(1-hop)
    const by=height+rise(j)*(1-hop)+rise(j+1)*hop
    bug.position.set(bx,by,.174)
    bug.scale.setScalar(r)
    bug.rotation.z=miss?-hop*6.283:flying?.216*Math.cos(Math.PI*hop):0
    wings.forEach((m,b)=>m.rotation.z=(-.51-.187*b)+(flying?.41:.061)*Math.sin(32*t))
    legs.forEach((m,b)=>{
      m.rotation.x=flying?-sides[b]*.781:0
      m.rotation.z=flying?-.13:.112*Math.sin(t*14+b*Math.PI)
    })
    letter.visible=!done
    shade.position.set(bx,by-height-.054,.091)
    shade.scale.setScalar(r*(1-.193*height))
    pose(f,i,bx-.169*r,y+by+.825*r,z+.204,.84*r)
    const title=s.local?'P'+(i+1):'YOU'
    name(f,done?'+'+p.score:miss?'Miss':title,x0,y-.747-h*.5,h,done?gold:miss?red:hue[i],true)
    progressBar(x0,-.515,1,j)
  }
}

function postmarks(root,{build,group,glow,white}){
  const strip=group(root)
  build(strip,({box})=>box(ink,0,0,0,2.591,.413,.141))
  const dots=list(6,j=>build(strip,({ball})=>ball(white,row(j,6,.411),0,.086,.135,.135,.086),glow.clone()))
  return (x,y,r,leaf)=>{
    strip.position.set(x,y,1.151)
    strip.scale.setScalar(r)
    dots.forEach((dot,b)=>dot.material.color.setHex(leaf>b?gold:0x455880))
  }
}

function springtail(root,n,k){
  const model=leafModel(root,k)
  const lanes=list(2,()=>{
    const shelf=k.group(root)
    return {shelf,run:mailLane(shelf,k,model)}
  })
  const standings=k.group(root)
  const racers=k.group(standings)
  const rivals=list(n-1,()=>{
    const leaf=model.clone()
    racers.add(leaf)
    return {leaf,mark:postmarks(racers,k),label:badge(standings,k.T)}
  })
  root.remove(model)
  return (s,t,seat,f)=>{
    lanes[1].shelf.visible=s.local
    standings.visible=!s.local
    const step=Math.min(3.358,11.745/(n-1))
    const level=Math.min(f.ceiling-2.302,3.131)
    const size=Math.min(1,step*.35)
    face(racers,f,0,level,2)
    let count=0
    s.players.forEach((p,i)=>{
      if(!local(s,i,seat)){
        if(s.local){
          f.pilots[i]={hidden:true}
          return
        }
        const {leaf,mark,label}=rivals[count]
        const x=row(count++,n-1,step)
        const jump=p.jump<0?0:clamp((s.event.time-p.takeoff)/(p.land-p.takeoff))
        leaf.position.set(x,.11,0)
        leaf.scale.setScalar(size*.962)
        mark(x,-.195,size,p.leaf)
        pose(f,i,x,level+.155+size*.42*Math.sin(Math.PI*jump),2.2,size*.829)
        label(f,String(i+1),x,level-.714,.681,p.finish>=0?gold:k.hue[i])
        return
      }
      const r=s.local?.682:1.072
      const y=s.local?1.706-4.276*i:-2.145
      lanes[s.local?i:0].run(s,p,i,f,t,y,r)
    })
  }
}
