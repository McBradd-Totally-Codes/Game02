// The four instruments are modelled in a common bench frame. +Y points to
// the top of the display and +Z toward the lens. Pilots use the world rig.
import { river, centerRadius, closeRadius, unpackTrace, inChannel, spouts, rim } from './trials.js'
import { bay } from './tremors-world.js'

const ink=0x112142, steel=0x284979, bone=0xfff5d2, gold=0xffce32, copper=0xf68039
const mint=0x54ffb4, ice=0x53eaff, red=0xff5260, coral=0xff8065, pink=0xff82cd
const tau=Math.PI*2, sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
const clamp=v=>Math.max(0,Math.min(1,v))
const tint=i=>i?coral:ice

export function props(root,id,seats,k){
  const [instrument,w,h]={
    inlay:[inlay,10.6,9.14],caliper:[caliper,12.45,9.04],
    whisker:[whisker,11.5,8.75],spritz:[spritz,10,9.74]
  }[id]
  const weather=bay(root,id,k),views=[]
  return (s,t,seat,f)=>{
    weather(s,t,f)
    const split=s.local&&id!=='whisker', height=f.ceiling-f.floor
    const stack=split&&height/f.width>h/w, columns=split&&!stack?2:1
    const scale=Math.min(f.width/(columns*w),height/(stack?2*h:h))
    for(const view of views)view.base.visible=false
    s.players.forEach((_,i)=>f.pilots[i]={hidden:true})
    for(const [j,i] of (split?[0,1]:[seat]).entries()){
      if(!views[j]){
        const base=k.group(root)
        views[j]={base,draw:instrument(base,k)}
      }
      const {base,draw}=views[j]
      const cx=columns===2?sides[j]*w*scale/2:0
      const cy=(f.floor+f.ceiling)/2-(stack?sides[j]*h*scale/2:0)
      base.position.set(cx,cy*f.lift,-cy*f.pitch)
      base.rotation.x=-Math.asin(f.pitch)
      base.scale.setScalar(scale)
      base.visible=true
      const pilot=(index,x,y,z,size,jump=0)=>{
        const level=cy+y*scale, d=z*scale
        const ground=level*f.lift+d*f.pitch
        f.pilots[index]={x:cx+x*scale,y:ground+jump*scale,z:d*f.lift-level*f.pitch,
          ground,scale:size*scale,noMarker:true}
      }
      // Inverse orthographic mapping. The world pointer is measured on the
      // ground, so multiply its Z by camera pitch before undoing bench scale.
      const point=(x,y,dx=1,dz=dx)=>{
        if(!s.local)f.pointer={
          x:-(cx/scale+x)/dx,z:(cy/scale+y)/dz,
          sx:1/(scale*dx),sz:f.pitch/(scale*dz)
        }
      }
      draw(s,t,i,pilot,point,f.unit*scale,f.width/(columns*scale))
    }
  }
}

// A short enamel plate, redrawn only on value changes.
function label(root,{T},x,y,width){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=96
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  root.add(sprite)
  sprite.renderOrder=22
  sprite.position.set(x,y,1.5)
  let last
  return (value,color,h,offset=0,w=width)=>{
    sprite.visible=!!value
    if(!value)return
    sprite.position.x=x+offset
    sprite.scale.set(w,h,1)
    const span=Math.min(512,Math.round(w/h*96))
    const key=[value,color,span].join()
    if(key===last)return
    last=key
    ctx.clearRect(0,0,512,96)
    ctx.fillStyle='#101c3b'
    ctx.strokeStyle='#'+color.toString(16).padStart(6,'0')
    ctx.lineWidth=7
    ctx.beginPath()
    ctx.roundRect(5,5,span-10,86,35)
    ctx.fill()
    ctx.stroke()
    ctx.font='900 64px system-ui'
    ctx.textAlign='center'
    ctx.fillStyle='#fff8e0'
    ctx.fillText(value,span/2,70,span-32)
    map.repeat.x=span/512
    map.needsUpdate=true
  }
}

