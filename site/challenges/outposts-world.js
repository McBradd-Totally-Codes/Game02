import { trayAt, channels, pipes, detour, pipeRadius, shutterHalf, shutterAt, groundAt, frostAt,
  bends, finishLine, tunnels, rootsAt, reach } from './outposts.js'
import { bay } from './tremors-world.js'

const ink=0x122342, steel=0x38577d, cream=0xfff6db, gold=0xffd53d, amber=0xff922c
const coral=0xff415c, mint=0x58ffae, blue=0x24ceff, teal=0x127677, ice=0xb5f9ff
const sides=[-1,1], tau=2*Math.PI
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const limit=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))

function label(parent,{T}){
  const c=document.createElement('canvas')
  c.width=512
  c.height=96
  const pen=c.getContext('2d'), map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const m=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  parent.add(m)
  m.renderOrder=20
  let last
  return (text,x,y,z,h,tint=cream)=>{
    m.visible=!!text
    if(!text)return
    m.position.set(x,y,z)
    const w=Math.min(512,58+49*text.length)
    m.scale.set(w*h*parent.scale.y/(96*parent.scale.x),h,1)
    const key=text+tint
    if(key===last)return
    last=key
    pen.clearRect(0,0,512,96)
    pen.beginPath()
    pen.roundRect(5,5,w-10,86,38)
    pen.fillStyle='#101935'
    pen.fill()
    pen.strokeStyle='#'+tint.toString(16).padStart(6,'0')
    pen.lineWidth=9
    pen.stroke()
    pen.fillStyle='#fffbed'
    pen.font='68px Lilita, system-ui'
    pen.textAlign='center'
    pen.textBaseline='middle'
    pen.fillText(text,w/2,51,w-37)
    map.repeat.x=w/512
    map.needsUpdate=true
  }
}

// Local coordinates use the simulation's x and z axes. Keep the world pilot
// and the cursor on the same surface when a course is tilted or compressed.
function rig(base,f,s,seat){
  const {x:left,y:up,z:depth}=base.position,{x:sx,y:sy,z:sz}=base.scale
  return (i,x,y,z,size,ground=y,slope=0)=>{
    f.pilots[i]={x:left+x*sx,y:up+y*sy,z:depth+z*sz,ground:up+ground*sy,
      scale:size*sy,noMarker:true}
    if(i!==seat)return
    const p=s.players[i], q=f.lift/f.pitch
    const projected=sz+q*sy*slope
    f.pointer={sx:1/sx,sz:1/projected,x:p.x-x-left/sx,
      z:p.z-(depth+z*sz-(up+ground*sy)*q)/projected}
  }
}

function chevron(box,tint,x,y,z,r,turn=0){
  for(const d of sides)box(tint,x+d*r*.36*Math.cos(turn),y,z-d*r*.36*Math.sin(turn),
    .32*r,.045,1.23*r,0,turn+d*.81)
}

// A little weather vane on each installation. The cups spin independently
// of the simulation. Only the direction marks on the decks indicate motion.
function vane(root,{build,group},x,z){
  build(root,({disk,ball})=>{
    disk(ink,x,.33,z,.075,.79)
    disk(amber,x,.21,z,.16,.38)
    ball(cream,x,.73,z,.103)
  })
  const head=group(root,x,.75,z)
  build(head,({box,ball})=>{
    for(let i=0;i<3;i++){
      const a=tau*i/3,b=.31*Math.sin(a),c=.31*Math.cos(a)
      box(ink,b/2,0,c/2,.06,.06,.36,0,a)
      ball(i?cream:coral,b,0,c,.12,.09,.12)
    }
  })
  return t=>head.rotation.y=t*4
}

