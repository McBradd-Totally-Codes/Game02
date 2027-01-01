import { irisDeck, irisPose, pressPose, porterDeck, porterCrates, porterRadius,
  fanSeam, bridge as span, supported } from './squalls.js'

const ink=0x152343, deep=0x27365e, ocean=0x296886, jade=0x168c8b, cloud=0xfff3cb
const brass=0xe1983e, gold=0xffd359, bronze=0x9c543c, coral=0xff5260, mint=0x61ffda
const sides=[-1,1], tau=2*Math.PI, right=tau/4
const rainPitch=.926
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const glass=(T,opacity)=>new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity})

function plate(T,points,h){
  const shape=new T.Shape()
  points.forEach(([x,z],i)=>shape[i?'lineTo':'moveTo'](x,-z))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-right)
}

// Storm light over the sound. Keep the fruit trees at the edges of the
// safe viewport, with the launch island well behind every moving object.
function inlet(root,{T,group,build,glow}){
  const bay=group(root)
  const block=new T.BoxGeometry(), fruit=new T.DodecahedronGeometry(1)
  build(bay,({add,ball})=>{
    add(block,0x776399,0,0,-3,32,40,.05)
    add(block,0xe89384,0,3.85,-2.8,32,3,.05)
    for(let j=-5;j<=5;j++){
      ball(j%2?0x756798:0x66598c,j*1.6,2.18,-2.25,1.8,.83+.4*Math.cos(j*4),.27)
    }
    add(block,0x274b70,0,-7.69,-1.92,32,20,.05)
    for(let j=0;j<54;j++){
      add(block,j%5?0x37658a:0x477da1,6*Math.sin(j*2.47),2.28-(j%21)*.36,-1.8,.24+j%4*.17,.044,.03)
    }
  },glow)
  const cape=group(bay)
  build(cape,({ball,box})=>{
    ball(ocean,0,.02,0,1.37,.15,.24)
    ball(0x376072,0,.11,0,1.06,.21,.3)
    box(brass,0,.31,0,1.16,.085,.31)
    box(bronze,.41,.78,0,.084,.87,.11)
    box(brass,.31,1.13,0,.27,.066,.12)
    ball(cloud,0,.85,0,.238,.56,.18)
    ball(coral,0,1.18,0,.202,.3,.19)
    ball(deep,0,.89,.17,.12)
    for(const d of sides)ball(coral,d*.199,.56,0,.102,.214,.1,d*.42)
  },glow)
  cape.position.set(4.52,2.21,-1)
  build(bay,({add,ball,box})=>{
    for(const d of sides){
      box(ink,6.26*d,.6,0,.58,11,.6,0,0,d*.16)
      box(0x634458,d*5.16,4.22,0,.39,3.71,.42,0,0,-d*1.23)
      for(let j=0;j<3;j++){
        const x=d*(4.1+.88*j),y=4.23-.35*j
        box(bronze,x,y,0,.062,.63,.08)
        add(fruit,j===1?0x2d818e:0xc95f67,x,y-.41,0,.29,.36,.24,.16,.46)
        ball(0xffbe8c,x-.08,y-.29,.2,.068,.104,.041,-.53)
        ball(0x297a75,x+.14,y-.09,.11,.23,.075,.065,.48)
      }
    }
  })
  return f=>{
    const mid=(f.ceiling+f.floor)/2
    bay.position.set(0,mid*f.lift-24*f.pitch,-mid*f.pitch-24*f.lift)
    bay.rotation.x=-Math.asin(f.pitch)
    bay.scale.set(f.width/12,(f.ceiling-f.floor)/10,1)
  }
}

// One orthographic rig per independent press. All shared decks retain
// their own pitch when the outer camera adjusts for the touch controls.
export function props(root,id,seats,k){
  const background=inlet(root,k), views=[]
  const [make,width,top,base,pitch]={
    porters:[migration,12.36,7.02,5.07,.825],
    irisrain:[rain,12.82,4.56,3.43,rainPitch],
    fanfold:[bridge,14.35,4.03,2.34,.71],
    softstop:[press,7.76,6.28,2.89,0]
  }[id]
  const lift=Math.sqrt(1-pitch*pitch)
  return (s,t,seat,f)=>{
    background(f)
    const split=s.local&&id==='softstop', space=f.ceiling-f.floor
    const bottom=id==='irisrain'&&f.width/space<1.82?4.81:base
    const height=top+bottom
    const stack=split&&(f.view??space)>f.width
    const scale=Math.min(f.width/(split&&!stack?2:1)/width,space/(stack?2:1)/height)
    for(const v of views)v.view.visible=false
    for(let n=0;n<seats;n++)f.pilots[n]={hidden:true}
    for(let j=0;j<(split?2:1);j++){
      if(!views[j]){
        const view=k.group(root), deck=k.group(view)
        deck.rotation.x=Math.asin(pitch)
        views.push({view,draw:make(deck,view,k,seats)})
      }
      const {view,draw}=views[j], i=split?j:seat
      const cx=split&&!stack?sides[j]*width*scale/2:0
      const cy=(f.floor+f.ceiling+scale*(bottom-top-(stack?sides[j]*height:0)))/2
      view.visible=true
      view.position.set(cx,cy*f.lift,-cy*f.pitch)
      view.rotation.x=-Math.asin(f.pitch)
      view.scale.setScalar(scale)
      if(i===seat){
        const z=pitch||1
        f.pointer={x:-cx/scale,z:cy/(scale*z),sx:1/scale,sz:f.pitch/(scale*z)}
      }
      const pilot=(n,x,y,z,size,pose={},ground=y)=>{
        const level=cy+scale*(lift*y-pitch*z), d=scale*(pitch*y+lift*z)
        const feet=level*f.lift+d*f.pitch
        f.pilots[n]={x:cx+scale*x,y:feet,z:d*f.lift-level*f.pitch,
          ground:feet+(ground-y)*scale,scale:size*scale,...pose}
      }
      const local=n=>s.local?n<2:n===seat
      draw(s,i,{pilot,local,px:f.unit*scale,f,pitch,lift,scale,
        bounds:[f.width/scale,top+(space/scale-height)/2,bottom+(space/scale-height)/2]})
    }
  }
}