function dock(root,k,x,y,r){
  const platform=k.group(root,x,y,.62)
  platform.rotation.x=.468
  k.build(platform,({disk,ring})=>{
    disk(ink,0,-.18,0,r,.38)
    disk(steel,0,.032,0,r*.92,.1)
    ring(bone,0,.091,0,r*.86,.058)
  })
}

// Swept cross sections form the carved banks, copper wire and receiver coil.
// Reuse indexed buffers when a rewind changes a previously visible sample.
function sweep(root,{T},n,profile,lit=false){
  const stride=profile.length, count=(n+1)*stride
  const g=new T.CircleGeometry(1,count-2), pos=g.attributes.position
  const color=new T.Color(),colors=new Float32Array(count*3),indices=[]
  for(let i=0;i<=n;i++)for(let j=0;j<stride;j++){
    const a=i*stride+j
    color.setHex(profile[j][2]).toArray(colors,a*3)
    if(i<n&&j<stride-1)indices.push(a,a+stride,a+1,a+1,a+stride,a+stride+1)
  }
  g.setIndex(indices)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const Mat=lit?T.MeshStandardMaterial:T.MeshBasicMaterial
  const mesh=new T.Mesh(g,new Mat({side:T.DoubleSide,vertexColors:true}))
  mesh.frustumCulled=false
  root.add(mesh)
  return path=>{
    const end=Math.min(n,path.length-1)
    g.setDrawRange(0,Math.max(0,end)*6*(stride-1))
    for(let i=0;i<=end;i++){
      const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(end,i+1)]
      const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1
      for(let j=0;j<stride;j++){
        const [offset,h]=profile[j]
        pos.setXYZ(i*stride+j,p.x+offset*dz/length,-p.z+offset*dx/length,h)
      }
    }
    pos.needsUpdate=true
    if(lit)g.computeVertexNormals()
  }
}