export function props(root,id,seats,k){
  const weather=bay(root,id,k)
  const individual=id==='vapor'||id==='gondola'
  const views=[]
  return (s,t,seat,f)=>{
    weather(s,t,f)
    const height=f.ceiling-f.floor, mid=(f.ceiling+f.floor)/2
    const split=individual&&s.local, stack=split&&height>f.width*1.16
    const w=f.width/(split&&!stack?2:1), h=height/(stack?2:1)
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const v of views)v.base.visible=false
    for(const [j,i] of (split?[0,1]:[seat]).entries()){
      if(!views[j]){
        const base=k.group(root)
        views.push({base,scene:{vapor,gondola,tiller,warren}[id](base,k,seats)})
      }
      const {base,scene}=views[j]
      const x=split&&!stack?sides[j]*w/2:0, y=mid-(stack?sides[j]*h/2:0)
      // Fit the usable rectangle between the real HUD and touch controls.
      const depth=limit(h/w*scene.width/scene.depth,scene.minDepth,1.12)
      const north=scene.north*depth*f.pitch+scene.rise*f.lift
      const south=scene.south*depth*f.pitch+scene.drop*f.lift
      const scale=Math.min(w/scene.width,h/(north+south))
      base.visible=true
      const span=individual?limit(w/(scene.width*scale),1,1.45):1
      base.scale.set(scale*span,scale,scale*depth)
      base.position.set(x,0,((north-south)*scale/2-y)/f.pitch)
      scene.draw(s,t,i,rig(base,f,s,seat),f,scale*f.unit)
    }
  }
}

function vapor(root,k){
  const {T,group,build,glow}=k
  const slope=groundAt(1), hill=group(root)
  hill.rotation.x=Math.atan(slope)
  hill.scale.z=Math.hypot(1,slope)
  const edge=2.45
  // The walkable edge of each deck meets the exact water boundary. Keep
  // the brighter, narrower walkways continuous all the way across.
  build(hill,({box,ball,add})=>{
    const deck=(a,b)=>{
      const z=-(a+b)/2
      box(ink,0,-.27,z,5.09,.42,b-a)
      box(teal,0,-.092,z,edge*2,.184,b-a)
      for(const d of sides){
        box(0x51b489,1.65*d,.007,z,.046,.015,b-a-.03)
        for(let i=0;i<3;i++)box(0x38a586,d*.54,.009,z+i*.32-.32,.11,.02,.15)
      }
    }
    deck(-.38,channels[0].start)
    deck(channels[0].end,channels[1].start)
    deck(channels[1].end,8.25)
    for(const {start,end,side} of channels){
      const x=side*(detour+edge)/2,z=-(start+end)/2
      box(ink,0,-.35,z,5,.34,end-start+.1)
      box(0x0f92c7,0,-.15,z,5,.12,end-start+.06)
      for(let i=0;i<13;i++)box(ice,(i-6)*.34,-.08,z+.31*Math.sin(i*7),.18,.016,.047)
      box(amber,x,-.11,z,edge-detour,.22,end-start+.06)
      for(const d of sides){
        box(gold,x,.011,z+d*.56,edge-detour,.03,.22)
        chevron(box,cream,x,.026,z+d*.22,.23)
      }
      for(let i=-5;i<=5;i++)if(i*side<4){
        for(const d of sides)box(ice,.41*i,.016,z+d*.63,.23,.027,.056)
      }
    }
    for(const d of sides){
      // Glasshouse ribs, green peppers and beds of paired solar leaves.
      box(ink,d*2.74,-.18,-3.94,.52,.46,8.72)
      box(0x30bea3,d*2.51,.06,-3.94,.09,.16,8.73)
      for(let i=0;i<6;i++){
        const z=-.38-1.42*i,x=d*2.84
        box(steel,x,.16,z,.48,.43,.85)
        for(const a of sides)ball(i%2?0x69d746:0x44df97,x+a*.144,.43,z,.117,.36,.18,-a*.48)
        ball(i%2?amber:coral,x,.49,z+.17,.137)
        box(cream,d*2.62,.19,z+.6,.118,.51,.118)
      }
    }
    for(const {x,d} of pipes){
      add(new T.CylinderGeometry(1,1,1,16),ink,x,.13,-d,pipeRadius,.31,pipeRadius)
      ball(amber,x,.32,-d,pipeRadius,.16,pipeRadius)
      box(cream,x,.46,-d,.28,.05,.06)
    }
    box(ink,0,.11,-8.25,1.5,.29,.55)
    box(mint,0,.284,-8.25,.84,.072,.55)
    for(const d of sides){
      box(ink,.54*d,.28,-8.16,.24,.69,.27)
      box(mint,.54*d,.63,-8.16,.21,.075,.26)
    }
    for(const z of [-.86,-3.56,-6.97,-7.54])chevron(box,mint,0,.036,z,.42)
  })
  const spin=vane(hill,k,1.97,-7.77)
  const slides=channels.map(({start,end},i)=>{
    const rail=group(hill,0,0,-(start+end)/2)
    build(rail,({box})=>{
      box(ink,0,-.025,0,shutterHalf*2,.17,end-start)
      box(gold,0,.066,0,shutterHalf*2-.09,.086,end-start-.09)
      for(const d of sides)for(const r of sides)box(amber,d*.49,.115,r*.31,.19,.023,.16)
    })
    const mark=build(rail,({box})=>chevron(box,ink,0,.134,0,.38),glow)
    const ridden=build(rail,({box})=>{
      for(const d of sides)box(mint,d*(shutterHalf-.07),.122,0,.125,.043,end-start)
    },glow)
    return (time,rider)=>{
      rail.position.x=shutterAt(i,time)
      mark.rotation.y=shutterAt(i,time+.001)>rail.position.x?-tau/4:tau/4
      ridden.visible=rider===i
    }
  })
  const drift=group(hill)
  build(drift,({box,add})=>{
    const crystal=new T.DodecahedronGeometry()
    box(0x186fe0,0,.155,.18,5.03,.22,.33)
    for(let i=-8;i<=8;i++){
      const r=.14+.05*Math.cos(i*8)
      add(crystal,i%2?blue:ice,i*.292,.213,.23,r,.33-r*.6,.19)
    }
    box(cream,0,.28,.035,5,.055,.064)
    for(let i=-2;i<=2;i++)chevron(box,ink,i*.9,.477,.275,.224)
  })
  build(hill,({box})=>{
    box(ink,0,-.157,1.34,4.85,.235,2.12)
    for(let i=-8;i<=8;i++)box(steel,i*.275,-.017,1.36,.131,.064,1.86)
  })
  const frost=build(hill,({box})=>box(blue,0,.155,.5,4.97,.01,1),
    new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.53,depthWrite:false}))
  const call=label(root,k), tag=label(root,k)
  return {width:6.65,depth:10,north:8.42,south:2.49,rise:3.16,drop:.45,minDepth:.64,
    draw(s,t,i,pose,f,px){
      const p=s.players[i],time=Math.min(792,p.caughtTick??p.finish??s.event.tick)/60
      spin(t)
      for(const slide of slides)slide(time,p.rider)
      const front=frostAt(time)
      drift.position.z=-front
      frost.position.z=-front
      frost.scale.z=Math.max(.001,front+2.31)
      const feet=p.y+(p.rider>=0?.122:p.finish?.314:.027)
      pose(i,p.x,feet,p.z,.56,feet,slope)
      const size=limit(17/px,.49,.87)
      tag(s.local?'P'+(i+1):'',-2.64,.1,.12,size,k.hue[i])
      const outcome=p.finish?'Escaped':p.caught?'Caught':''
      call(outcome,0,.88,p.z<-4?-2.1:-5.63,size*1.35,p.finish?mint:coral)
    }}
}