// Put the pointer in open water around the crowd. Search vertically first,
// then move sideways with a short leader if another helmet blocks the way.
function pointers(view,{marker,build,T}){
  const tags=['YOU','P1','P2'].map((name,j)=>{
    const tag=marker(view,name,['#142043','#125774','#ad361f'][j])
    const line=build(view,({box})=>box(j===1?0x8afaff:j?0xffa38d:cloud,.5,0,0,1,1,.02),glass(T,.87))
    line.material.depthTest=false
    line.renderOrder=16
    return {tag,line}
  })
  return (s,i,heads,px,width,top,bottom,avoid=[])=>{
    for(const {tag,line} of tags)tag.visible=line.visible=false
    const h=clamp(px*.97,16,36)/px, w=h*(s.local?1.52:1.86)
    const obstacles=heads.filter(Boolean).map(({x,y,r})=>({x,y,w:2*r,h:2*r}))
    for(const n of s.local?[0,1]:[i]){
      if(s.players[n].out||!heads[n])continue
      const {tag,line}=tags[s.local?n+1:0]
      const {x,y,r,below}=heads[n]
      let best
      for(const sign of sides){
        for(let row=0;row<10;row++)for(const col of [0,-1,1,-2,2,-3,3,-4,4]){
          const u=clamp(x+col*w*.5,(w-width)/2,(width-w)/2)
          const v=y+sign*(r+h*(.52+row*.44))
          if(v+h/2>top||v-h/2< -bottom)continue
          const intersects=o=>Math.abs(o.x-u)<(o.w+w)/2&&Math.abs(o.y-v)<(o.h+h)/2
          const dx=u-x,dy=v-sign*h*.46-y
          const crossing=heads.some(other=>{
            if(!other||other===heads[n])return false
            const ox=other.x-x,oy=other.y-y,t=clamp((ox*dx+oy*dy)/(dx*dx+dy*dy))
            return Math.hypot(ox-t*dx,oy-t*dy)<other.r
          })
          const cost=Math.hypot(u-x,v-y)+(sign===(below?-1:1)?0:.4)
            +(avoid.some(intersects)?2:0)+(crossing?3:0)+(obstacles.some(intersects)?20:0)
          if(!best||best.cost>cost)best={u,v,sign,cost}
        }
      }
      if(!best)continue
      const {u,v,sign}=best
      obstacles.push({x:u,y:v,w,h})
      tag.visible=true
      tag.material.map=sign>0?tag.userData.above:tag.userData.below
      tag.scale.set(w,h,1)
      tag.position.set(u,v,5)
      const dx=u-x,dy=v-sign*h*.46-y,dist=Math.hypot(dx,dy)
      if(dist<r+.14)continue
      line.visible=true
      line.position.set(x+dx*r/dist,y+dy*r/dist,4.9)
      line.scale.set(dist-r,clamp(1.4/px,.024,.1),1)
      line.rotation.z=Math.atan2(dy,dx)
    }
  }
}

function readout(view,{T}){
  const canvas=document.createElement('canvas')
  canvas.width=384
  canvas.height=100
  const pen=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  tag.renderOrder=20
  view.add(tag)
  let last
  return (value,x,y,w,color)=>{
    tag.visible=!!value
    if(!value)return
    tag.position.set(x,y,3)
    tag.scale.set(w,w*100/384,1)
    if(value+color===last)return
    last=value+color
    pen.clearRect(0,0,384,100)
    pen.fillStyle='#'+color.toString(16).padStart(6,'0')
    pen.font='bold 85px system-ui'
    pen.textAlign='center'
    pen.textBaseline='middle'
    pen.fillText(value,192,46,374)
    map.needsUpdate=true
  }
}


