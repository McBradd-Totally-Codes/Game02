import { dimpleFace } from './rimworks.js'

const ink=0x171638, iron=0x423459, ironBlue=0x486387, metal=0x97becc
const copper=0xcd6231, brass=0xffa02c, sun=0xffdc4b, cream=0xfff4d5
const aqua=0x49ebff, mint=0x61ffc9, red=0xff3657, jade=0x12687b
const sides=[-1,1], tau=Math.PI*2, quarter=tau/4
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
const impact=(tick,start,span=14)=>start>=0?1-clamp((tick-start)/span):0

function cut(T,points,depth=.08,bevel=0){
  const shape=new T.Shape()
  points.forEach(([x,y],j)=>shape[j?'lineTo':'moveTo'](x,y))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
}

// A view across the caldera, with Palm Bay and the tiny launch station
// visible through the low saddle. Keep every layer behind the deepest rig.
export function volcano(root,id,{T,group,build,glow}){
  const gems=['scarline','geode','facet','prismpress'].includes(id)
  const dusk=['sipper','drumfoot','tessera','capstan'].includes(id)
  const [sky,bay,distant,lip,rim,rock,light,heat]=dusk?
    [0x57428b,0x45578d,0x41376c,0x7061a6,0x372751,0x241f40,0xea6c99,0x8f3a69]:gems?
    [0xb46b87,0x3e718b,0x68456c,0x91588b,0x482e58,0x291f44,0xf57da5,0xa34666]:
    [0xf8956a,0x5295ad,0x894967,0xbd5864,0x60304b,0x382141,0xffaa51,0xd84242]
  const world=group(root),layers=group(world)
  const slab=new T.BoxGeometry(), chip=new T.DodecahedronGeometry(1)
  const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  // Each extrusion spans the full viewport, including letterboxed HUD areas.
  build(layers,({add})=>{
    const ridge=(color,z,points)=>add(cut(T,[...points,[15,-18],[-15,-18]]),color,0,0,z,1,1,1)
    add(slab,sky,0,0,-3,32,42,.02)
    add(slab,bay,0,-5.92,-2.8,32,20,.02)
    for(let j=0;j<42;j++)add(slab,j%3?metal:sky,
      5.94*Math.sin(6*j+3),3.77-.17*(j%10),-2.65,.17+.08*(j%6),.034,.04)
    const crest=list(31,j=>[j-15,2.49-.052*(j-15)**2+.22*Math.sin(j*4.2)])
    ridge(distant,-2.4,crest)
    ridge(lip,-2.12,crest.map(([x,y],j)=>[x,y-.39+.23*Math.sin(j*2.3)]))
    ridge(rim,-1.85,crest.map(([x,y],j)=>[x,y-.61+.22*Math.sin(j*2.3)]))
    // Narrow seams of molten rock break through the dark foreground.
    const lower=list(49,j=>[(j-24)*.625,-3.9+.043*(j-24)**2*.39+.22*Math.cos(j*2.19)])
    ridge(heat,-1.54,lower.map(([x,y])=>[x,y+.19]))
    ridge(light,-1.3,lower)
    ridge(rock,-1.1,lower.map(([x,y],j)=>[x,y-.095-.12*(1+Math.cos(j*4))]))
  },glow)
  const islands=sides.map(d=>{
    const island=group(world)
    island.rotation.x=.38
    build(island,({ball,disk,box,add})=>{
      ball(0x8cc8cd,0,0,0,1.8,.04,1.1)
      ball(d>0?ironBlue:0xffce88,0,.025,0,1.56,.2,.91)
      if(d>0){
        disk(iron,0,.21,0,.846,.099)
        disk(0xffbf6a,0,.27,0,.709,.046)
        ball(cream,0,.87,0,.303,.63,.303)
        ball(0xef5956,0,1.31,0,.271,.36,.271)
        ball(ink,0,.91,.233,.167,.17,.109)
        ball(aqua,0,.91,.282,.12,.12,.091)
        for(const sign of sides)ball(red,sign*.32,.525,0,.115,.283,.13,.31*sign)
      }else{
        for(const sign of sides){
          const x=sign*.51,y=sign>0?.9:1.29
          box(0x955335,x,y/2,0,.13,y,.142,0,0,-sign*.21)
          for(let j=0;j<5;j++){
            const a=j*tau/5
            add(chip,j%2?0x227476:0x59b182,x+sign*.11+.33*Math.sin(a),y,.33*Math.cos(a),
              .18,.098,.49,.31,a)
          }
        }
      }
    },glow)
    return island
  })
  build(layers,({add})=>{
    for(const d of sides)for(let j=0;j<13;j++){
      const x=d*(4.9+.55*Math.cos(j*2.64)+.08*j),y=1.5-.57*j
      add(chip,j%3?rock:rim,x,y,1,.83,.71+.52*Math.cos(j*4),.53,j,j*.4,j*.19)
      add(chip,j%4?rim:heat,x-.2*d,y+.1,1.48,.6,.2,.26,0,0,d*.26)
      if(gems||dusk)add(new T.ConeGeometry(1,1,5),j%2?lip:0x466790,x,y+.52,1.52,
        .31,1.08,.28,.21,0,.51*d)
    }
  })
  const motes=list(3,n=>build(layers,({add})=>{
    for(const d of sides)for(let i=0;i<6;i++){
      const j=3*i+n
      add(chip,j%2?light:heat,d*(.7+4.93*Math.abs(Math.sin(j*2.19))),
        -4.05+1.34*Math.sin(j*5+d),2,.034,.081,.037,0,0,d*.44)
    }
  },glow))
  return (s,t,f)=>{
    const h=f.ceiling-f.floor,mid=(f.ceiling+f.floor)/2
    world.position.set(0,mid*f.lift-25*f.pitch,-mid*f.pitch-25*f.lift)
    world.rotation.x=-Math.asin(f.pitch)
    layers.scale.set(f.width/12,h/10,1)
    islands.forEach((island,j)=>{
      island.position.set(sides[j]*f.width*.374,h*.313,-.92)
      island.scale.setScalar(Math.min(f.width/23,h/12,1.28))
    })
    motes.forEach((m,j)=>{
      const a=motion?.matches?.5:(t*.37+j/3)%1
      m.position.y=a*1.63
      m.scale.z=.65+.35*Math.sin(Math.PI*a)
      m.visible=a<.89
    })
  }
}