function freight(root,k,index){
  const {build,group,glow}=k
  const carriage=group(root,0,0,-2*index), pivot=group(carriage)
  build(carriage,({ball,box})=>{
    box(ink,0,-.31,0,.24,.54,1.23)
    ball(ink,0,-.155,.593,.204)
    ball(gold,0,-.139,.676,.137)
  })
  build(pivot,({box})=>{
    box(ink,0,-.13,0,1.61,.257,1.14)
    box(amber,0,-.081,0,1.6,.152,1.1)
    box(steel,0,-.024,0,1.41,.051,.94)
    for(const d of sides)for(let j=-1;j<=1;j++)box(cream,d*.749,.009,.285*j,.082,.036,.146)
  })
  const strip=build(pivot,({box})=>{
    for(const d of sides)box(cream,0,.024,d*.471,1.46,.062,.095)
  },glow.clone())
  const arrow=build(pivot,({box})=>{
    chevron(box,cream,0,.042,0,.43)
  },glow)
  const outside=build(carriage,({box})=>{
    box(ink,0,0,0,.508,.089,.695)
    chevron(box,cream,0,.066,0,.326)
  },glow)
  const cross=build(pivot,({box})=>{
    for(const d of sides)box(coral,0,.061,0,.157,.06,.81,0,d*.79)
  },glow)
  return (time,p)=>{
    const deck=trayAt(index,time)
    const peel=index<p.tray-1?1:index<p.tray?limit((time-p.landed/60)*3.1):0
    carriage.visible=peel<1
    carriage.position.x=deck.x
    carriage.position.y=-1.54*peel
    pivot.rotation.z=deck.bank+peel*1.32
    arrow.visible=!deck.steep
    arrow.rotation.y=deck.dx>0?-tau/4:tau/4
    outside.visible=index===p.tray+1
    outside.position.set(Math.sign(deck.dx)*1.112,0,0)
    outside.rotation.y=arrow.rotation.y
    cross.visible=deck.steep
    strip.material.color.setHex(deck.steep?coral:index===p.tray+1?mint:gold)
  }
}