function inlay(root,k){
  const {T,build,group,glow}=k, angle=.42, top=.76, surface=.398
  const map=group(root,0,top,0)
  map.rotation.x=angle
  build(map,({box,add,ball})=>{
    box(ink,0,0,-.34,10.04,7.72,.73)
    box(0xb66336,0,0,-.172,9.99,7.63,.64)
    box(0xffcd69,0,0,-.058,9.75,7.48,.47)
    box(0x208675,0,0,.047,9.51,7.22,.28)
    box(0x54b784,0,0,.143,9.28,7.02,.116)
    const hill=new T.ConeGeometry(1,1,6)
    for(const [x,y,r] of [[-3.86,1.28,.51],[-3.23,1.13,.36],[-2.75,1.27,.26],[2.97,-1.39,.4],[3.54,-1.46,.32]]){
      add(hill,0x237665,x,y,.21+r*.51,r,r*1.13,r,Math.PI/2)
      add(hill,bone,x,y,.21+r*.87,r*.42,r*.47,r*.42,Math.PI/2)
    }
    for(const side of sides){
      for(const sign of sides)ball(ink,4.326*side,2.943*sign,.215,.094,.094,.061)
      for(let i=0;i<13;i++)box(0x318f72,(i-6)*.347,1.21*side,.202,.118,.05,.016)
    }
  })
  const edge=closeRadius, center=centerRadius
  const bank=[[0,.214,0x247ab0],[center-.015,.214,0x247ab0],[center,.216,ink],
    [edge,.22,ink],[edge+.034,.28,0xffe294],[edge+.09,.284,0xffe294],[edge+.126,.205,0xaa6839]]
  sweep(map,k,60,[...bank.slice(1).reverse().map(([x,y,c])=>[-x,y,c]),...bank])(river)
  const wire=sweep(map,k,168,[[-.107,.301,0x872b22],[-.076,.344,copper],
    [-.032,.377,0xffed99],[.029,.379,0xffad57],[.104,.295,0xa84426]],true)
  build(map,({box,ball})=>{
    ball(ink,-3.6,2.5,.226,.33,.33,.045)
    ball(ice,-3.6,2.5,.257,.229,.229,.048)
    for(const [x,y,sign] of [[-2.98,1.82,1],[1.36,.672,-1],[-1.64,-1.83,1]]){
      for(const side of sides)box(bone,x,y+side*.113,.23,.425,.113,.062,0,0,-sign*side*.69)
    }
    box(ink,3.6,-2.15,.353,.104,.774,.103)
    for(let j=0;j<6;j++)box((j+Math.floor(j/2))%2?ink:bone,3.742+Math.floor(j/2)*.186,-1.788-j%2*.186,.353,.19,.19,.091)
  },glow)
  // Keep all 60 scorable samples visible over the copper after each pass.
  const gem=new T.DodecahedronGeometry(.064)
  const marks=build(map,({add})=>{
    for(const {x,z} of river.slice(1))add(gem,bone,x,-z,.398,1,1,.45)
  },glow)
  const attr=marks.geometry.attributes.color, per=attr.count/60, c=new T.Color()
  const next=build(map,({add})=>add(new T.TorusGeometry(.155,.039,6,20),mint,0,0,.402,1,1,1),glow)
  const tip=group(map)
  build(tip,({ball,add,box})=>{
    ball(0x193c4b,.128,-.231,.245,.25,.23,.022)
    add(new T.ConeGeometry(.173,.488,12),gold,0,-.224,.604,1,1,1,-.663)
    box(ink,0,-.492,.876,.434,.513,.381,-.663)
    box(0xf96c33,0,-.659,1.014,.376,.213,.331,-.663)
    box(bone,0,-.752,1.09,.261,.084,.244,-.663)
  })
  const heat=build(tip,({ball,add})=>{
    ball(0xffffff,0,.052,.514,.087)
    add(new T.TorusGeometry(.263,.043,6,24),0xffffff,0,0,.398,1,1,1)
  },glow.clone())
  dock(root,k,-3.66,-3.75,.86)
  const counter=label(root,k,-.71,-3.481,3.43), loss=label(root,k,2.983,-3.481,3.42)
  let last,quality
  return (s,t,i,pilot,point,unit)=>{
    const p=s.players[i]
    if(last!==p.trace||tip.position.x!==p.x||tip.position.y!==-p.z){
      wire(unpackTrace(p))
      last=p.trace
    }
    if(quality!==p.quality){
      quality=p.quality
      for(let j=0;j<60;j++){
        c.setHex(quality[j]==='2'?mint:quality[j]==='1'?gold:j<p.next?red:bone)
        for(let a=j*per;a<(j+1)*per;a++)attr.setXYZ(a,c.r,c.g,c.b)
      }
      attr.needsUpdate=true
    }
    next.visible=p.next<60
    if(next.visible){
      const mark=river[p.next+1]
      next.position.set(mark.x,-mark.z,0)
      next.scale.x=next.scale.y=1+.163*Math.sin(t*9)
    }
    tip.position.set(p.x,-p.z,0)
    heat.material.color.setHex(inChannel(p.x,p.z)?bone:red)
    point(0,top-surface*Math.sin(angle),1,Math.cos(angle))
    pilot(i,-3.66,-3.724,.737,.913)
    const h=Math.min(.994,Math.max(.77,19/unit))
    counter((s.local?'P'+(i+1)+' ':'')+p.preview+'/120',s.local?tint(i):mint,h)
    loss(p.stray?'Stray −'+p.stray:'Stray 0',p.stray?red:bone,h)
  }
}