// Sprite text is reserved for local identity and a short measurement.
// A changing gauge reuses one texture for the lifetime of this instrument.
function dial(root,{T}){
  const c=document.createElement('canvas')
  c.width=512
  c.height=96
  const ctx=c.getContext('2d'),map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  tag.renderOrder=21
  root.add(tag)
  let last
  return (value,x,y,h,color=cream)=>{
    tag.visible=!!value
    if(!value)return
    const w=Math.min(512,52+43*value.length)
    tag.position.set(x,y,5)
    tag.scale.set(w*h/96,h,1)
    const key=value+color
    if(key===last)return
    last=key
    ctx.clearRect(0,0,512,96)
    ctx.beginPath()
    ctx.roundRect(5,5,w-10,86,38)
    ctx.fillStyle='#171638'
    ctx.fill()
    ctx.strokeStyle='#'+color.toString(16).padStart(6,'0')
    ctx.lineWidth=8
    ctx.stroke()
    ctx.fillStyle='#fff7de'
    ctx.font='bold 66px system-ui'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(value,w/2,51,w-26)
    map.repeat.x=w/512
    map.needsUpdate=true
  }
}

function arrow(parent,{T,build,glow},color,r=1){
  const shape=cut(T,[[-.5,.02],[0,.54],[.5,.02],[.214,.02],[.214,-.44],[-.214,-.44],[-.214,.02]])
  return build(parent,({add})=>{
    add(shape,ink,0,0,0,1.24*r,1.24*r,1)
    add(shape,color,0,0,.09,r,r,1)
  },glow)
}