// A scrolling channel. Integrate each bend into a lateral displacement,
// then center the water on the boat. The sign travels with the turn.
function canal(root,{build,group,glow}){
  const course=d=>bends.reduce((x,b)=>{
    const v=limit((d-b.start)/(b.end-b.start))
    return x+b.turn*1.57*v*v*(3-2*v)
  },0)
  const bed=build(root,({box,ball})=>{
    box(ink,0,-.51,0,7.26,.51,.85)
    box(0x127bb4,0,-.239,0,6.33,.153,.79)
    for(const d of sides){
      box(0x41d8da,d*2.57,-.155,0,.25,.053,.79)
      box(teal,d*3.1,-.083,0,.87,.29,.82)
      ball(0x7cca45,d*3.14,.09,0,.396,.221,.364)
      for(const a of sides)ball(a<0?0xc7ed41:0x8dd237,3.19*d+a*.11,.29,.02,.09,a<0?.46:.29,.109,-a*.24)
      box(0x4cbee4,d*2.05,-.138,d*.16,.26,.058,.094)
    }
  })
  const rows=[bed,...list(16,()=>{const row=bed.clone();root.add(row);return row})]
  const turns=bends.map(b=>{
    const marker=group(root)
    build(marker,({box})=>{
      box(ink,0,.014,0,1.52,.19,.98)
      for(const d of sides)chevron(box,gold,d*.272,.152,0,.485,-b.turn*tau/4)
    },glow)
    return marker
  })
  const line=build(root,({box,ball})=>{
    for(let i=-8;i<=8;i++)for(const j of [0,1])
      box((i+j)%2?ink:cream,i*.29,-.053,j*.26,.296,.121,.265)
    for(const d of sides){
      box(ink,d*2.54,.25,0,.164,1,.167)
      ball(mint,d*2.54,.816,0,.205)
    }
  })
  return (distance,bend)=>{
    const offset=course(distance)
    const at=(m,d,z)=>{
      m.visible=z>=-4.88&&z<=4.71
      m.position.set(course(d)-offset,0,z)
    }
    rows.forEach((m,i)=>{
      const z=i*.591-5.38+(distance/.85)%.591
      at(m,distance+(1.1-z)*.85,z)
      m.rotation.y=Math.round((distance/.85-z)/.591)%2?Math.PI:0
    })
    turns.forEach((m,i)=>{
      const d=bends[i].start
      at(m,d,1.1-(d-distance)/.85)
      // The next instruction becomes relevant once the previous turn ends.
      m.visible&&=i===bend&&distance<d-.74
    })
    at(line,finishLine,1.1-(finishLine-distance)/.85)
  }
}

function bellows(root,k){
  const {group,build,glow}=k
  const pedal=group(root)
  build(pedal,({disk,ring})=>{
    disk(ink,0,.04,0,.551,.122)
    disk(amber,0,.192,0,.431,.333)
    for(let i=0;i<3;i++)ring(gold,0,.133+i*.095,0,.422,.046)
    disk(ink,0,.387,0,.477,.093)
  })
  const rim=build(pedal,({ring})=>ring(0xffffff,0,.436,0,.474,.065),glow.clone())
  return (x,p,t,tick,tint)=>{
    pedal.visible=!!p
    if(!p)return
    const used=p.pump>t.wave*84, age=tick-p.pump
    const pulse=1-limit((tick-t.wave*84)/25)
    const h=used?.41+.37*limit(age/26):1+pulse*.53
    pedal.position.x=x
    pedal.scale.y=h
    rim.material.color.setHex(used?steel:pulse>.5?mint:tint)
    return .47*h
  }
}

