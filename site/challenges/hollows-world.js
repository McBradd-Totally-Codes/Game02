import { volcano } from './rimworks-world.js'
import { carving, gusts, ridge } from './hollows.js'

const ink=0x121837, plum=0x493865, steel=0x3b7089, teal=0x146d79
const ice=0x60f3fc, mint=0x68ffad, bone=0xfff4d4, sun=0xffda48
const copper=0xd1773a, red=0xff445c, orange=0xff9332
const tau=Math.PI*2, sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))

// The same orthographic transform places the pilot, the props and the
// steering target. The wall uses screen XY, the galleries use ground XZ.
export function props(root,id,seats,k){
  const animate=volcano(root,id,k), views=[]
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const [make,width,top,bottom,pitch]={
    sipper:[sipper,11.75,3.95,2.58,.39],
    drumfoot:[drumfoot,11.3,5.38,4.7,.886],
    tessera:[tessera,10,4.43,4.36,0],
    capstan:[capstan,11,4.37,3.99,.839]
  }[id]
  const lift=Math.sqrt(1-pitch*pitch),height=top+bottom
  return (s,t,seat,f)=>{
    if(reduced?.matches)t=0
    animate(s,t,f)
    const split=s.local&&id!=='drumfoot', space=f.ceiling-f.floor
    const stack=split&&space*width>f.width*height
    const scale=Math.min(f.width/(split&&!stack?2:1)/width,space/(stack?2:1)/height)
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const v of views)v.screen.visible=false
    for(const [j,i] of (split?[0,1]:[seat]).entries()){
      if(!views[j]){
        const screen=k.group(root),floor=k.group(screen)
        floor.rotation.x=Math.asin(pitch)
        views.push({screen,draw:make(floor,screen,k,seats)})
      }
      const {screen,draw}=views[j]
      const cx=split&&!stack?sides[j]*width*scale/2:0
      const cy=(f.ceiling+f.floor+scale*(bottom-top-(stack?sides[j]*height:0)))/2
      screen.visible=true
      screen.position.set(cx,cy*f.lift,-cy*f.pitch)
      screen.rotation.x=-Math.asin(f.pitch)
      screen.scale.setScalar(scale)
      const pose=(n,x,y,z,size,lean=0,stroke=0,depth=0,jump=0)=>{
        const level=cy+scale*(lift*y-pitch*z), d=scale*(pitch*y+lift*z)
        const ground=level*f.lift+d*f.pitch
        f.pilots[n]={x:cx+scale*x,y:ground+jump*scale,z:d*f.lift-level*f.pitch,
          ground,depth:depth*scale,scale:size*scale,noMarker:true,lean,stroke}
      }
      const point=(x=0,y=0,z=pitch||1)=>{
        if(i!==seat)return
        f.pointer={x:-cx/scale-x,z:(cy/scale+y)/z,sx:1/scale,sz:f.pitch/(scale*z)}
      }
      const px=f.unit*scale, label=clamp(21/px,.47,.82)
      draw(s,t,i,{pose,point,label,pitch,lift,px,halfWidth:f.width/(2*scale)})
    }
  }
}

const badgeWidth=text=>Math.min(448,53+46*text.length)
function badge(parent,{T}){
  const c=document.createElement('canvas')
  c.width=448
  c.height=96
  const pen=c.getContext('2d'),map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  parent.add(tag)
  tag.renderOrder=21
  let last
  return (text,x,y,h,color=bone)=>{
    tag.visible=!!text
    if(!text)return
    const w=badgeWidth(text)
    tag.position.set(x,y,6)
    tag.scale.set(w*h/96,h,1)
    if(last===text+color)return
    last=text+color
    pen.clearRect(0,0,448,96)
    pen.beginPath()
    pen.roundRect(5,5,w-10,86,39)
    pen.fillStyle='#101635'
    pen.fill()
    pen.strokeStyle='#'+color.toString(16).padStart(6,'0')
    pen.lineWidth=9
    pen.stroke()
    pen.font='68px Lilita, system-ui'
    pen.textAlign='center'
    pen.textBaseline='middle'
    pen.fillStyle='#fff9ea'
    pen.fillText(text,w/2,51,w-33)
    map.repeat.x=w/448
    map.needsUpdate=true
  }
}

function arrow(box,tint,x,y,z,r,angle=0){
  for(const d of sides)box(tint,x-d*r*.32*Math.sin(angle),y,z+d*r*.32*Math.cos(angle),
    r,.05,.32*r,0,-angle+d*.84)
}