export function props(root,id,seats,k){
  const sky=volcano(root,id,k),views=[]
  const make={corkscrew,bellows,pumice,dimple}[id]
  return (s,t,seat,f)=>{
    sky(s,t,f)
    const height=f.ceiling-f.floor,split=s.local&&id!=='bellows'
    const stack=split&&height>f.width*(id==='pumice'?.79:1.06)
    const w=f.width/(split&&!stack?2:1),h=height/(stack?2:1)
    for(const panel of views)panel.frame.visible=false
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(let j=0;j<(split?2:1);j++){
      const i=split?j:seat
      if(!views[j]){
        const frame=k.group(root)
        views[j]={frame,...make(frame,k,seats)}
      }
      const {frame,width,top,bottom,draw}=views[j]
      const scale=Math.min(w/width,h/(top+bottom))
      const cx=split&&!stack?sides[j]*w/2:0
      const cy=(f.ceiling+f.floor+(bottom-top)*scale-(stack?sides[j]*h:0))/2
      frame.visible=true
      frame.scale.setScalar(scale)
      frame.position.set(cx,cy*f.lift,-cy*f.pitch)
      frame.rotation.x=-Math.asin(f.pitch)
      // Convert each foot contact from the instrument's frame to world
      // space. The suit can lean independently while the feet remain fixed.
      const pilot=(n,x,y,z,size,pose)=>{
        const v=cy+y*scale,d=z*scale,ground=v*f.lift+d*f.pitch
        f.pilots[n]={x:cx+x*scale,y:ground,z:d*f.lift-v*f.pitch,ground,
          scale:size*scale,noMarker:true,...pose}
      }
      const aim=(x,y)=>{
        if(i!==seat)return
        const p=s.players[i]
        f.pointer={sx:1/scale,sz:f.pitch/scale,x:p.x-x-cx/scale,z:p.z+y+cy/scale}
      }
      draw(s,i,pilot,aim,scale*f.unit)
    }
  }
}