// Each branch telescopes from a brass stem. The same coloured quadrant,
// position grid and stop numbers identify the corresponding dish on both trees.
function caliper(root,k){
  const {T,build,group,glow}=k, step=.359
  const shell=new T.SphereGeometry(1,20,6,0,tau,Math.PI/2,Math.PI/2)
  const bowl=shell.clone()
  bowl.index.array.reverse()
  const normal=bowl.attributes.normal
  for(let i=0;i<normal.array.length;i++)normal.array[i]*=-1
  const pip=new T.BoxGeometry(.062,.062,.035)
  const frame=new T.TorusGeometry(.568,.067,7,32)
  const rim=new T.TorusGeometry(.39,.055,6,28)
  const trees=sides.map((side,own)=>{
    const stem=group(root,3.04*side,.51,0)
    build(stem,({box,ball,add})=>{
      box(ink,0,.37,-.527,5.93,6.66,.97)
      box(own?0x155365:0x384d84,0,.37,-.202,5.72,6.43,.36)
      box(0x93553d,0,-.049,.146,.436,5.89,.32)
      box(gold,-.063,0,.263,.125,5.43,.163)
      for(const sign of sides){
        box(ink,0,2.63*sign,.22,.631,.27,.424)
        box(copper,0,2.63*sign,.448,.478,.149,.105)
        for(const row of sides)for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)
          add(pip,0x759ba7,1.425*sign+x*step,.307+1.459*row+y*step,.014,1,1,1)
        ball(0x49cf74,sign*.216,2.904,.206,.177,.348,.127,-sign*.74)
      }
      box(ink,0,-2.815,.183,3.286,.69,.967)
      box(0x9d5140,0,-2.815,.43,3.143,.478,.61)
      box(gold,0,-2.615,.548,3.24,.124,.52)
    })
    const dishes=list(4,j=>{
      const direction=sides[j%2], row=j<2?1:-1, color=[gold,pink,ice,0xaffa61][j]
      const arm=build(stem,({box})=>{
        box(0xb2703e,.5*direction,0,.156,1,.264,.22)
        box(gold,.5*direction,.05,.264,1,.084,.072)
      })
      const dish=group(stem)
      build(dish,({ball,add,box})=>{
        ball(ink,0,.015,.197,.452,.451,.072)
        box(0x9e6240,0,-.25,.334,.124,.463,.155,0,0,-.39*direction)
        // A flared bowl tilted toward the viewer, with a bright central probe.
        add(shell,color,0,.095,.589,.399,.311,.399,.92,0,-.416*direction)
        add(bowl,0x829bbf,0,.095,.589,.374,.263,.374,.92,0,-.416*direction)
        add(rim,color,0,.095,.589,1,1,1,.92-Math.PI/2,0,-.416*direction)
        box(ink,.042*direction,.134,.631,.075,.581,.072,.92,0,-.416*direction)
        ball(bone,.103*direction,.294,.902,.109)
      })
      const active=build(dish,({add,box})=>{
        add(frame,0xffffff,0,0,.868,1,1,1)
        for(const sign of sides){
          box(0xffffff,.645*sign,0,.848,.21,.109,.093)
          box(0xffffff,0,.645*sign,.848,.109,.21,.093)
        }
      },glow.clone())
      const lamp=build(stem,({ball})=>ball(mint,(row===1?.75:1.254)*direction,-2.807,
        .819,.13,.13,.071),glow)
      return (p,e,t,point)=>{
        const [x,y]=(own?p.dishes:e.model)[j]
        const dx=1.425*direction+step*(x-2),dy=.307+1.459*row+step*(y-2)
        const exact=p.dishes[j].every((v,a)=>v===e.model[j][a])
        arm.position.y=dy
        arm.scale.x=Math.abs(dx)
        dish.position.set(dx,dy,0)
        active.visible=p.dish===j
        active.material.color.setHex(exact?mint:own?gold:bone)
        active.scale.setScalar(1+.037*Math.sin(t*7))
        lamp.visible=exact
        if(active.visible&&own)point(stem.position.x+dx,stem.position.y+dy,step)
      }
    })
    const read=label(root,k,side*3.34,-3.341,4.73)
    return (s,p,t,point,unit,i)=>{
      for(const show of dishes)show(p,s.event,t,point)
      const [x,y]=(own?p.dishes:s.event.model)[p.dish]
      const name=own?s.local?'P'+(i+1):'You':'Model'
      read(name+'  '+(x+1)+' · '+(y+1),own?s.local?tint(i):gold:bone,Math.min(1.13,Math.max(.9,20/unit)))
    }
  })
  dock(root,k,0,-3.73,.855)
  const score=label(root,k,0,-1.905,1.924)
  return (s,t,i,pilot,point,unit)=>{
    const p=s.players[i]
    trees.forEach(show=>show(s,p,t,point,unit,i))
    pilot(i,0,-3.688,.776,.742)
    score(p.preview+'/32',p.preview===32?mint:gold,.702)
  }
}