// Find the closest open space beside a helmet. A short screen has
// broad side margins, but very little room above the topmost player.
function markPilot(blocked,halfWidth,{tag,text,x,y,body,h,color}){
  const w=badgeWidth(text)*h/192,half=h/2,pad=.08
  const low=half-4.62,high=5.31-half
  let best=Infinity,slot
  function tryRow(row){
    const cy=clamp(row,low,high)
    if((cy-y)**2>=best)return
    const line=blocked.filter(b=>Math.abs(cy-b.y)<half+b.h+pad-.001)
      .sort((a,b)=>a.x-a.w-(b.x-b.w))
    // Merge overlapping intervals so an adjacent pilot cannot push the
    // badge back across a clue or another badge in this same row.
    let left=w+pad-halfWidth
    function tryGap(right){
      if(left>right)return
      const cx=clamp(x,left,right)
      const cost=1.44*(cx-x)**2+(cy-y)**2
      if(cost<best){
        best=cost
        slot={x:cx,y:cy,w,h:half}
      }
    }
    for(const b of line){
      tryGap(b.x-b.w-w-pad)
      left=Math.max(left,b.x+b.w+w+pad)
    }
    tryGap(halfWidth-w-pad)
  }
  tryRow(y+body+half+pad)
  tryRow(y-body-half-pad)
  tryRow(y)
  // In a cluster a taller neighbour can crowd the preferred rows.
  // Try its top and bottom edges before moving to a different pilot.
  if(best>(body+half+pad)**2+.001)for(const b of blocked){
    tryRow(b.y+b.h+half+pad)
    tryRow(b.y-b.h-half-pad)
  }
  if(!slot)return
  tag(text,slot.x,slot.y,h,color)
  blocked.push(slot)
}