// A sacrificial button on the helmet gives every species the same measured
// zero. The little jaw on the right enlarges the last 300 mm of the sweep.
function press(deck,view,k){
  const {T,build,group,hue,glow}=k
  const ox=-.88, x=2.07, foot=-2.02, travel=3.88
  const axis=group(deck,ox), lens=group(deck,x), meter=readout(view,k), name=readout(view,k)
  const cog=new T.CylinderGeometry(1,1,1,32).rotateX(right)
  build(axis,({box,ball,add})=>{
    box(deep,-.31,1.77,-1.35,4.07,7.84,.4)
    box(ocean,.04,1.82,-1.09,2.97,7.56,.24)
    box(ink,-.47,-2.3,0,3.77,.55,2.15)
    box(brass,-.47,-2.09,0,3.5,.13,2.25)
    box(bronze,0,5.51,-.25,4.99,.5,1.12)
    box(brass,0,5.67,-.18,4.91,.31,1.2)
    for(const side of sides){
      box(brass,side*1.42,2.12,-.73,.14,6.43,.3)
      box(bronze,side*1.42,4.82,-.72,.35,.92,.46)
      add(cog,deep,.22*side,5.5,.27,.39,.39,.55)
      add(cog,gold,.22*side,5.5,.57,.14,.14,.09)
      ball(cloud,side*1.97,5.55,.41,.112)
    }
    box(ink,-1.96,travel/2,-.34,.8,travel+.42,.24)
    for(let j=0;j<=20;j++){
      box(j%5?cloud:gold,-1.81,j*travel/20,-.19,j%5?.31:.6,j%5?.051:.095,.12)
    }
    box(coral,-1.57,0,.2,1.36,.067,.08)
    box(deep,0,-.131,2.49,1.68,.178,.24)
    box(gold,0,-.055,2.51,1.55,.11,.29)
  })
  const cable=build(axis,({box})=>{
    box(ink,0,.5,0,.15,1,.13)
    for(let j=0;j<13;j++)box(j%2?gold:bronze,0,(j+.5)/13,.066,.21,.045,.125,0,0,-.24)
  })
  const shoe=group(axis), pad=build(shoe,({box})=>{
    box(coral,0,.5,0,2.27,1,1.18)
    box(cloud,0,.088,.56,2.18,.176,.1)
  })
  const carriage=group(shoe)
  build(carriage,({box,ball})=>{
    box(ink,0,.086,0,2.56,.2,1.34)
    box(brass,0,.29,0,2.36,.35,1.21)
    box(bronze,0,.52,0,.79,.22,.58)
    for(let j=-2;j<=2;j++)box(ink,j*.421,.284,.614,.15,.302,.033,0,0,-.56)
    for(const side of sides)ball(ink,side*.98,.113,.684,.066)
  })
  const needle=build(shoe,({add})=>{
    add(new T.ConeGeometry(.135,.42,4),mint,-1.434,0,.72,1,1,1,0,0,right)
  },glow)
  const streamer=build(carriage,({box})=>{
    box(coral,.39,0,0,.78,.16,.08)
    box(cloud,.51,0,.044,.097,.17,.033)
  })
  streamer.position.set(1.21,.3,.46)
  const catchLight=build(axis,({ball})=>ball(0xffffff,0,5.52,.71,.176),glow.clone())
  build(lens,({add,box})=>{
    box(bronze,0,.4,-.7,.28,4.5,.27)
    add(cog,bronze,0,0,-.56,1.61,1.61,.52)
    add(cog,gold,0,0,-.23,1.54,1.54,.22)
    add(cog,ink,0,0,-.06,1.41,1.41,.19)
    box(deep,0,-.869,.09,1.93,.45,.12)
    box(gold,0,-.68,.17,1.89,.088,.12)
    for(const d of sides)for(let j=0;j<9;j++){
      box(j%2?ocean:cloud,d*.98,-.636+j*.2,.12,j%2?.106:.222,.044,.075)
    }
    box(ink,0,-2.11,.18,3.11,.98,.24)
    box(ink,0,2.1,.18,2.76,.95,.24)
  })
  const jaw=build(lens,({box})=>{
    box(coral,0,.14,.18,1.46,.28,.18)
    box(cloud,0,.034,.29,1.42,.068,.06)
  })
  const mark=build(lens,({box})=>box(mint,0,0,.44,1.42,.053,.08),glow)
  const stripes=build(lens,({box})=>{
    box(ink,0,-.5,.34,1.41,1,.04)
    for(let j=-2;j<=2;j++)box(gold,.274*j,-.5,.39,.135,.99,.04,0,0,-.126)
  },glow)
  const range=.3, zoom=1.6/range
  return (s,i,{pilot,f})=>{
    const p=s.players[i], {gap,minimum,velocity,compression,coast}=pressPose(p)
    const y=gap*travel/(s.event.press.start/1e6)
    const h=.394-compression*5.9
    shoe.position.y=y
    carriage.position.y=pad.scale.y=h
    cable.position.y=y+h+.56
    cable.scale.y=5.47-cable.position.y
    streamer.rotation.z=clamp(velocity*4.1,-.36,1.14)-.13
    needle.visible=gap>0
    const near=coast>0&&gap<coast*2.6
    catchLight.material.color.setHex(p.hit||near?coral:p.brake?mint:gold)
    jaw.visible=gap<=range
    jaw.position.y=-.636+zoom*gap
    stripes.visible=jaw.visible&&coast>0
    stripes.position.y=jaw.position.y
    stripes.scale.y=zoom*Math.min(gap,coast)
    mark.visible=minimum<gap&&minimum<=range
    mark.position.y=-.636+zoom*minimum
    name(s.local?'P'+(i+1):'YOU',x,2.1,2.77,hue[i])
    const display=p.hit?'HIT':p.mm!==null?p.mm+' mm':p.brake?'BRAKE':gap<=range?Math.ceil(gap*1000)+' mm':'OPEN'
    meter(display,x,-2.11,2.99,p.hit?coral:p.mm?mint:near?gold:cloud)
    // Upper bounds measured on pilots.js head vertices over ±.065 rad
    // of tilt. Include the floating suit's .025 unit idle excursion.
    const ear=[.788,1.057,.849,.677,.727,.676,.88,.647][i]
    const size=-foot/(1.105*f.lift+ear+.012)
    pilot(i,ox,foot,0,size,{noMarker:true,headPitch:-Math.asin(f.pitch),lean:0,yaw:0})
  }
}