// Four quilted sectors share one rotating harness. The measuring hoop
// and requested direction stay fixed relative to the camera.
function corkscrew(frame,k){
  const {T,build,group,glow,hue}=k
  const hoop=group(frame,0,0,-.45),sail=group(frame)
  hoop.rotation.x=sail.rotation.x=1.07
  const shaft=new T.CylinderGeometry(1,1,1,10)
  const bar=new T.BoxGeometry()
  build(hoop,({add,ring,disk})=>{
    ring(ink,0,0,0,2.94,.22)
    ring(brass,0,.132,0,2.94,.126)
    ring(cream,0,.161,0,2.82,.052)
    for(let j=0;j<32;j++){
      const a=tau*j/32
      add(bar,j%4?ink:cream,2.94*Math.sin(a),.255,2.94*Math.cos(a),
        j%4?.046:.124,.05,j%4?.156:.303,0,a)
    }
    for(const d of sides)for(const v of sides){
      add(shaft,ink,2.07*d,.02,2.07*v,.298,.35,.298)
      add(shaft,copper,2.07*d,.224,2.07*v,.246,.18,.246)
      add(shaft,sun,2.07*d,.332,2.07*v,.127,.07,.127)
    }
    disk(iron,0,-.58,0,1.08,.15)
    ring(ink,0,-.54,0,1.07,.124)
  })
  const vane=cut(T,[[0,0],[.98,.94],[0,2.27],[-.98,.94]],.066,.019)
  const fold=list(4,j=>{
    const hinge=group(sail)
    hinge.rotation.y=-quarter*j
    const flap=group(hinge)
    build(flap,({add,box,ball})=>{
      add(vane,ink,0,-.11,0,1.08,1.05,1,-quarter)
      add(vane,j%2?0xe74b66:jade,0,0,0,1,1,1,-quarter)
      add(vane,j%2?0xff8956:0x45cbdf,0,.073,-.24,.78,.828,.6,-quarter)
      box(cream,0,.108,-1,.061,.045,1.89)
      for(const d of sides){
        box(cream,d*.47,.11,-1.56,.062,.043,1.56,0,-d*.627)
        for(let n=0;n<4;n++)add(bar,ink,d*(.657-.136*n),.133,-1.075-.183*n,
          .074,.018,.108,0,-d*.633)
      }
      ball(brass,0,.116,-2.151,.14,.088,.154)
    })
    return flap
  })
  build(sail,({disk,ring})=>{
    disk(ink,0,.09,0,.72,.18)
    ring(brass,0,.151,0,.657,.095)
  })
  const wind=list(3,j=>build(hoop,({ring})=>ring(j===0?cream:aqua,0,0,0,1,.023),glow))
  const needle=group(frame,0,0,3.1)
  const cue=arrow(needle,k,mint,.99)
  const wait=build(needle,({box})=>{
    for(const d of sides)box(sun,.143*d,0,0,.158,.52,.09)
  },glow)
  const pad=build(needle,({add})=>add(shaft,ink,0,0,-.23,.685,.266,.685,quarter),glow)
  const tag=dial(frame,k)
  return {width:7.48,top:3.49,bottom:3.49,draw(s,i,pilot,aim,px){
    const p=s.players[i],hit=impact(p.tick,p.strike,17)
    const active=!!p.lift,ready=active&&!p.cooldown,a=p.next*quarter
    const rise=active?.19+.095*Math.sin(p.tick*.083):-.15
    sail.rotation.y=-p.angle
    sail.position.y=rise
    sail.scale.setScalar(active?1:.73)
    fold.forEach((flap,j)=>{
      const diff=Math.cos(j*quarter+p.angle-a)
      flap.rotation.x=active?(.033+.16*Math.max(0,diff)**8-.33*hit):-.36
    })
    wind.forEach((m,j)=>{
      const age=(p.tick/60+j/3)%1
      m.visible=active&&age<.89
      m.position.y=-.41+1.07*age
      m.scale.setScalar(1.28+1.26*age)
    })
    needle.visible=active
    needle.position.set(2.94*Math.sin(a),2.62*Math.cos(a),3.1)
    cue.rotation.z=-a
    cue.visible=ready
    wait.visible=!ready
    pad.scale.setScalar(ready?1:.81)
    tag((s.local?'P'+(i+1)+' ':'')+(active||p.tick>=744?p.turns*90+'°':'Glide'),
      -2.313,2.97,clamp(20/px,.39,.647),hue[i])
    pilot(i,0,rise+.13,.36,.884,{yaw:-p.angle,lean:hit*.32,stroke:active?.8:.23})
    aim(0,0)
  }}
}