function drumfoot(floor,screen,k,seats){
  const {T,build,group,glow}=k,chip=new T.DodecahedronGeometry(),slab=new T.BoxGeometry()
  build(floor,({disk,add,ring,box})=>{
    disk(ink,0,-.56,0,4.381,.867)
    disk(copper,0,-.232,0,4.413,.129)
    disk(0xdf9a62,0,-.102,0,4.4,.189)
    disk(0xf9c878,0,-.041,0,4.169,.081)
    ring(ink,0,.004,0,4.372,.048)
    for(let n=0;n<37;n++){
      const a=tau*n/37,x=Math.cos(a),z=Math.sin(a)
      add(chip,n%3?plum:steel,4.025*x,-.72,4.025*z,.493,.511,.513,n,a)
      add(slab,0x9b563c,4.236*x,.001,4.236*z,.2,.019,.063,0,-a+.43)
      const r=2.995+.974*Math.cos(n*2.79)
      add(chip,0xedaf65,r*x,-.008,r*z,.121,.026,.064,0,n)
    }
    for(let n=0;n<seats;n++){
      const a=tau*n/seats+tau/4,x=Math.cos(a),z=Math.sin(a)
      box(0xcf8751,x*3.541,.004,z*3.541,1.549,.029,.762,0,-a)
      for(const d of sides)add(slab,bone,3.41*x+d*.31*z,.022,3.41*z-d*.31*x,1.234,.012,.061,0,-a)
    }
  })
  // Follow the chord *between* samples. No scenery or dust extends the
  // heading past the recent footprint before a live crossing.
  // A pilot can be standing directly over either print. Keep the two
  // narrow contours readable through a helmet, even on the entry ramps.
  const contour=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.85,
    depthTest:false,depthWrite:false})
  const old=build(floor,({add})=>{
    for(let j=0;j<10;j++){
      const a=tau*j/10
      add(slab,plum,.523*Math.cos(a),.072,.523*Math.sin(a),.14,.071,.221,0,-a)
    }
  },contour)
  const recent=build(floor,({ring})=>ring(ink,0,.065,0,.545,.127),glow)
  const outline=build(recent,({ring})=>ring(ice,0,.106,0,.545,.062),contour)
  old.renderOrder=outline.renderOrder=22
  const ripple=build(floor,({ring})=>ring(bone,0,.045,0,.55,.048),glow)
  const crumbs=list(6,j=>build(floor,({add})=>{
    add(chip,j%2?plum:ink,0,0,0,.093,.146,.097)
  }))
  const front=group(floor)
  build(front,({disk,ring})=>{
    disk(0x663354,0,.036,0,1.25,.066)
    ring(red,0,.088,0,1.183,.067)
    ring(sun,0,.093,0,1.045,.051)
  },glow)
  const mound=build(front,({add})=>{
    for(let n=0;n<12;n++){
      const a=n*tau/12
      add(chip,n%2?copper:plum,.776*Math.cos(a),.126,.776*Math.sin(a),.341,.393+.185*Math.sin(5*a),.295,n,a)
    }
    add(chip,0xaa6745,0,.133,0,.832,.487,.832)
  })
  const robot=group(floor)
  build(robot,({ball,box,ring,add,disk})=>{
    disk(ink,0,.099,0,.813,.127)
    ring(orange,0,.17,0,.735,.087)
    ball(sun,0,.309,0,.584,.464,.566)
    box(ink,0,.657,.174,.772,.314,.535,-.411)
    for(const d of sides){
      ball(ice,d*.172,.809,.238,.084,.092,.117)
      add(new T.ConeGeometry(.165,.462,6),steel,d*.542,.571,.026,1,1,1,0,0,-d*.415)
    }
    ball(red,0,.462,-.413,.172)
  })
  const marks=list(seats,n=>{
    const step=build(floor,({box})=>arrow(box,ink,0,.07,0,.372),glow)
    const anchor=build(floor,({ring})=>ring(k.hue[n],0,.082,0,.303,.064),glow)
    const tether=build(floor,({box})=>box(ink,.5,.075,0,1,.048,.094),glow)
    const sling=build(floor,({ring,box})=>{
      ring(orange,0,0,0,.417,.087)
      for(const d of sides)box(bone,0,.021,0,.913,.092,.086,0,d*.74)
    })
    return {step,anchor,tether,sling,tag:badge(screen,k)}
  })
  return (s,t,i,{pose,point,label,pitch,lift,px,halfWidth})=>{
    const e=s.event,{old:a,last:b,age}=e.trail,active=ridge(s)
    point(0,.076*lift)
    old.position.set(a.x,0,a.z)
    old.scale.setScalar(.839+.247*(age%45)/45)
    recent.position.set(b.x,0,b.z)
    ripple.position.copy(recent.position)
    ripple.scale.setScalar(1.18+.713*(age%45)/45)
    old.visible=recent.visible=ripple.visible=!active
    crumbs.forEach((m,n)=>{
      m.visible=!active
      const u=(n+.5)/6,flip=clamp((age%40-n*5)/12)
      m.position.set(a.x+u*(b.x-a.x),.108+.277*Math.sin(Math.PI*flip),a.z+u*(b.z-a.z))
      m.rotation.z=flip*Math.PI
    })
    front.visible=!!active
    if(active){
      front.position.set(active.x,0,active.z)
      mound.scale.y=.885+.206*Math.cos(age*.588)
      mound.rotation.y=-Math.atan2(active.dz,active.dx)
    }
    robot.visible=!!e.reveal&&e.tick-e.reveal.tick<36
    if(robot.visible){
      const u=(e.tick-e.reveal.tick)/36
      robot.position.set(e.reveal.x,.558+.44*Math.sin(Math.PI*u),e.reveal.z)
      robot.scale.setScalar(clamp((1-u)*4))
    }
    // Keep the local boots at the collision point. Offset overlapping
    // helmets first, and tether shifted bodies to their actual footprints.
    const mine=n=>s.local?n<2:n===i
    const order=list(seats,n=>n).sort((a,b)=>Number(mine(b))-Number(mine(a)))
    const placed=[],captions=[],blocked=[]
    if(active)blocked.push({x:active.x,y:-active.z*pitch,w:1.25,h:1.25})
    else for(const q of [a,b])blocked.push({x:q.x,y:-q.z*pitch,w:.86,h:.86})
    if(robot.visible)blocked.push({x:e.reveal.x,y:-e.reveal.z*pitch+.37,w:.83,h:1.02})
    for(const n of order){
      const {step,anchor,tether,tag,sling}=marks[n],p=s.players[n],own=mine(n)
      const size=own?.72:seats>5?.494:.571
      step.visible=anchor.visible=tether.visible=sling.visible=false
      tag('')
      if(p.out){
        const elapsed=e.tick-p.out
        if(own&&elapsed<70)captions.push({tag,text:(s.local?'P'+(n+1)+' ':'')+p.cause,
          x:s.local?sides[n]*3.54:0,y:4.887,body:0,h:Math.max(label,17/px),color:red})
        if(elapsed>36)continue
        const u=elapsed/36,x=p.x,z=p.z
        const y=.14-u*u*.83
        sling.visible=true
        sling.position.set(x,y,z)
        blocked.push({x,y:y*lift-z*pitch+.65,w:size,h:1.22})
        pose(n,x,y,z,size*(1-.64*u),0,1,0,1.346*Math.sin(u*Math.PI))
        continue
      }
      const a=Math.atan2(p.z,p.x)
      step.visible=p.ramp&&own
      step.position.set(2.59*Math.cos(a),0,2.59*Math.sin(a))
      step.rotation.y=Math.PI-a
      const near=placed.filter(q=>Math.abs(p.z-q.z)<.839*(size+q.size))
      const gap=q=>.655*(size+q.size)
      const candidates=[p.x,...near.flatMap(q=>[q.x-gap(q),q.x+gap(q)])]
      const x=candidates.sort((a,b)=>Math.abs(a-p.x)-Math.abs(b-p.x))
        .find(x=>Math.abs(x)<4.65&&near.every(q=>Math.abs(x-q.x)>=gap(q)-.001))??p.x
      placed.push({x,z:p.z,size})
      if(Math.abs(x-p.x)>.035){
        anchor.visible=tether.visible=true
        anchor.position.set(p.x,0,p.z)
        tether.position.set(p.x,0,p.z)
        tether.scale.x=x-p.x
      }
      pose(n,x,.076,p.z,size,p.vx*.113,0,own?1.37:.142)
      const y=.076*lift-p.z*pitch+.5*size,body=1.08*size
      blocked.push({x,y,w:.76*size,h:body})
      const h=own?Math.max(label,18/px):Math.max(label*.813,16/px)
      const text=own?s.local?'P'+(n+1):'You':String(n+1)
      captions.push({tag,text,x,y,body,h,color:k.hue[n]})
    }
    // Reserve all bodies before placing the first caption. Own pilots
    // keep priority even when the other helmets crowd the same footprint.
    for(const caption of captions)markPilot(blocked,halfWidth,caption)
  }
}