// The apertures admit multiple pilots at exactly the same point. Separate
// only the portraits. The local helmet stays put unless sharing a keyboard
// with a second overlapping local pilot. Use the previous frame's offsets
// to keep ties stable when friends cross paths.
function spread(heads,[width,top,bottom]){
  for(let pass=0;pass<20;pass++)for(let j=0;j<heads.length;j++){
    const a=heads[j]
    for(let n=0;n<j;n++){
      const b=heads[n], dx=a.x-b.x, dy=a.y-b.y
      const gap=Math.hypot(dx,dy), push=a.r+b.r-gap
      if(push<=0)continue
      const angle=2.4*(j+n*.6)
      const ux=gap?dx/gap:Math.cos(angle), uy=gap?dy/gap:Math.sin(angle)
      const split=a.weight/(a.weight+b.weight)
      a.x+=ux*push*split
      a.y+=uy*push*split
      b.x-=ux*push*(1-split)
      b.y-=uy*push*(1-split)
    }
    a.x=clamp(a.x,a.r-width/2,width/2-a.r)
    a.y=clamp(a.y,a.r-bottom,top-a.r)
  }
}

// Cut two true openings into one glazing panel. The first live snapshot
// of a wave supplies the pattern. Later ticks only translate the panel.
function rain(deck,view,k,seats){
  const {group,build,T,glow,hue}=k
  const {width:w,depth:d,helmet:r}=irisDeck
  const labels=pointers(view,k)
  const blade=group(deck), ground=group(deck)
  const circles=new T.TorusGeometry(1,.036,5,72).rotateX(right)
  const rim=(g,c)=>build(g,({add})=>add(circles,c,0,0,0,1,1,1),glow)
  build(deck,({box,disk})=>{
    box(ink,0,-.39,0,2*w+.61,.65,2*d+.57)
    box(brass,0,-.143,0,2*w+.44,.22,2*d+.42)
    box(0x3b8395,0,-.072,0,2*w,.144,2*d)
    for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++)disk(0x68aab2,i,.003,j,.042,.009)
    for(const side of sides){
      box(cloud,side*w,.006,0,.05,.019,2*d)
      box(cloud,0,.006,side*d,2*w,.019,.05)
    }
  })
  const lamps=list(4,j=>build(deck,({disk})=>disk(0xffffff,(j-1.5)*.54,.02,d+.1,.11,.05),glow.clone()))
  const holes=sides.map(()=>{
    const light=rim(blade,gold),shadow=rim(ground,ink)
    const sign=build(blade,({box})=>{
      for(const d of sides)box(cloud,-.14,.05,d*.14,.47,.042,.121,0,d*.7)
    },glow)
    return {light,shadow,sign}
  })
  const arms=sides.map(side=>{
    const arm=build(deck,({box})=>{
      box(ink,.5,0,0,1,.31,.27)
      box(brass,.5,0,.103,1,.18,.19)
    })
    const socket=build(deck,({ball})=>{
      ball(bronze,0,0,0,.271)
      ball(gold,0,.116,.14,.169)
    })
    const pin=build(deck,({ball})=>ball(coral,0,0,0,.207))
    return {arm,socket,pin,side}
  })
  const nets=list(seats,i=>{
    const net=build(deck,({add,box})=>{
      add(circles,hue[i],0,.18,0,.51,1,.51)
      for(let j=0;j<8;j++)box(cloud,.326*Math.sin(j*tau/8),.59,.326*Math.cos(j*tau/8),
        .057,1.04,.057,-.39,j*tau/8)
    },glass(T,.72))
    const halo=build(deck,({add})=>add(new T.TorusGeometry(r,.035,5,40),hue[i],0,0,0,1,1,1,right),glow)
    const pin=build(view,({ball})=>{
      ball(ink,0,0,0,.117)
      ball(hue[i],0,0,.09,.083)
    },glow)
    const lead=build(view,({box})=>box(hue[i],.5,0,0,1,.056,.024),glow)
    return {net,halo,pin,lead,x:0,y:0}
  })
  const replays=sides.map(()=>{
    const frame=group(view)
    build(frame,({box})=>box(ink,0,0,0,3.83,1.64,.19),glass(T,.87))
    const ring=(color,rad)=>build(frame,({add})=>add(new T.TorusGeometry(rad,.046,5,56),color,0,0,.13,1,1,1),glow)
    const hole=ring(cloud,.64), mark=ring(coral,.185)
    return {frame,hole,mark}
  })
  let pattern, panel
  const tint=glass(T,.25)
  let last
  return (s,i,{pilot,local,px,f,pitch,lift,bounds})=>{
    const e=s.event,tick=e.decided||e.tick,iris=e.iris
    const {dx}=iris, pose=irisPose(iris,tick)
    const key=JSON.stringify(iris)
    if(key!==pattern){
      pattern=key
      if(panel){
        blade.remove(panel)
        panel.geometry.dispose()
      }
      const shape=new T.Shape()
      const l=-w-2.66-Math.max(0,dx), h=w+2.66-Math.min(0,dx)
      shape.moveTo(l,-d-.16)
      shape.lineTo(h,-d-.16)
      shape.lineTo(h,d+.16)
      shape.lineTo(l,d+.16)
      shape.closePath()
      for(const {x,z,r} of iris.holes){
        const opening=new T.Shape()
        opening.absarc(x,-z,r,0,tau,true)
        shape.holes.push(opening)
      }
      const sheet=new T.ExtrudeGeometry(shape,{depth:.089,curveSegments:40,bevelEnabled:false})
      panel=build(blade,({add,box})=>{
        add(sheet,0x523980,0,0,0,1,1,1,-right)
        // Cut each brass louver off at the actual circular boundary.
        for(let j=-4;j<=4;j++){
          const z=j*.72
          let start=l
          for(const hole of iris.holes){
            const radius=hole.r+.05
            const span=radius**2-(z-hole.z)**2
            if(span<=0)continue
            const edge=hole.x-Math.sqrt(span)
            if(edge>start)box(brass,(edge+start)/2,.104,z,edge-start,.082,.084)
            start=hole.x+Math.sqrt(span)
          }
          if(start<h)box(brass,(h+start)/2,.104,z,h-start,.082,.084)
        }
      },tint)
    }
    tint.opacity=tick>=iris.close?.37:.22
    blade.position.set(pose.shift,pose.y,0)
    ground.position.set(pose.shift,.049,0)
    holes.forEach(({light,shadow,sign},j)=>{
      const {x,z,r}=iris.holes[j]
      light.position.set(x,.09,z)
      shadow.position.set(x,0,z)
      light.scale.setScalar(r)
      shadow.scale.setScalar(r)
      sign.position.set(x,.13,z-.63*r)
      sign.scale.x=Math.sign(dx)
      sign.visible=tick<iris.close
    })
    for(const {arm,pin,socket,side} of arms){
      const x=side*(w-.34)+dx/2, y=irisDeck.height+Math.abs(dx)
      const end=x-dx+pose.shift
      socket.position.set(x,y,-d-.18)
      pin.position.set(end,pose.y,-d-.18)
      arm.position.copy(socket.position)
      arm.scale.x=Math.abs(dx)
      arm.rotation.z=Math.atan2(pose.y-y,end-x)
    }
    lamps.forEach((lamp,j)=>lamp.material.color.setHex(j===e.wave?gold:j<e.wave?mint:deep))
    const carry=last===undefined||tick<last||tick-last>12?0:Math.pow(.8,tick-last)
    last=tick
    const heads=s.players.map((p,j)=>{
      const own=local(j)&&!p.out
      const size=p.out?.32:own?r/.61:.45
      const u=p.x,v=lift*irisDeck.height-pitch*p.z
      return {u,v,x:u+carry*nets[j].x,y:v+carry*nets[j].y,
        weight:own?.001:p.out?2:1,size,r:size*.79,below:true}
    })
    spread(heads,bounds)
    s.players.forEach((p,j)=>{
      const {net,halo,pin,lead}=nets[j]
      const {u,v,x,y,size}=heads[j]
      const dx=x-u,dy=y-v,distance=Math.hypot(dx,dy)
      nets[j].x=dx
      nets[j].y=dy
      net.visible=!!p.out
      const z=(1.08*size*f.lift-y)/pitch
      net.position.set(x,2.2*(1-clamp((e.tick-p.out)/14)),z)
      // The colored foot of each leader remains at the exact helmet test,
      // even during a crowded crossing. Don't stack rings over a local face.
      const offset=distance>.18&&!p.out
      halo.visible=!p.out&&(local(j)||!offset)
      halo.position.set(p.x,irisDeck.height,p.z)
      pin.visible=lead.visible=offset
      pin.position.set(u,v,2)
      lead.position.set(u,v,1.96)
      lead.rotation.z=Math.atan2(dy,dx)
      lead.scale.x=distance
      pilot(j,x,0,z,size,{lean:clamp(p.vx*6,-.48,.48),headPitch:-Math.asin(f.pitch),
        noMarker:true,depth:local(j)&&!p.out?3:0})
    })
    const avoid=pose.holes.map(h=>({x:h.x,y:lift*pose.y-pitch*h.z,w:2*h.r,h:2*pitch*h.r}))
    replays.forEach(({frame,hole,mark},j)=>{
      const n=s.local?j:i,p=s.players[n],h=p.snag
      frame.visible=!!h&&(s.local||j===0)
      if(!frame.visible)return
      if(bounds[2]>=4.74)frame.position.set(s.local?sides[j]*2:0,-3.89,5)
      else frame.position.set(sides[j]*5.28,-2.51,5)
      avoid.push({x:frame.position.x,y:frame.position.y,w:3.83,h:1.64})
      // Rotate the failed separation to horizontal in this small section.
      // Both circles stay to the same scale, including a grazed rim.
      const distance=Math.hypot(p.x-h.x,p.z-h.z)
      const ratio=Math.min(.64/h.r,3.52/(distance+h.r+r))
      const left=-(distance+r-h.r)*ratio/2
      hole.scale.setScalar(ratio*h.r/.64)
      hole.position.x=left
      mark.scale.setScalar(ratio*r/.185)
      mark.position.x=left+distance*ratio
    })
    labels(s,i,heads,px,...bounds,avoid)
  }
}