function tiller(root,k,seats){
  const {build,group,glow,hue}=k, trio=seats%2
  const scroll=canal(root,k)
  const boat=group(root,0,.328,1.1)
  build(boat,({box,ball})=>{
    ball(ink,0,-.357,.04,2.18,.284,1.12)
    box(0xaa4b31,0,-.134,0,4.11,.27,1.85)
    for(let i=-4;i<=4;i++)box(i%2?gold:amber,0,-.051,i*.216,4.2-Math.abs(i)*.077,.127,.213)
    for(const d of sides){
      box(ink,d*1.67,.014,0,.125,.084,1.88)
      for(const end of sides)box(cream,d*1.67,.069,end*.64,.137,.039,.112)
      ball(0xbcea56,d*2.009,.032,0,.235,.21,1.01)
      ball(0x60bf38,d*2.054,.121,-.786,.211,.231,.432)
      ball(cream,d*2.047,.209,-.89,.142)
      ball(ink,d*2.047,.291,-.824,.069)
    }
  })
  const keel=group(boat,0,0,.917)
  build(keel,({box,ball})=>{
    box(ink,0,-.041,.452,.158,.151,1.11)
    ball(ink,0,-.041,.874,.321,.259,.39)
    ball(gold,0,.021,.906,.253,.244,.313)
  })
  const splash=build(root,({ball})=>{
    for(const d of sides)for(let i=0;i<5;i++)
      ball(i%2?ice:blue,d*(2.011+i*.091),.017,1.68+i*.19,.167-i*.022,.14,.24)
  },glow)
  const danger=build(root,({box})=>{
    for(let i=-1;i<=1;i++)box(coral,0,.346,1.04+i*.46,.42,.24,.175,0,i*.62)
  },glow)
  const pods=list(trio?3:2,()=>({pump:bellows(boat,k),tag:label(root,k)}))
  const cue=label(root,k)
  build(root,({box})=>{
    box(ink,0,.072,4.27,5.31,.244,.44)
    box(steel,0,.204,4.27,5,.083,.24)
    for(const d of sides)box(coral,d*2.39,.227,4.27,.19,.093,.276)
  })
  const timer=build(root,({box})=>box(mint,.5,.272,4.27,1,.085,.232),glow)
  timer.position.x=-2.5
  const weight=build(root,({ball})=>ball(gold,0,.347,4.27,.217))
  return {width:10.99,depth:8.86,north:4.89,south:4.55,rise:.97,drop:.12,minDepth:.69,
    draw(s,time,i,pose,f,px){
      const e=s.event, t=e.teams[s.players[i].crew], tick=t.finish??e.tick
      const bend=bends[t.bends], warn=bend&&bend.start-t.distance<t.speed*.85
      const tilt=-t.roll*.225, angle=Math.sin(tilt), cosine=Math.cos(tilt)
      scroll(t.distance,t.bends)
      boat.rotation.z=tilt
      keel.rotation.y=-t.rudder*.92
      splash.visible=t.speed>.25&&!t.finish
      splash.position.z=.082*Math.sin(time*19)
      splash.scale.y=1+t.surge*1.42
      danger.visible=Math.abs(t.roll)>.72||tick-t.scrape<24
      danger.position.x=(Math.sign(t.roll)||1)*2.48
      const scraped=tick-t.scrape<24
      const next=bend?(warn?'Lean ':'Next ')+(bend.turn<0?'left':'right'):'Straight'
      cue(t.finish?'Finished':scraped?'Scrape!':next,0,.42,-3.93,
        limit(21/px,.645,1.22),scraped?coral:warn?gold:mint)
      timer.scale.x=Math.max(.001,5*(1-(tick-t.wave*84)/84))
      weight.position.x=2.37*limit(t.roll/1.1,-1,1)
      pods.forEach(({pump,tag},j)=>{
        const seat=t.seats[j]
        if(seat==null){pump(0,null);return tag('')}
        const p=s.players[seat], x=(j-(t.seats.length-1)/2)*(t.seats.length===3?1.34:1.89)
        const h=pump(x,p,t,tick,hue[seat])
        pose(seat,x*cosine-h*angle,boat.position.y+x*angle+h*cosine,1.1,.83)
        f.pilots[seat].lean=p.lean
        f.pilots[seat].stroke=1-limit((tick-p.pump)/22)
        const used=p.pump>t.wave*84
        const name=i===seat&&!s.local?'You':'P'+(seat+1)
        const compact=t.seats.length===3&&px<30
        tag(name+(used&&!compact?'✓':''),x*1.55,.085,2.83,limit(16/px,.52,.77),used?mint:hue[seat])
      })
    }}
}