// Plugs and sockets are cut from the same four profiles. The two route
// endpoints are independent of the silhouette and differ by a full groove.
function tessera(wall,screen,k){
  const {T,build,group,glow}=k
  const crest=[[-.39,.63],[-.39,1.04],[.39,1.04],[.39,.63]]
  const shapes=[crest,[[0,1.124]],[],[]]
  const cuts=shapes.map((top,j)=>{
    const path=new T.Shape()
    path.moveTo(-1,-.63)
    path.lineTo(-1,.63)
    for(const [x,y] of top)path.lineTo(x,y)
    path.lineTo(1,.63)
    path.lineTo(1,-.63)
    if(j===2)path.lineTo(0,-1.124)
    if(j===3)for(const [x,y] of crest)path.lineTo(-x,-y)
    path.closePath()
    return new T.ExtrudeGeometry(path,{depth:.135,bevelThickness:.035,bevelSize:.028,bevelSegments:1})
  })
  const groove=n=>n?.36:-.36
  const sockets=cuts.map(g=>build(wall,({add})=>{
    add(g,sun,0,0,.21,1.142,1.166,.61)
    add(g,ink,0,0,.316,1,1,.478)
  },glow))
  const arms=[[3.445,0],[0,-2.809],[-3.445,0],[0,2.809]]
  const slab=new T.BoxGeometry()
  build(wall,({box,ball,add})=>{
    box(ink,0,0,-.927,9.52,8.241,1.191)
    box(teal,0,0,-.47,9.17,7.854,.597)
    box(steel,0,0,-.367,8.954,7.632,.606)
    for(const [x,y] of arms){
      box(plum,x,y,-.071,2.485,2.408,.425)
      box(ink,x,y,.053,2.338,2.266,.313)
      box(copper,x,y,.154,2.208,2.147,.201)
      if(y)box(ink,0,y*.481,.041,.471,.984,.132)
    }
    box(ink,0,0,.007,4.313,2.935,.283)
    box(0x3a6590,0,0,.085,4.104,2.791,.207)
    for(const d of sides){
      add(slab,copper,4.512*d,0,-.033,.119,7.57,.206)
      for(const sign of sides)ball(sun,d*4.493,sign*3.722,.064,.143)
    }
    box(ink,-3.474,-3.449,.499,1.964,.369,.962)
    box(copper,-3.474,-3.373,.776,1.896,.122,.532)
  })
  const leads=sides.map(d=>build(wall,({box,ball})=>{
    box(ink,d*1.485,0,.308,.979,.428,.162)
    box(ice,d*1.454,0,.413,.938,.222,.105)
    ball(ink,d*1.852,0,.423,.302)
    ball(bone,d*1.852,0,.512,.215)
  },glow))
  // A shared set of four insert meshes and four independent route meshes.
  const profiles=cuts.map(g=>build(wall,({add})=>{
    add(g,ink,0,0,0,1.081,1.101,1)
    add(g,0x2dc5a0,0,0,.143,1,1,1)
  }))
  const tracks=list(4,n=>build(wall,({box})=>{
    const l=groove(n>>1),r=groove(n%2),a=Math.atan((r-l)/1.962)
    for(const [tint,z,w] of [[ink,.319,.408],[bone,.394,.205]]){
      box(tint,0,(l+r)/2,z,Math.hypot(1.98,r-l),w,.114,0,0,a)
    }
  },glow))
  for(const m of [...profiles,...tracks])m.visible=false
  const plugs=arms.map(([x,y])=>{
    const arm=group(wall,x,y,.393),plug=group(arm)
    const face=profiles[0].clone(),line=tracks[0].clone()
    face.visible=line.visible=true
    plug.add(face,line)
    const focus=build(arm,({box})=>{
      for(const d of sides)for(const sign of sides){
        box(sun,d*.976,sign*1.18,.151,.704,.145,.072)
        box(sun,d*1.257,sign*.931,.151,.145,.643,.072)
      }
    },glow)
    return {x,y,arm,face,line,plug,focus}
  })
  const lamp=build(wall,({box})=>{
    box(sun,.5,0,0,1,.116,.037)
  },glow)
  const gap=build(wall,({box})=>{
    for(const d of sides)box(red,d*1.048,0,1.677,.139,1.356,.112)
  },glow)
  // Relief medallions for the cone, the rocket, Palm Bay and the moon.
  const medals=list(4,j=>{
    const mark=group(wall,[-3.67,-2.109,2.109,3.67][j],2.94,.124)
    build(mark,({ball,box,add})=>{
      ball(ink,0,0,0,.697,.699,.12)
      ball(plum,0,0,.054,.591,.591,.127)
      if(j===0){
        add(new T.CylinderGeometry(.137,.443,.47,7),orange,0,-.086,.207,1,1,.55)
        ball(sun,.035,.316,.207,.127)
      }else if(j===1){
        for(const d of sides)ball(red,.219*d,-.157,.242,.103,.221,.083,.31*d)
        ball(bone,0,.024,.265,.178,.419,.09)
        ball(ice,0,.091,.352,.11)
      }else if(j===2){
        box(copper,0,-.099,.23,.157,.647,.133,0,0,-.241)
        for(const d of sides)ball(mint,d*.174,.195,.29,.263,.104,.093,d*-.45)
      }else{
        ball(bone,0,0,.186,.41,.41,.091)
        ball(plum,.132,.076,.239,.335,.335,.082)
      }
    })
    return build(mark,({add})=>add(new T.TorusGeometry(.629,.074,6,28),mint,0,0,.315,1,1,1),glow)
  })
  const count=badge(screen,k),seat=badge(screen,k)
  return (s,t,i,{pose,point,label})=>{
    const p=s.players[i],age=p.tick-p.seatedAt
    const good=p.seating>0||!!p.finish
    const c=carving(s,p)
    const hit=good?clamp(age/7):p.retry?Math.min((33-p.retry)/8,1,p.retry/12):0
    point(-p.x,p.z)
    pose(i,-3.474,-3.24,.948,.909,(p.arm===2?-.71:.56)*.8,Math.max(hit,p.arm>=0?.64:0))
    sockets.forEach((hole,n)=>hole.visible=c.shape===n)
    leads[0].position.y=groove(c.left)
    leads[1].position.y=groove(c.right)
    medals.forEach((m,n)=>m.visible=n<p.fitted)
    gap.visible=!!p.retry&&hit>.54
    lamp.visible=false
    plugs.forEach(({x,y,arm,face,line,plug,focus},n)=>{
      const choice=c.arms[n],selected=n===p.arm&&!good
      const amount=n===p.lastArm?hit:0
      const bad=amount&&p.retry
      face.geometry=profiles[choice.shape].geometry
      line.geometry=tracks[2*choice.left+choice.right].geometry
      arm.position.set(x*(1-amount),y*(1-amount),.393+.529*amount)
      arm.scale.setScalar(.921+.079*amount)
      plug.rotation.z=bad?.156*Math.sin(age*.47):0
      plug.rotation.x=bad?.314*Math.sin(age*.284):0
      focus.visible=selected
      focus.scale.setScalar(1+.032*Math.sin(t*8))
      if(selected){
        lamp.visible=true
        lamp.position.set(-3.224,-2.468,-.011)
        lamp.rotation.z=Math.atan2(y+2.468,x+3.224)
        lamp.scale.x=Math.hypot(x+3.224,y+2.468)
      }
    })
    count(p.retry?'Retry':p.fitted+'/4',3.422,-2.882,label,p.retry?red:mint)
    seat(s.local?'P'+(i+1):'',-3.474,-3.713,label,k.hue[i])
  }
}