// The bridge halves end at the tested support interval. Only the strip
// ahead of the gap pleats upward. Nothing spans the void at a landing.
function bridge(deck,view,k,seats){
  const {T,build,group,hue,glow}=k
  const labels=pointers(view,k)
  const {end,depth,apron,retract}=span
  const podium=.54
  const slat=new T.BoxGeometry()
  const halves=sides.map(side=>{
    const floor=build(deck,({add})=>{
      add(slat,jade,0,-.16,0,1,.32,depth*2)
      add(slat,ink,0,-.39,0,1,.22,depth*2-.1)
      add(slat,brass,0,-.233,depth,1,.09,.09)
    })
    const cap=build(deck,({box,ball})=>{
      box(bronze,0,-.14,0,.44,.74,2*depth+.1)
      for(let j=-3;j<=3;j++)box(gold,0,.22,j*.65,.4,.11,.29,0,.32*side)
      for(const d of sides)ball(brass,0,-.15,d*depth,.23)
    })
    cap.position.x=side*(end+.22)
    const fold=build(deck,({box})=>{
      box(coral,0,-.39,0,.12,.9,depth*2)
      box(cloud,0,.034,0,.12,.078,2*depth)
      for(let j=-2;j<=2;j++)box(gold,0,-.61,j*.76,.147,.15,.32)
    })
    return {side,cap,floor,fold}
  })
  const bands=list(30,j=>build(deck,({add})=>{
    add(slat,j%2?0x69cbb0:0x409d9c,0,-.042,0,.954,.095,depth*2-.12)
    add(slat,deep,0,-.085,depth,1,.151,.07)
  }))
  const strip=build(deck,({box})=>{
    box(bronze,0,.031,0,apron*2,.05,2*depth)
    for(const d of sides){
      box(gold,d*(apron-.045),.069,0,.09,.04,2*depth)
      for(let j=-2;j<=2;j++)for(const z of sides)
        box(cloud,d*.35,.075,j*.91+z*.101,.32,.028,.079,0,d*z*.69)
    }
  })
  const timer=build(deck,({box})=>box(coral,0,.09,0,.137,.035,depth*2),glow)
  build(deck,({box,disk})=>{
    disk(ink,0,(podium-.28)/2,-3.3,.77,podium+.28)
    disk(brass,0,podium-.053,-3.3,.82,.108)
    box(deep,0,-.29,-3.3,13.68,.31,.33)
    for(let j=-16;j<=16;j++)box(j%4?brass:cloud,j*.4,-.081,-3.32,.108,.16,.28)
  })
  const ram=group(deck)
  const wheel=build(ram,({disk,box})=>{
    disk(brass,0,0,0,.39,.19)
    for(let j=0;j<4;j++)box(brass,0,0,0,.14,.144,1,0,j*tau/8)
    disk(deep,0,.12,0,.22,.1)
  })
  const arrow=build(ram,({box})=>{
    for(const d of sides)box(0xffffff,-.105,.24,d*.201,.59,.116,.18,0,d*.79)
  },glow.clone())
  const ribs=list(3,j=>build(deck,({box})=>{
    box(j?brass:gold,0,0,0,.18,.13,2*depth-.12)
  }))
  // While the old gap pinches shut, mark both lips of the next opening.
  // The direction stamps sit on the solid slats beyond the outgoing lip.
  const warning=sides.map(side=>build(deck,({box})=>{
    box(ink,side*(span.width+.093),0,0,.18,.035,depth*2)
    for(let j=-4;j<=4;j++)box(coral,side*(span.width+.093),.028,j*.526,.17,.024,.29,0,side*.27)
  },glow))
  const turnSign=build(deck,({box})=>{
    for(let j=-1;j<=1;j++)for(const d of sides)
      box(gold,0,.14,j*1.57+d*.17,.53,.044,.135,0,d*.77)
  },glow)
  const armed=glass(T,1)
  armed.depthTest=false
  const boots=list(seats,i=>{
    const boot=build(deck,({box,ball})=>{
      for(const d of sides){
        ball(gold,d*.182,.072,0,.163,.107,.227)
        box(cloud,d*.246,.169,.12,.158,.057,.14,0,0,d*.4)
      }
    },armed)
    boot.renderOrder=8
    const dot=build(deck,({box})=>box(hue[i],0,0,0,.67,.041,.086),glow)
    return {boot,dot}
  })
  return (s,i,{pilot,local,f,px,pitch,lift,bounds})=>{
    const e=s.event,tick=e.decided||e.tick, seam=fanSeam(e)
    const {x,dir,half,bend,charge}=seam
    const left=clamp(x-half,-end,end),rightEdge=clamp(x+half,-end,end)
    for(const {side,cap,floor,fold} of halves){
      const edge=side<0?left:rightEdge
      floor.scale.x=end-side*edge
      floor.visible=floor.scale.x>0
      floor.position.x=(edge+side*end)/2
      fold.visible=half>0&&Math.abs(edge)<end
      fold.position.x=edge+side*.06
      cap.scale.x=s.players.some(p=>p.spring&&p.x*side>0)?.58:1
      cap.position.x=side*(end+.22*cap.scale.x)
    }
    bands.forEach((band,j)=>{
      const start=-end+j*.4, stop=start+.4
      const a=start<left?start:Math.max(start,rightEdge)
      const b=half&&start<left?Math.min(left,stop):stop
      band.visible=b>a
      band.position.x=(a+b)/2
      band.scale.x=Math.max(.001,b-a)
    })
    strip.visible=timer.visible=tick<retract
    timer.scale.z=Math.max(.001,1-tick/retract)
    const turn=bend?Math.PI*bend/48:0
    ram.position.set(x,.02+.46*Math.sin(turn),-3.31)
    wheel.rotation.y=x/.39
    arrow.rotation.y=turn+(dir<0?Math.PI:0)
    arrow.material.color.setHex(half?coral:mint)
    arrow.scale.setScalar(.64+charge/235)
    warning.forEach((edge,j)=>{
      edge.visible=!!bend&&Math.abs(x+sides[j]*(span.width+.19))<end
      edge.position.set(x,.08+.047*Math.sin(turn*5),0)
    })
    turnSign.visible=!!bend&&Math.abs(x+dir*1.49)<end
    turnSign.position.x=x+dir*1.16
    turnSign.scale.x=dir
    ribs.forEach((rib,j)=>{
      const lead=x+dir*(half+.13+j*.24)
      rib.visible=charge>0&&!bend&&Math.abs(lead)<end-.09
      rib.position.set(lead,.051+(.16-.05*j)*charge/120,0)
      rib.rotation.z=-dir*.48
    })
    const heads=[]
    s.players.forEach((p,j)=>{
      const {boot,dot}=boots[j]
      boot.visible=!!p.arm&&!p.out
      dot.visible=!!p.cooldown&&!p.out&&supported(p.x,seam)
      boot.position.set(p.x,.081,p.z+.23)
      dot.position.set(p.x,.113,p.z+.26)
      dot.scale.x=clamp(1-p.cooldown/span.recharge)
      const fall=p.out?clamp((e.tick-p.out)/21):0
      if(fall>=1)return
      const solo=j===e.solo
      const y=p.y+(solo?podium:0)-3.5*fall*fall
      const size=(solo?.71:seats>6?(local(j)?.49:.41):.562)*(1-.71*fall)
      const air=solo?0:y*lift/f.lift
      const base=p.out||!supported(p.x,seam)?-20:y-air
      const level=y*lift-p.z*pitch+1.08*f.lift*size
      heads[j]={x:p.x,y:level,r:size*(j===1?1.08:.87),below:!solo}
      pilot(j,p.x,y,p.z,size,{lean:solo?p.angle*.75:p.vx*5,depth:local(j)?2.4:0,
        stroke:p.arm?.41:0,noMarker:true},base)
    })
    labels(s,i,heads,px,...bounds,[{x,y:0,w:half*2+.35,h:2*depth*pitch}])
  }
}