// Two telescoping rams meet on the same sliding partition. Below the
// cutaway every pump has a grip, detents, and a valve that fills in 33 ticks.
function bellows(frame,k,seats){
  const {T,build,group,glow,hue}=k
  const stop=3.64,drum=group(frame,0,1.98,0)
  const piston=new T.CylinderGeometry(1,1,1,16),bar=new T.BoxGeometry()
  const brassRam=group(drum)
  build(drum,({box,add,ball})=>{
    box(ink,0,0,-.91,11.45,2.36,.62)
    box(iron,0,0,-.52,9.81,1.84,.24)
    box(ink,0,-2.61,-.94,11.72,2.94,.42)
    box(iron,0,-2.61,-.77,11.49,2.72,.28)
    for(const d of sides){
      box(brass,0,d*.943,0,10.56,.15,.27)
      box(cream,0,d*.885,.09,10.44,.059,.156)
      box(red,d*(stop+.257),0,.345,.186,1.79,.11)
      for(const v of sides){
        box(cream,d*(stop+.25),.691*v,.417,.39,.242,.086)
        ball(ink,d*5.18,.837*v,.562,.127)
      }
      add(piston,ink,5.106*d,0,0,.949,1.36,.949,0,0,quarter)
      add(piston,d<0?jade:copper,5.106*d,0,0,.992,1.04,.992,0,0,quarter)
      for(let j=0;j<3;j++)add(piston,brass,(4.76+.34*j)*d,0,0,1.02,.072,1.02,0,0,quarter)
    }
    for(let j=-6;j<=6;j++)add(bar,j?metal:sun,j*.53,1.218,0,.079,j?.228:.391,.068)
  })
  build(brassRam,({box,ball})=>{
    box(ink,0,0,.14,.568,1.969,.86)
    box(brass,0,0,.32,.415,1.908,.758)
    box(cream,-.11,0,.694,.081,1.74,.052)
    ball(ink,0,0,.733,.397,.397,.156)
    ball(sun,0,0,.811,.306,.306,.105)
    for(const d of sides)box(sun,0,1.112*d,.441,.391,.392,.177,0,0,.785)
  })
  const rods=sides.map(d=>build(drum,({add})=>{
    add(piston,d<0?jade:copper,0,0,0,.587,1,.587,0,0,quarter)
    add(piston,d<0?aqua:brass,0,.33,.37,.141,1,.141,0,0,quarter)
  }))
  const stations=list(seats,i=>{
    const base=group(frame),grip=group(base)
    build(base,({box,ball})=>{
      box(ink,0,-.357,.05,1.191,.879,.841)
      box(hue[i],0,-.735,.374,1.074,.132,.26)
      box(ironBlue,0,.062,.041,1.121,.213,.813)
      box(ink,0,.216,.525,1.034,.187,.166)
      for(const d of sides)ball(d===1?brass:aqua,.389*d,.224,.567,.097)
    })
    build(grip,({box,ball})=>{
      box(cream,0,.359,.657,.092,.49,.12)
      ball(ink,0,.466,.731,.204)
      ball(hue[i],0,.48,.821,.145)
    })
    const lamp=build(base,({box})=>box(mint,.44,-.42,.519,.88,.169,.098),glow)
    lamp.position.x=-.44
    const flash=build(base,({box})=>{
      for(const d of sides)box(cream,d*.24,0,0,.089,.353,.074,0,0,d*.754)
    },glow)
    const wait=build(frame,({box})=>{
      for(const d of sides)box(sun,d*.107,0,0,.134,.419,.111)
    },glow)
    return {base,grip,lamp,flash,wait,name:dial(frame,k),request:arrow(frame,k,mint,.55)}
  })
  const result=dial(frame,k)
  return {width:12.1,top:3.83,bottom:3.38,draw(s,i,pilot,aim,px){
    const e=s.event,x=stop*e.divider
    brassRam.position.x=x
    rods.forEach((rod,j)=>{
      rod.scale.x=Math.abs(4.67*sides[j]-x)
      rod.position.x=(4.67*sides[j]+x)/2
    })
    const h=clamp(18/px,.426,.719)
    result(e.winner?{held:'Held',solo:'Operator',crew:'Crew'}[e.winner]:'',0,1.96,h,sun)
    const spacing=Math.min(2.31,8.96/e.rivals.length)
    stations.forEach(({base,grip,lamp,flash,wait,name,request},n)=>{
      const p=s.players[n],solo=n===e.solo,own=s.local?n<2:n===i
      const x=solo?-4.393:1.261+spacing*(e.rivals.indexOf(n)-(seats-2)/2)
      const size=solo?1.62:Math.min(1.26,spacing*.759)
      const y=solo?-1.497:-1.267,hit=impact(e.tick,p.strike),miss=impact(e.tick,p.miss)
      base.position.set(x,y,0)
      base.scale.setScalar(size)
      grip.position.x=.387*p.handle
      grip.position.y=-.12*hit
      lamp.scale.x=Math.max(.046,1-p.cooldown/33)
      flash.visible=hit>0
      flash.position.set(0,1.51+(1-hit)*.59,.71)
      const sx=(solo?.99:.703)*Math.min(size,1.14)
      pilot(n,x+.126*p.handle*size,y+.145*size,.092,sx,{lean:p.handle,stroke:hit*.44})
      request.visible=own&&!e.winner&&(!p.loaded||!p.cooldown)
      request.position.set(x,-2.302,1.64)
      request.rotation.z=p.loaded?-quarter:quarter
      wait.visible=own&&!e.winner&&!!p.loaded&&!!p.cooldown
      wait.position.copy(request.position)
      const label=own&&!s.local?'You':'P'+(n+1)
      name(label,x,-2.958,Math.min(h,spacing/(.55+.45*label.length)),miss?red:hit?mint:hue[n])
      if(n===i)aim(x,y)
    })
  }}
}