// The crank and drum are separate. A turn without purchase moves the
// handle and the ratchet marker but cannot advance the winding drum.
function capstan(floor,screen,k){
  const {build,group,T,glow}=k, cx=-1.05,deck=group(floor,cx)
  const post=new T.CylinderGeometry(1,1,1,10)
  build(deck,({disk,box,ring,add})=>{
    disk(ink,0,-.51,0,4.14,.75)
    disk(copper,0,-.34,0,4.19,.18)
    disk(plum,0,-.16,0,4.09,.29)
    disk(steel,0,-.08,0,3.74,.16)
    disk(0xf1af43,0,.002,0,2.94,.02)
    disk(0x772e59,0,.013,0,2.2,.024)
    disk(ink,0,.027,0,1.25,.022)
    ring(copper,0,.06,0,1.19,.078)
    for(let j=0;j<28;j++){
      const a=j*tau/28,x=Math.cos(a),z=Math.sin(a)
      add(post,j%7?steel:bone,x*3.92,0,z*3.92,.104,.113,.104)
      box(0xc15453,1.73*x,.036,1.73*z,.28,.036,.058,0,-a+.37)
    }
  })
  build(deck,({ring,box})=>{
    ring(ice,0,.016,0,3.7,.037)
    ring(red,0,.036,0,2.2,.051)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      arrow(box,ink,2.566*Math.cos(a),.041,2.566*Math.sin(a),.396,a+tau/4)
    }
  },glow)
  const spool=build(deck,({disk,box,ring})=>{
    disk(teal,0,.23,0,.829,.75)
    for(let j=0;j<3;j++)ring(bone,0,.16+j*.137,0,.86,.076)
    disk(ink,0,.54,0,1.013,.157)
    disk(copper,0,.636,0,.92,.098)
    disk(sun,0,.698,0,.74,.064)
    for(let j=0;j<6;j++){
      const a=tau*j/6
      box(ink,.628*Math.cos(a),.747,.628*Math.sin(a),.32,.069,.103,0,-a)
    }
  })
  const crank=group(deck),tip=group(crank)
  const arm=build(crank,({box})=>{
    box(ink,.5,.776,0,1,.21,.243)
    box(bone,.5,.886,0,1,.047,.132)
  })
  build(crank,({add})=>{
    add(post,ink,0,.845,0,.38,.245,.38)
    add(post,orange,0,.995,0,.247,.097,.247)
  })
  build(tip,({box,ball})=>{
    box(copper,-.41,.655,0,.23,.53,.278)
    box(teal,-.41,.43,0,.23,.2,.734)
    for(const d of sides)ball(bone,-.41,.43,d*.35,.118)
  })
  const pawl=build(deck,({box})=>{
    box(ink,3.985,.08,0,.5,.17,.463)
    box(sun,3.921,.177,0,.416,.085,.347,0,.785)
  })
  const cue=build(deck,({box})=>{
    arrow(box,ink,0,.091,0,.695)
    arrow(box,mint,0,.134,0,.48)
  },glow)
  const slip=build(deck,({ring})=>ring(red,0,.081,0,.535,.083),glow)
  // Side cutaway. At the top the two handles line up with the surface.
  const shaft=group(screen,4.15,0,0)
  build(shaft,({box,ball})=>{
    box(ink,0,0,0,2.014,7.29,.53)
    box(plum,0,-.15,.213,1.78,6.84,.19)
    box(ink,0,-.15,.285,1.47,6.65,.14)
    for(const d of sides){
      box(copper,d*.932,0,.323,.137,6.89,.222)
      for(let j=0;j<10;j++)box(j%3?steel:bone,d*.753,2.35-j*.562,.411,j%3?.139:.3,.069,.06)
      ball(sun,d*.833,3.37,.382,.116)
    }
    box(ice,0,2.35,.443,1.96,.093,.08)
    box(sun,0,3.29,.306,.55,.59,.327)
  })
  const chain=build(shaft,({box})=>box(bone,0,-.5,.49,.091,1,.088))
  const bell=group(shaft,0,0,.617)
  build(bell,({box,ball,add})=>{
    ball(sun,0,.021,0,.543,.512,.436)
    add(new T.CylinderGeometry(.465,.622,.62,16),orange,0,-.141,0,1,1,1)
    box(sun,0,-.401,0,1.397,.171,.872)
    box(ink,0,-.058,.493,.735,.35,.146)
    for(const d of sides)ball(ice,.162*d,-.058,.58,.061,.093,.061)
    ball(bone,0,-.559,0,.145)
  })
  const status=badge(screen,k),seat=badge(screen,k)
  return (s,t,i,{pose,point,label,lift})=>{
    const p=s.players[i],r=Math.hypot(p.x,p.z),frac=clamp(p.wound/(3*tau))
    const next=p.turn+.54
    point(cx,.064*lift)
    pose(i,cx+p.x,.064,p.z,.79,p.vx*.132,.78,.105)
    crank.rotation.y=-p.turn
    spool.rotation.y=-p.wound
    pawl.rotation.y=-p.peak
    tip.position.x=r
    arm.scale.x=r-.4
    slip.visible=p.slip
    slip.position.set(p.x,0,p.z)
    cue.visible=frac<1
    cue.position.set(2.578*Math.cos(next),0,2.578*Math.sin(next))
    cue.rotation.y=-next-tau/4
    cue.scale.setScalar(1+.089*Math.sin(t*6))
    bell.position.y=-2.713+frac*5.063
    bell.rotation.z=.092*Math.sin(t*9)*clamp(Math.hypot(p.vx,p.vz)*.34)
    chain.position.y=3.18
    chain.scale.y=3.18-bell.position.y
    status(frac===1?'Up':p.slip?'Slip':Math.floor(frac*100)+'%',4.15,3.272,label,
      frac===1?mint:p.slip?red:sun)
    seat(s.local?'P'+(i+1):'',-4.39,3.701,label,k.hue[i])
  }
}