function gondola(root,k){
  const {group,build,glow}=k
  build(root,({box,ball,disk})=>{
    // Counterweight rails sit low in the gorge, leaving the gap visible.
    box(ink,0,-1.54,-5.5,6.04,.54,10.8)
    box(0x204975,0,-1.28,-5.4,5.68,.092,10.55)
    for(const d of sides){
      box(steel,d*2.89,-.62,-5,.31,1.09,10.82)
      for(let i=1;i<=4;i++){
        box(ink,0,-.612,-2*i,5.69,.142,.22)
        box(0x5782a6,0,-.528,-2*i,5.69,.042,.122)
        box(ink,d*2.82,-.143,-2*i,.47,.65,.81)
        ball(amber,d*2.82,.171,-2*i,.164)
      }
      for(let i=0;i<10;i++)box(0x2d6597,1.83*Math.sin(i*23+d),-1.201,-i-.5,.48,.034,.09)
    }
    for(const i of [0,5]){
      const w=trayAt(i,0).half*2,z=-2*i
      box(ink,0,-.551,z,w,1.07,1.29)
      box(i?mint:gold,0,-.123,z,w,.216,1.27)
      box(teal,0,-.033,z,w-.19,.065,1.08)
      for(const d of sides)chevron(box,cream,d*.84,.027,z,.37)
    }
    for(let i=-6;i<7;i++)box(i%2?cream:ink,i*.23,.021,-9.55,.228,.044,.184)
    for(const d of sides){
      disk(ink,d*2.11,-.167,-10,.513,1.27)
      disk(coral,d*2.11,.232,-10,.453,.63)
      disk(cream,d*2.11,.246,-10,.46,.14)
      disk(ink,d*2.11,.565,-10,.491,.141)
      ball(gold,d*2.11,.66,-10,.324)
    }
  })
  const spin=vane(root,k,2.79,-.11)
  const decks=list(4,j=>freight(root,k,j+1))
  // Project both boots to the next moving surface. The ring tells whether
  // this x will still be safe on arrival, without assuming any midair input.
  const boots=group(root)
  build(boots,({disk,ball})=>{
    disk(ink,0,0,0,.312,.057)
    for(const d of sides)ball(cream,d*.105,.029,0,.073,.026,.159)
  },glow)
  const rim=build(boots,({ring})=>ring(0xffffff,0,.02,0,.324,.051),glow.clone())
  const call=label(root,k), tag=label(root,k)
  return {width:6.96,depth:11,north:10.57,south:.85,rise:2.16,drop:.37,minDepth:.76,
    draw(s,t,i,pose,f,px){
      const p=s.players[i],time=Math.min(792,p.fallen??p.finish??s.event.tick)/60
      spin(t)
      for(const deck of decks)deck(time,p)
      boots.visible=!p.finish
      if(boots.visible){
        const index=p.tray+1,deck=trayAt(index,time)
        const arrival=p.fallen?time:p.jump==null?time+.7:(p.jump+42)/60
        const future=trayAt(index,arrival)
        const dx=p.x-deck.x, over=Math.abs(dx)<=deck.half
        boots.rotation.z=over?deck.bank:0
        boots.position.set(p.x,.125+(over?dx*Math.tan(deck.bank):0),-index*2)
        const ready=!future.steep&&Math.abs(p.x-future.x)<=future.half
        rim.material.color.setHex(ready?mint:coral)
      }
      const floor=p.jump==null?p.y:Math.min(0,p.y)
      const drop=p.fallen?limit((s.event.tick-p.fallen)/28):0
      const y=p.fallen?limit(p.y,-.42,.42)-drop:p.y
      pose(i,p.x,y+.038,p.z,.61-.21*drop,p.fallen?y:floor)
      const size=limit(18/px,.52,.95)
      tag(s.local?'P'+(i+1):'',-2.38,.18,.06,size,k.hue[i])
      const reason=p.fallen?(trayAt(p.tray+1,time).steep?'Steep!':'Missed'):p.finish?'Tower!':''
      call(reason,0,.63,p.z<-5?-2.75:-7.4,size*1.25,p.finish?mint:coral)
    }}
}