// Rounded timber cases move as rigid shells. Separate opposing spring
// assemblies can lift and swing without changing the footprint.
function porter(deck,k){
  const {T,group,build,glow}=k
  const rig=group(deck)
  const legs=sides.map(side=>{
    const pair=build(rig,({box,ball})=>{
      for(const d of sides){
        box(ink,d*.656,.153,side*.215,.059,.291,.075)
        for(let j=0;j<3;j++)box(brass,d*.656,.102+j*.079,side*.215,.117,.045,.111)
        ball(deep,d*.656,.057,side*.215,.136,.071,.148)
      }
    })
    return {pair,side}
  })
  const shade=build(rig,({box})=>box(ink,0,.025,0,2,.019,1.06),glass(T,.43))
  let body,half
  return {rig,move(c,tick){
    if(half!==c.hx){
      if(body){
        rig.remove(body)
        body.geometry.dispose()
      }
      half=c.hx
      const {hx,hz,r,small}=c
      const outline=[]
      for(let j=0;j<4;j++)for(let q=0;q<=6;q++){
        const a=j*right+q*right/6
        outline.push([(j===0||j===3?1:-1)*(hx-r)+r*Math.cos(a),
          (j<2?1:-1)*(hz-r)+r*Math.sin(a)])
      }
      const timber=plate(T,outline,.49)
      body=build(rig,({add,box,ball})=>{
        add(timber,small?0xcb7438:0x805070,0,.255,0,1,1,1)
        box(small?0xf2a451:0xa36170,0,.736,0,2*hx-.16,.05,.93)
        for(const side of sides){
          box(bronze,side*(hx-.25),.534,0,.19,.548,1.081)
          box(gold,side*(hx-.25),.816,0,.074,.038,.986)
          box(cloud,side*.201,.804,.019,.589,.059,.105,0,side*.64)
          ball(ink,side*.168,.545,hz,.089,.099,.048)
          ball(cloud,side*.168,.577,hz+.04,.037)
        }
      })
    }
    rig.position.set(c.x,0,c.z)
    shade.scale.x=half
    for(const {pair,side} of legs){
      const a=tick*.28+c.id
      pair.scale.x=half
      pair.position.set(0,.098*Math.max(0,side*Math.sin(a)),side*.102*Math.cos(a))
    }
  }}
}