// A foil collector folds below the daylight line. The bottom of its
// collecting face meets the line only at full extension (the collision tick).
function sipper(floor,screen,k){
  const {T,build,group,glow}=k,curve=x=>.065*x*x,lip=1.517
  const slab=new T.BoxGeometry(),gem=new T.DodecahedronGeometry()
  build(floor,({add,box})=>{
    for(let j=-10;j<=10;j++){
      const x=j*.46,z=curve(x),a=-Math.atan(.13*x)
      add(gem,j%3?plum:steel,x,-1.334,z,.618,.59,.772,.24,j,.087)
      add(slab,ink,x,-.654,z-.35,.617,1.804,.79,0,a)
      add(slab,teal,x,.564,z-.633,.62,2.038,.303,0,a)
      add(slab,0xf3ae41,x,2.291,z-.831,.63,1.596,.3,0,a)
      add(slab,bone,x,lip,z-.418,.584,.079,.14,0,a)
      add(slab,steel,x,-1.012,z+.142,.62,.144,1.15,0,a)
      add(slab,copper,x,-1.067,z+.654,.62,.236,.229,0,a)
      if(j%2===0)box(sun,x,-.918,z+.643,.118,.047,.183,0,a)
    }
    for(const d of sides){
      box(ink,4.54*d,.566,.916,.655,3.65,.638)
      for(let j=0;j<4;j++)box(copper,4.54*d,.867*j-.674,.923,.704,.178,.707)
    }
  })
  const grass=sides.map(d=>{
    const stem=group(floor,4.54*d,2.28,.92)
    build(stem,({ball,box})=>{
      for(let j=-2;j<=2;j++){
        box(mint,j*.145,.39,0,.066,.839,.08,0,0,-j*.156)
        ball(bone,j*.197,.786-.061*j*j,0,.083,.227,.105,-j*.156)
      }
    })
    return stem
  })
  const sled=group(floor),sail=group(sled,0,1.114,-.06)
  build(sled,({box,ball})=>{
    box(ink,0,-.094,0,1.372,.221,.746)
    box(ice,0,-.079,.311,1.238,.127,.195)
    box(copper,0,1.114,-.153,1.242,.101,.088)
    for(const d of sides){
      box(copper,d*.583,.55,0,.096,1.197,.11)
      ball(sun,d*.583,.444,.058,.13)
    }
  })
  const piston=build(floor,({disk})=>disk(ice,0,.5,0,.143,1))
  const fans=sides.map(d=>{
    const wing=group(sail,.37*d,0,0)
    build(wing,({box,ball})=>{
      box(ink,.39*d,.27,0,.821,.62,.112)
      for(let j=0;j<3;j++)
        box(j%2?sun:orange,d*(.141+.253*j),.27,.059,.221,.495,.071)
      ball(bone,.801*d,.593,0,.081)
    })
    return wing
  })
  const sunburst=build(sail,({box,ball})=>{
    box(ink,0,.241,-.139,.112,.491,.111)
    ball(0xb54b29,0,.52,-.025,.337,.337,.098)
    ball(sun,0,.52,0,.288)
    ball(bone,0,.52,.217,.135)
    for(let j=0;j<8;j++){
      const a=tau*j/8
      box(sun,.416*Math.cos(a),.52+.416*Math.sin(a),.04,.183,.074,.069,0,0,a)
    }
  },glow)
  const scorch=build(floor,({box})=>{
    for(const d of sides)box(red,0,0,0,.806,.184,.157,0,0,d*.785)
  },glow)
  const wind=list(2,()=>{
    const front=group(floor)
    build(front,({ball,box})=>{
      ball(0x731e43,0,.523,0,.601,.697,.24)
      ball(red,0,.526,.078,.561,.644,.223)
      for(const d of sides){
        box(bone,-.019,.543+.188*d,.332,.503,.141,.067,0,0,-d*.81)
        box(red,.557*d,.108,.176,.086,.334,.19)
        box(orange,-.343,.583+.34*d,.058,.569,.134,.11)
      }
    },glow)
    const flag=build(floor,({box,ball})=>{
      box(ink,0,.73,0,.112,1.409,.111)
      box(mint,.277,1.232,0,.61,.446,.111)
      ball(ink,.292,1.232,.072,.123)
      box(bone,.292,1.23,.215,.126,.064,.025)
    },glow)
    return {front,flag}
  })
  const sunDial=group(screen,0,3.39,.97)
  build(sunDial,({ball})=>{
    ball(sun,0,0,-.023,.399,.399,.06)
    ball(ink,0,0,.003,.339,.339,.06)
  })
  const pie=new T.Mesh(new T.CircleGeometry(.318,60,tau/4),new T.MeshBasicMaterial({color:sun}))
  sunDial.add(pie)
  pie.position.z=.08
  const score=badge(screen,k),seat=badge(screen,k)
  return (s,t,i,{pose,point,label})=>{
    const p=s.players[i],up=p.lift/11,y=-.937+up*1.34,open=p.lift===11
    point()
    pose(i,p.x,y,p.z,.838,p.stun?.731*Math.sin(p.stun*.581):p.vx*.129,up*.71)
    sled.position.set(p.x,y,p.z)
    piston.position.set(p.x,-1.04,p.z)
    piston.scale.y=y+1.04
    fans.forEach((fan,j)=>fan.rotation.z=-sides[j]*(1-up)*1.275)
    sunburst.visible=open
    sunburst.scale.setScalar(1+.078*Math.cos(6*t))
    scorch.visible=!!p.stun
    scorch.position.set(p.x,.949,p.z+.443)
    const list=gusts(s,p)
    grass.forEach((stem,j)=>{
      const d=sides[j],warn=list.some(g=>g.dir===-d&&g.age<0)
      stem.rotation.z=warn?d*(.974+.194*Math.sin(t*14)):.075*Math.sin(t*2+j)
    })
    wind.forEach(({front,flag},j)=>{
      const g=list[j]
      front.visible=!!g
      flag.visible=g?.end===105
      if(!g)return
      front.position.set(g.x,lip,curve(g.x)+.494)
      front.scale.set(g.dir,g.age<0?.641+.253*(1+g.age/120):1,1)
      flag.position.set(g.dir*2,lip,curve(2)-.28)
      flag.scale.x=g.dir
    })
    pie.geometry.setDrawRange(0,3*(p.exposed%60))
    const seconds=(Math.floor(p.exposed/6)/10).toFixed(1)+' s'
    sunDial.position.x=-.068-label*(53+46*seconds.length)/192
    score(seconds,.425,3.39,label,open?sun:bone)
    seat(s.local?'P'+(i+1):'',-4.849,3.39,label,k.hue[i])
  }
}