// The boot stays centered while the metric ribbon travels beneath it.
// Wrap each metre at the end caps so it stays inside its own panel.
function pumice(frame,k){
  const {T,group,build,glow,hue}=k
  const pebble=new T.DodecahedronGeometry(1),bar=new T.BoxGeometry()
  const bed=group(frame,0,-1.784,-.12)
  build(bed,({box,ball})=>{
    box(ink,0,-.638,0,9.28,1.203,1.14)
    box(ironBlue,0,-.344,0,9.11,.624,1.17)
    box(cream,0,-.673,.592,9.13,.396,.086)
    for(const d of sides){
      box(copper,4.493*d,-.572,.428,.243,.94,.447)
      ball(brass,4.492*d,-.572,.664,.092)
    }
  })
  const gravel=list(15,j=>build(bed,({add})=>{
    for(const d of sides)add(pebble,[0xfbbf78,0xe58a62,0xfda16d,0x9a5851][(j+d+1)%4],
      d*.137,-.144,.329,.174,.202+.062*Math.sin(j*5+d),.252,.48,j*5,.7*j)
    add(bar,j%5?iron:ink,0,-.667,.658,j%5?.051:.096,j%5?.219:.346,.044)
    add(bar,iron,.279,-.667,.658,.036,.125,.044)
  }))
  const shadow=build(bed,({ball})=>ball(0x2d2447,0,.057,.49,1.819,.096,.234),glow)
  const shoe=group(frame),springs=group(shoe),foot=group(shoe)
  build(shoe,({box})=>{
    box(ink,0,0,0,3.368,.227,.91)
    box(brass,0,.045,.082,3.19,.148,.894)
    for(const d of sides){
      box(ink,1.718*d,.142,0,.626,.22,.897,0,0,.529*d)
      box(cream,1.718*d,.193,.034,.541,.116,.911,0,0,.529*d)
      box(copper,1.115*d,.136,.024,.894,.127,.754)
    }
  })
  build(springs,({add})=>{
    for(let n=0;n<4;n++)add(bar,n%2?sun:cream,0,.086+.167*n,.322,.724,.085,.136,
      0,0,n%2?.251:-.251)
  })
  build(foot,({box})=>{
    box(ink,0,0,.061,2.695,.224,.93)
    box(jade,0,.063,.063,2.551,.188,.962)
    box(aqua,0,.076,.533,.87,.083,.05)
  })
  const cue=arrow(frame,k,sun,.934),boost=arrow(frame,k,mint,1.062)
  const flash=build(frame,({add})=>{
    for(const d of sides)for(let n=0;n<4;n++)
      add(pebble,n%2?cream:sun,d*(1.681+.183*n),.121+.242*(n%3),.236,
        .132,.082,.091,.42,0,.642*d)
  },glow)
  const miss=build(frame,({box})=>{
    for(const d of sides)box(red,0,0,0,.238,1.08,.196,0,0,d*.785)
  },glow)
  const tag=dial(frame,k),length=dial(frame,k),status=dial(frame,k)
  return {width:9.72,top:3.92,bottom:3.19,draw(s,i,pilot,aim,px){
    const p=s.players[i],side=p.side,active=p.tick>=72&&p.tick<720
    const hit=impact(p.tick,p.strike,16),bad=impact(p.tick,p.miss,15)
    const landed=impact(p.tick,p.tick>=720?720:72+p.flight*162,14)
    const aligned=p.lean===side,canFlex=active&&aligned&&p.ready
    const compression=p.used===Math.floor(p.air/30)&&p.miss>p.strike
    const amount=compression?.15:clamp(.5+.45*Math.sin((p.air-8)*tau/30)+hit*.76,.21,1)
    const y=-1.413+p.y*1.43,heel=.294+.352*amount
    shoe.position.y=y
    shoe.rotation.z=-side*(.102+.069*(1-amount))
    foot.position.y=heel
    springs.position.set(side*.922,.086,.01)
    springs.scale.y=(heel-.09)/.668
    const contact=y+heel+.129
    pilot(i,.22*p.lean,contact,.1,.938,{lean:p.lean,stroke:hit*.739,headPitch:-.37})
    gravel.forEach((m,j)=>m.position.x=((j+15-p.distance%15)%15-7.5)*.558)
    shadow.scale.x=1-p.y*.182
    flash.visible=hit+landed>0
    flash.position.set(0,y,0)
    flash.scale.setScalar(1.45-.47*Math.max(hit,landed))
    for(const a of [cue,boost,miss]){
      a.position.set(side*2.687,y+.36,1.448)
      if(a!==miss)a.rotation.z=-side*quarter
    }
    cue.visible=active&&!canFlex&&!bad
    boost.visible=canFlex
    miss.visible=bad>0
    const h=clamp(20/px,.417,.78)
    tag((s.local?'P'+(i+1)+' ':'')+(p.flight+1)+'/4',-3.237,3.376,h,hue[i])
    length(Math.floor(p.distance*10)+' dm',3.12,3.376,h,cream)
    status(canFlex?'Flex':bad?'Miss':'',side*2.687,y+1.429,h,canFlex?mint:red)
    aim(0,y)
  }}
}