function migration(deck,view,k,seats){
  const {build,T,glow}=k
  const back=-4.8, front=4.8, a=porterDeck(back), b=porterDeck(front)
  const bed=plate(T,[[-a,back],[a,back],[b,front],[-b,front]],.39)
  build(deck,({add,box})=>{
    add(bed,ink,0,-.59,0,1,1,1)
    add(bed,0x297e8a,0,-.39,0,1,1,1)
    const angle=Math.atan2(b-a,front-back)
    for(const d of sides){
      box(gold,d*(a+b)/2,-.047,0,.115,.131,Math.hypot(b-a,front-back),0,d*angle)
      box(coral,0,-.078,d*front,porterDeck(d*front)*2,.157,.158)
      for(let j=0;j<13;j++){
        const z=back+.36+j*.74
        box(cloud,d*porterDeck(z),.017,z,.121,.041,.319,0,d*angle)
      }
    }
    box(ink,0,.031,-7.185,11.83,.26,1.82)
    for(const d of sides)box(brass,5.88*d,.203,-7.185,.145,.27,1.84)
    box(brass,0,.224,-8.056,11.79,.184,.102)
  })
  const belts=list(9,()=>build(deck,({box})=>{
    box(ocean,0,.005,0,6.13,.011,.062)
    for(const x of [-2.44,0,2.44])for(const d of sides)
      box(0x69b9b8,x+d*.177,.018,0,.432,.022,.078,0,d*.632)
  }))
  // Window slots show the next two publicly announced rows at their
  // true horizontal coordinates. No glimpse into the host's later waves.
  const windows=list(6,()=>build(deck,({box})=>{
    box(mint,0,.256,0,2,.15,.59)
    box(jade,0,.341,0,1.77,.034,.452)
    for(const d of sides)box(cloud,.86*d,.36,0,.063,.045,.453)
  },glow))
  const cases=[]
  return (s,i,{pilot,local})=>{
    const e=s.event,tick=e.decided||e.tick
    belts.forEach((belt,j)=>{
      belt.position.z=back+((tick*.024+j*1.067)%9.6)
      belt.visible=Math.abs(belt.position.z)<4.62
    })
    for(const w of windows)w.visible=false
    for(const {rig} of cases)rig.visible=false
    let n=0,m=0
    for(const c of porterCrates(e,tick)){
      if(c.eta>0){
        const w=windows[m++]
        w.visible=true
        w.position.set(c.x,0,-6.81-(m>3?.788:0))
        w.scale.set(c.hx,1,1-c.eta/201)
      }else if(c.z<front+c.hz){
        if(!cases[n])cases.push(porter(deck,k))
        const unit=cases[n++]
        unit.rig.visible=true
        unit.move(c,tick)
      }
    }
    s.players.forEach((p,j)=>{
      const fall=p.out?clamp((e.tick-p.out)/24):0
      if(fall>=1)return
      pilot(j,p.x,-3.3*fall*fall,p.z,porterRadius/.61*(1-.74*fall),{
        depth:local(j)&&!p.out?1.54:0,lean:clamp(p.vx*6,-.61,.61),
        stroke:fall,headPitch:-.78
      })
    })
  }
}