// A single receiver for the two pilots in this duel. Both shapes unfold
// from the same straight rod. A slower repeat accompanies the timing slips.
function whisker(root,k){
  const {group,T,build,glow,hue}=k
  build(root,({box,ball,add})=>{
    box(ink,0,-2.679,-.28,10.84,.74,1.32)
    box(steel,0,-2.485,.148,10.56,.381,.669)
    box(ink,0,-1.219,-.018,4.504,2.694,1.56)
    box(0xf77e37,0,-1.124,.204,4.23,2.47,1.54)
    box(gold,0,.036,.034,1.13,.535,.77)
    box(ink,0,.271,.162,.754,.327,.684)
    box(ink,0,-1.064,.867,3.555,1.54,.553)
    for(const side of sides){
      ball(gold,2.087*side,-1.107,.015,.352,.642,.591)
      box(coral,1.013*side,-1.358,1.153,.398,.139,.081)
      for(let j=0;j<3;j++)box(0x863728,(.984+j*.296)*side,-2.009,.991,.145,.209,.103)
      for(let j=0;j<3;j++)add(new T.TorusGeometry(.62+.393*j,.077,6,18,1.17),
        0x4672a8,side*2.09,1.348,-.37,1,1,1,0,0,(side===1?0:Math.PI)-.585)
    }
  })
  const eyes=build(root,({ball})=>{
    for(const side of sides)ball(bone,side*.677,0,0,.157,.306,.095)
  },glow)
  eyes.position.set(0,-1.015,1.171)
  const mouth=build(root,({add})=>add(new T.TorusGeometry(.19,.054,7,15,Math.PI),
    mint,0,-1.206,1.2,1,1,1,0,0,Math.PI),glow)
  const neutral=build(root,({box,ball})=>{
    box(0xb7cadd,0,1.591,.381,.242,2.448,.24)
    ball(bone,0,2.815,.381,.21)
  })
  const coil=group(root,0,.386,.414)
  const curl=sweep(coil,k,56,[[-.194,.006,0x9f4423],[-.124,.113,copper],
    [-.055,.156,0xffec9a],[.071,.151,gold],[.19,.008,copper]],true)
  const bead=build(coil,({ball})=>ball(gold,0,0,.052,.236))
  const fan=group(root,0,.369,.388)
  const blades=list(5,j=>{
    const blade=group(fan,0,0,.027*(2-Math.abs(j-2)))
    build(blade,({ball,box})=>{
      box(0xe54591,0,1.374,0,.191,2.761,.24)
      ball(pink,0,2.246,0,.354,.882,.179)
      ball(bone,0,2.776,.135,.12,.217,.067)
    })
    return blade
  })
  const mode=label(root,k,0,-2.732,3.07)
  const gauge=build(root,({box})=>box(0xffffff,0,0,0,2.762,.08,.087),glow.clone())
  gauge.position.set(0,-1.975,1.132)
  // The unpaired seat plays a receiver bot outside the standings.
  const bot=build(root,({box,ball})=>{
    box(0x88c6de,0,.633,0,1.38,1.233,.937)
    box(ink,0,.662,.427,1.148,.719,.342)
    box(steel,0,1.334,0,.136,.46,.156)
    ball(gold,0,1.582,0,.175)
    for(const a of sides)ball(mint,a*.252,.665,.644,.093,.154,.067)
  })
  const slips=sides.map(side=>{
    dock(root,k,side*3.76,-2.197,1.116)
    return label(root,k,side*3.36,-3.681,4.329)
  })
  const path=list(57,()=>({x:0,z:0}))
  let previous
  return (s,t,seat,pilot,point,unit,width)=>{
    const e=s.event,warm=e.phase==='warmup',replay=e.phase==='reveal'
    const first=s.local?0:seat-seat%2
    const age=replay?e.age-2.3:warm?e.age-1.15:e.age
    const u=clamp(age/(replay?.842:warm?.348:.142))
    const amount=e.bend<0?0:replay?u:Math.min(1.08,.48+.52*u+.161*Math.sin(Math.PI*u))
    neutral.visible=!amount
    coil.visible=e.bend===0&&amount>0
    fan.visible=e.bend===1&&amount>0
    if(coil.visible&&previous!==amount){
      previous=amount
      path.forEach((p,j)=>{
        const m=j/56,a=m*tau*1.31,r=1.63-m*1.209
        p.x=r*Math.sin(a)*amount
        p.z=-2.435*m*(1-amount)-(1.63-r*Math.cos(a))*amount
      })
      curl(path)
      bead.position.set(path[56].x,-path[56].z,0)
    }
    blades.forEach((m,j)=>m.rotation.z=(j-2)*.569*amount)
    eyes.scale.y=amount?.791:1
    mouth.visible=!!amount
    const live=e.phase==='live',cold=e.phase==='cold'
    gauge.scale.x=live?clamp(1-e.age/1.5):1
    gauge.material.color.setHex(live?mint:cold?red:ice)
    mode(replay?'Replay':warm?'Try '+(1+Math.floor(e.time/2.5)):cold?'Wait':live?'Live':'Check',
      live?mint:cold?gold:bone,Math.min(.95,Math.max(.738,20/unit)))
    bot.visible=false
    for(let j=0;j<2;j++){
      const i=first+j,p=s.players[i]||e.rival, x=3.76*sides[j]
      const own=s.local||i===seat
      if(s.players[i]){
        const hop=replay&&p.won?.337*Math.abs(Math.sin(9*age)):0
        pilot(i,x,-2.123,.718,1.31,hop)
      }else{
        bot.visible=true
        bot.position.set(x,-2.087+.084*Math.sin(7*t),.958)
      }
      const name=s.local?'P'+(i+1):own?'You':s.players[i]?'P'+(i+1):'Bot'
      let detail='',color=own?(s.local?tint(i):ice):hue[i]??bone
      if(replay){
        const sign=p.won?'★ ':p.claim<0?'× ':''
        detail=p.tick>=0?sign+(p.tick/60).toFixed(2)+'s':'Miss'
        color=p.won?mint:p.claim<0?red:bone
      }else if(p.locked){
        detail=cold?'Out':'Set'
        color=cold?red:bone
      }else if(p.warning){
        detail='Warn'
        color=red
      }
      const extra=Math.min(2.2,Math.max(0,(width-11.5)*.5),Math.max(0,88/unit-3.59))
      const height=Math.min(1.299,Math.max(.887,20/unit))
      slips[j](name+(detail?' '+detail:''),color,height,sides[j]*extra/2,4.329+extra)
    }
  }
}