function tunnel(root,k,lane){
  const {build,group,T,glow}=k
  const {x,z}=tunnels[lane]
  const tube=group(root,x,0,z)
  tube.rotation.y=-Math.sign(x)*tau/4
  const length=x?.87:.99
  const cylinder=new T.CylinderGeometry(1,1,1,16)
  build(tube,({add,box,ring})=>{
    box(ink,0,-.073,-length*.5-.14,.454,.128,length+.15)
    for(const d of sides)box(0x41acd1,d*.18,.044,-length*.5-.15,.046,.055,length)
    add(cylinder,steel,0,.108,-length,.212,.173,.212,tau/4)
    add(cylinder,ink,0,.108,-length+.084,.165,.044,.165,tau/4)
    ring(ink,0,.028,0,reach,.049)
  })
  build(tube,({add})=>add(cylinder,blue,0,.102,-length/2-.113,.179,length-.19,.179,tau/4),
    new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.23,roughness:.17,depthWrite:false}))
  const ring=build(tube,({ring})=>ring(0xffffff,0,.055,0,reach,.027),glow.clone())
  const vine=group(tube,0,.122,-length)
  build(vine,({add,ball})=>{
    add(cylinder,coral,0,0,.5,.091,1,.096,tau/4)
    for(let j=0;j<4;j++){
      const d=j%2?1:-1
      ball(amber,d*.074,.02,.125+.235*j,.061,.049,.107,d*.69)
    }
  })
  const bite=group(tube)
  build(bite,({ball,box})=>{
    ball(0xbc193c,0,0,0,.155,.135,.166)
    for(const d of sides){
      ball(gold,d*.061,.094,.059,.045)
      ball(ink,d*.061,.122,.081,.023)
      box(ink,d*.067,.134,.029,.106,.027,.023,0,d*.35)
    }
  })
  return (t,tick,roots)=>{
    const root=roots.find(r=>r.lane===lane), delay=t.retract[lane]-tick
    const growth=root?limit((tick-root.start)/(root.due-root.start)):0
    const retreat=limit((delay-84)/36)
    const extent=(root?.due===tick?1.18:.14+.79*growth)
    const amount=delay>0?.79*retreat:extent
    vine.visible=bite.visible=!!root||retreat>0
    vine.scale.z=Math.max(.001,length*amount)
    bite.position.set(0,.127,-length+length*amount)
    ring.material.color.setHex(root?(growth>.65?coral:gold):delay>0?mint:steel)
  }
}

function cutter(root,k){
  const {build,group,glow}=k
  const tool=group(root)
  const blades=sides.map(d=>build(tool,({box,ball})=>{
    box(cream,0,0,-.068,.038,.039,.225)
    ball(gold,0,0,.064,.034)
  },glow))
  const aim=build(root,({ring})=>ring(0xffffff,0,0,0,1,.068),glow.clone())
  const cursor=build(root,({box})=>chevron(box,0xffffff,0,0,0,.124),glow.clone())
  return (p,tint,ready,j)=>{
    tool.visible=cursor.visible=!!p
    aim.visible=!!p&&p.intent>=0
    if(!p)return
    const target=tunnels[p.intent]
    const angle=target?Math.atan2(p.x-target.x,p.z-target.z):0
    const offset=.22
    tool.position.set(p.x-offset*Math.sin(angle),.122,p.z-offset*Math.cos(angle))
    tool.rotation.y=angle
    blades.forEach((blade,i)=>blade.rotation.y=sides[i]*(p.cooldown?.044:.57))
    cursor.position.set(p.x,.065,p.z+.228)
    cursor.material.color.setHex(p.cooldown?steel:tint)
    if(target){
      aim.position.set(target.x,.079+j*.011,target.z)
      aim.scale.setScalar(.179+.039*j)
      aim.material.color.setHex(ready?mint:tint)
    }
  }
}