// The two faces share the simulation's dimensions. Tilting and flipping
// the entire assembly keeps every shadow, hole and collision rail aligned.
function dimple(frame,k){
  const {T,group,build,glow,hue}=k
  const cradle=group(frame),tilt=group(cradle),axle=group(tilt)
  cradle.rotation.x=1.17
  const {radius,ball:r}=dimpleFace(0)
  const rail=new T.CylinderGeometry(1,1,1,12)
  build(frame,({box,ball})=>{
    box(ink,0,-2.768,-1.962,1.05,1.838,.62)
    box(copper,0,-2.768,-1.674,.79,1.75,.452)
    for(const d of sides){
      box(brass,.647*d,-2.371,-1.62,.163,1.361,.176,0,0,-d*.784)
      ball(cream,1.089*d,-1.886,-1.619,.166)
    }
  })
  build(axle,({disk,ring,box})=>{
    disk(ink,0,0,0,radius+.143,.25)
    ring(copper,0,0,0,radius+.092,.115)
    for(let j=0;j<24;j++){
      const a=tau*j/24
      box(j%3?brass:cream,2.687*Math.sin(a),0,2.687*Math.cos(a),.134,.193,.072,0,a)
    }
  })
  const faces=list(2,n=>{
    const face=group(axle)
    face.rotation.z=n*Math.PI
    const {holes,hole,ridge,width}=dimpleFace(n)
    build(face,({disk,ball,ring,box,add})=>{
      disk(n?0x66499b:0x196884,0,.106,0,radius,.121)
      ring(metal,0,.164,0,radius+.041,.052)
      for(const {x,z} of holes){
        disk(ink,x,.169,z,hole,.024)
        ring(brass,x,.186,z,hole,.046)
        ring(0xc75835,x,.184,z,hole*.72,.02)
      }
      for(const [j,a] of ridge.entries()){
        add(rail,iron,a.x,.262,a.z,width,.219,width)
        ball(brass,a.x,.373,a.z,width,.045,width)
        if(!j)continue
        const b=ridge[j-1],dx=b.x-a.x,dz=b.z-a.z
        const angle=Math.atan2(dx,dz),length=Math.hypot(dx,dz)
        box(iron,a.x+dx/2,.261,a.z+dz/2,width*2,.218,length+.026,0,angle)
        box(brass,a.x+dx/2,.37,a.z+dz/2,width*1.95,.092,length+.018,0,angle)
      }
    })
    // A clear lip retains a visible boundary without obscuring a bead.
    const glass=new T.MeshBasicMaterial({color:0xbdeaff,transparent:true,opacity:.19,depthWrite:false})
    build(face,({add})=>{
      add(new T.CylinderGeometry(radius+.037,radius+.037,.282,56,1,true),
        cream,0,.303,0,1,1,1)
    },glass)
    const locks=holes.map(({x,z})=>build(face,({ring})=>ring(mint,x,.213,z,hole,.069),glow))
    return {face,locks}
  })
  const beads=list(2,()=>{
    const orb=build(tilt,({ball})=>{
      ball(0xcbe6f9,0,0,0,r)
      ball(0x83b0cf,.011,-.067,.04,.165,.122,.147)
      ball(0xffffff,-.062,.151,.039,.083,.058,.079)
    })
    const shade=build(tilt,({disk})=>disk(ink,0,0,0,r,.012),glow)
    const wake=build(tilt,({box})=>{
      for(const d of sides)box(sun,d*.062,0,.5,.051,.026,.866)
    },glow)
    const skip=build(tilt,({ring})=>ring(red,0,0,0,.245,.032),glow)
    return {orb,shade,wake,skip}
  })
  const plumb=group(tilt)
  build(plumb,({box,ball})=>{
    box(ink,0,.116,2.857,.127,.116,.591)
    box(cream,0,.161,2.857,.075,.102,.562)
    box(ink,0,.153,3.19,.446,.215,.446,0,.785)
    box(sun,0,.274,3.19,.349,.092,.349,0,.785)
    ball(cream,0,.349,3.19,.076)
  })
  const name=dial(frame,k),rival=dial(frame,k),status=dial(frame,k)
  const count=p=>p.face*2+p.balls.filter(b=>b.seat>=0).length
  return {width:7.78,top:3.55,bottom:3.981,draw(s,i,pilot,aim,px){
    const p=s.players[i],ghost=p.rival<0,other=ghost?s.event.ghost:s.players[p.rival]
    const hit=impact(p.tick,p.strike),miss=impact(p.tick,p.miss,18)
    tilt.rotation.set(.173*p.tiltZ,0,-.173*p.tiltX)
    axle.rotation.z=Math.PI*(p.flip?1-p.flip/30:p.face)
    plumb.visible=!!(p.tiltX||p.tiltZ)
    plumb.rotation.y=Math.atan2(p.tiltX,p.tiltZ)
    faces.forEach(({locks},face)=>locks.forEach((m,j)=>{
      m.visible=p.face===face&&p.balls.some(b=>b.seat===j)
    }))
    beads.forEach(({orb,shade,wake,skip},j)=>{
      const b=p.balls[j],seated=b.seat>=0,speed=Math.hypot(b.vx,b.vz)
      const fast=speed>=1.25&&!seated
      const visible=p.flip===0||p.flip>=15
      const mount=p.flip?axle:tilt
      if(orb.parent!==mount)mount.add(orb,shade)
      orb.visible=shade.visible=visible
      orb.position.set(b.x,.168+r+(seated?-.087:.28*b.vault),b.z)
      const squeeze=seated?.154*hit:0
      orb.scale.set(1+squeeze,1-squeeze,1+squeeze)
      shade.position.set(b.x+.036,.197,b.z+.047)
      shade.scale.setScalar(1.11-.37*b.vault)
      wake.visible=fast
      wake.position.set(b.x,.208,b.z)
      wake.rotation.y=Math.atan2(-b.vx,-b.vz)
      wake.scale.z=.183+speed*.117
      skip.visible=b.vault>0
      skip.position.set(b.x,orb.position.y,b.z)
    })
    const h=clamp(19/px,.394,.648)
    const label=s.local?'P'+(i+1):'You'
    name(label+' '+count(p)+'/4',-2.482,3.121,h,hue[i])
    if(!s.local)rival((ghost?'Bot':'P'+(p.rival+1))+' '+count(other)+'/4',
      2.482,3.121,h,ghost?metal:hue[p.rival])
    else rival('')
    status(p.finish!=null?'Clear':p.flip?'Flip':miss?'Brake':'',2.386,-3.21,h,miss?red:mint)
    pilot(i,0,-3.634,-1.24,.617,{lean:p.tiltX*.85,stroke:.66+hit*.37,headPitch:-.74})
    aim(0,0)
  }}
}