// The radial stop is a direction, not a cursor destination. Keep identical
// angular scale on both axes, including for the two diagonal spouts.
function spritz(root,k){
  const {group,T,build,glow,hue}=k
  const y=.371, reach=3.237, radius=reach*rim
  const tank=group(root,0,y,0)
  const shell=group(tank)
  shell.rotation.x=Math.PI/2
  build(shell,({disk,ring,box})=>{
    disk(ink,0,-.513,0,4.379,.879)
    disk(0x227eaa,0,-.312,0,4.243,.683)
    disk(0x185485,0,-.124,0,4.072,.336)
    ring(ice,0,-.071,0,4.235,.064)
    ring(0x206a9f,0,.013,0,2.386,.082)
    for(let j=0;j<36;j++){
      const a=tau*j/36
      box(0x5aaac1,4.072*Math.sin(a),.042,4.072*Math.cos(a),.07,.069,.236,0,a)
    }
    disk(ink,0,.145,0,.82,.274)
    disk(copper,0,.265,0,.648,.371)
  })
  const seal=new T.TorusGeometry(radius,.079,7,32)
  const rimShape=new T.TorusGeometry(.872,.098,7,32)
  const steelRing=new T.CylinderGeometry(1,1,1,24)
  build(tank,({add,box})=>{
    for(const p of spouts){
      const x=p.x*reach,h=-p.z*reach
      const a=Math.atan2(h,x)
      box(ink,x/2,h/2,.133,3.114,.536,.185,0,0,a)
      box(0x3281ac,x/2,h/2,.198,3.079,.354,.202,0,0,a)
      add(steelRing,ink,x,h,.282,.953,.416,.953,Math.PI/2)
      add(rimShape,0x72abc4,x,h,.411,1,1,1)
      add(seal,0x417496,x,h,.473,1,1,1)
    }
  })
  const foam=build(tank,({ball,add})=>{
    ball(0x1397c5,0,0,0,.473,.473,.227)
    add(new T.TorusGeometry(.46,.043,6,24),ice,0,0,.05,1,1,1)
    ball(bone,-.173,.171,.211,.113,.082,.032,-.78)
    ball(ice,.338,-.34,.131,.156)
  })
  const bubbles=spouts.map((p,j)=>{
    const m=j?foam.clone():foam
    tank.add(m)
    m.position.set(p.x*reach,-p.z*reach,.491)
    return m
  })
  const leak=group(tank)
  const flare=build(leak,({add,box})=>{
    add(seal,gold,0,0,.545,1,1,1)
    for(let j=0;j<4;j++){
      const a=tau*(j+.5)/4
      box(gold,.961*Math.cos(a),.961*Math.sin(a),.563,.376,.131,.131,0,0,a)
    }
    add(steelRing,0xc43447,0,0,.491,.663,.151,.663,Math.PI/2)
    // Asymmetric lightning fracture with a fork in the lower half.
    const shape=new T.Shape()
    const corners=[[-.362,.483],[.031,.461],[.436,.017],[.139,.017],[.362,-.478],
      [-.093,-.148],[-.412,-.378],[-.21,-.014],[-.436,-.004],[-.052,.147]]
    corners.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x,y))
    shape.closePath()
    add(new T.ExtrudeGeometry(shape,{depth:.065,bevelSize:.018,bevelThickness:.019,bevelSegments:1}),
      bone,0,0,.617,1,1,1,0,0,-.201)
  },glow)
  const vapor=build(tank,({ball})=>{
    for(let j=0;j<6;j++){
      const a=tau*j/6
      ball(0xd3ffff,Math.cos(a),Math.sin(a),0,.36,.33,.241)
    }
  })
  const steam=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false})
  vapor.material=steam
  const stopper=build(leak,({add,box})=>{
    add(steelRing,0xffffff,0,0,.687,.724,.375,.724,Math.PI/2)
    box(0x30334d,0,0,.928,1.029,.211,.061,0,0,.49)
  },glow.clone())
  const gun=group(tank,0,0,.644)
  build(gun,({ball,box})=>{
    ball(ink,0,0,0,.463)
    ball(copper,0,0,.179,.342)
    box(ink,.662,0,.033,.939,.486,.591)
    box(gold,.797,0,.051,.507,.541,.613)
    box(bone,1.093,0,.051,.148,.634,.704)
  })
  const shadow=build(tank,({ball})=>ball(ink,0,0,0,.499,.306,.044))
  const guide=build(gun,({box})=>{
    for(let j=0;j<10;j++)box(ice,(j+.5)/10,0,0,.056,.066,.072)
  },glow)
  const burst=build(gun,({ball,box})=>{
    box(ice,.5,0,.207,1,.208,.106)
    for(const side of sides)for(let i=0;i<4;i++)
      ball(bone,.721+i*.087,side*(.152+.099*i),.221,.044,.085,.074)
  },glow)
  const sight=group(tank)
  const cross=build(sight,({add,box})=>{
    add(new T.TorusGeometry(.299,.044,7,28),0xffffff,0,0,0,1,1,1)
    for(const a of sides){
      box(0xffffff,a*.414,0,0,.251,.088,.07)
      box(0xffffff,0,a*.414,0,.088,.251,.07)
    }
  },glow.clone())
  const contact=build(sight,({ball})=>ball(0xffffff,0,0,.035,.079),glow.clone())
  dock(root,k,-3.73,-3.994,.947)
  const score=label(root,k,3.425,-4.037,2.846)
  let firedAt=-1, wave=-1
  return (s,t,i,pilot,point,unit)=>{
    const e=s.event,p=s.players[i], reveal=e.phase==='reveal'
    const goal=spouts[e.crack],x=p.aim.x*reach,h=-p.aim.z*reach
    const r=Math.hypot(x,h)
    point(0,y,reach)
    const hit=goal&&Math.hypot(p.aim.x-goal.x,p.aim.z-goal.z)<=rim+1e-8
    const won=reveal&&s.players.some(q=>q.won)
    const plugged=won&&p.won
    bubbles.forEach((m,j)=>{
      m.visible=j!==e.crack
      m.scale.setScalar(.931+.062*Math.sin(5*t+j))
    })
    leak.visible=!!goal
    if(goal)leak.position.set(goal.x*reach,-goal.z*reach,0)
    flare.visible=!won
    stopper.visible=won
    if(won)stopper.material.color.setHex(plugged?mint:hue[s.players.findIndex(q=>q.won)])
    vapor.visible=e.phase==='cold'||e.phase==='live'&&e.age<.237
    const steamAge=e.phase==='cold'?0:clamp(e.age/.237)
    steam.opacity=.743*(1-steamAge)
    vapor.position.set(0,0,1.313)
    vapor.scale.setScalar(1.389+steamAge*1.846)
    vapor.rotation.z=.57*t
    if(wave!==e.wave||!p.locked||e.phase==='cold'){
      wave=e.wave
      firedAt=-1
    }
    if(firedAt<0&&p.locked&&r>.01&&(!reveal||p.tick>=0))firedAt=e.age
    const spray=firedAt<0?1:clamp((e.age-firedAt)/.398)
    gun.rotation.z=r>.05?Math.atan2(h,x):Math.PI/2
    gun.position.z=.617-.084*Math.sin(spray*Math.PI)
    shadow.position.set(.897*Math.cos(gun.rotation.z)+.085,.897*Math.sin(gun.rotation.z)-.118,.366)
    shadow.rotation.z=gun.rotation.z
    guide.scale.x=Math.max(.01,r)
    guide.visible=!p.locked&&r>1.36
    burst.visible=spray<1&&r>1
    burst.scale.x=Math.max(.1,r)
    burst.scale.y=.6+Math.sin(spray*Math.PI)
    sight.position.set(x,h,1.338)
    sight.visible=!!goal&&!reveal
    sight.scale.setScalar(hit?1.291:1)
    cross.material.color.setHex(hit?mint:p.locked?red:bone)
    contact.material.color.setHex(hit?ink:p.locked?red:gold)
    pilot(i,-3.73,-3.937,.817,.977,plugged?.28:0)
    const color=reveal?p.won?mint:p.claim>=0?gold:red:p.locked?hit?mint:red:s.local?tint(i):bone
    const text=reveal?(p.won?'+1':p.claim>=0?'Late':'Miss'):p.locked?hit?'Hit':'Miss':hit?'Spray':'#'+(e.wave+1)+'/5'
    score((s.local?'P'+(i+1)+' ':'')+text,color,Math.min(1.057,Math.max(.79,18/unit)))
  }
}