function warren(root,k,seats){
  const {build,group,glow,hue}=k
  build(root,({box,ball,disk})=>{
    box(ink,0,-.249,0,3.3,.375,2.69)
    box(0x956040,0,-.152,0,3.26,.238,2.66)
    box(teal,0,-.058,0,3.09,.116,2.49)
    for(const {x,z} of tunnels){
      disk(ink,x,.003,z,reach,.023)
      disk(0x214c5a,x,.016,z,reach-.032,.021)
    }
    for(const d of sides){
      for(let i=0;i<3;i++){
        const z=d*(.58+.24*i)
        for(const a of sides)ball(i%2?0x5bd977:0x92dc45,a*1.556,.052,z,.081,.119,.111,-a*.39)
      }
      for(let j=0;j<6;j++)box(0x52a689,d*(.48+.131*j),.01,.92,.06,.022,.045)
    }
    disk(ink,0,.046,.094,.261,.077)
    disk(amber,0,.096,.094,.214,.109)
  })
  const sprout=group(root,0,.122,.094)
  build(sprout,({ball,box})=>{
    ball(0xdbed47,0,.147,0,.176,.174,.174)
    for(const d of sides){
      ball(d>0?0x87ed38:0x2ec76b,d*.091,.345,0,.073,.144,.07,-d*.951)
      ball(ink,d*.067,.252,.105,.022,.033,.028)
      ball(coral,d*.105,.201,.128,.032,.018,.016)
    }
    box(ink,0,.211,.146,.048,.014,.019)
  })
  const tracks=tunnels.map((_,i)=>tunnel(root,k,i))
  const tools=list(seats%2?3:2,()=>({draw:cutter(root,k),tag:label(root,k)}))
  const warning=label(root,k)
  const flash=build(root,({ring})=>ring(coral,0,.181,.094,.24,.044),glow)
  return {width:4.43,depth:3.73,north:1.94,south:1.86,rise:.51,drop:.21,minDepth:.92,
    draw(s,time,i,pose,f,px){
      const t=s.event.teams[s.players[i].crew], tick=t.breach??s.event.tick
      const roots=rootsAt(t,tick)
      for(const track of tracks)track(t,tick,roots)
      sprout.rotation.z=t.breach?1.12:.09*Math.sin(time*5)
      flash.visible=!!t.breach
      const size=limit(17/px,.214,.342)
      warning(t.breach?'Breach!':tick===840?'Intact!':'',0,.148,-1.47,size*1.32,t.breach?coral:mint)
      tools.forEach(({draw,tag},j)=>{
        const seat=t.seats[j], p=s.players[seat]
        if(!p){draw(null);return tag('')}
        const ready=!p.cooldown&&roots.some(({lane})=>{
          const r=tunnels[lane]
          return tick>=t.retract[lane]&&Math.hypot(r.x-p.x,r.z-p.z)<=reach
        })
        draw(p,hue[seat],ready,j)
        const own=s.local?seat<2:seat===i
        // Players can share a cut point. Fan the other helmets out, keeping
        // the local pointer, cutters and reach indicators on the true spot.
        let dx=0
        if(seat!==i){
          const pilot=s.players[i]
          const near=Math.hypot(p.x-pilot.x,p.z-pilot.z)
          const step=(j-t.seats.indexOf(i)+t.seats.length)%t.seats.length
          dx=(step===1?1:-1)*Math.max(0,.331-near)
          if(!dx&&t.seats.length===3){
            const other=s.players[t.seats.find(n=>n!==seat&&n!==i)]
            const gap=Math.hypot(p.x-other.x,p.z-other.z)
            dx=(step===1?1:-1)*Math.max(0,.323-gap)/2
          }
        }
        pose(seat,p.x+dx,.048,p.z,own?.316:.267)
        f.pilots[seat].stroke=1-limit((tick-p.cut)/18)
        f.pilots[seat].depth=Math.max(0,1-Math.hypot(p.x,p.z-.09)*1.64)*root.scale.y*.55
        const name=own&&!s.local?'You':'P'+(seat+1)
        const status=ready?' Cut':p.cooldown?' …':p.helped?' ✓':''
        tag(name+status,(j-(t.seats.length-1)/2)*1.31,.015,1.574,
          Math.min(size,t.seats.length===3?.289:.342),ready?mint:hue[seat])
      })
    }}
}
