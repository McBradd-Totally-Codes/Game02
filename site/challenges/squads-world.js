import { trimOpen, valveOpen } from './squads.js'

// One shared work surface for the local crew. The score ribbon tracks the
// other crews. All pointers, timing windows and impacts follow match time.
const ink=0x141838, paper=0xfff8e3, lemon=0xffd441, mint=0x4affac
const coral=0xff4765, aqua=0x36dfff, steel=0x384674, orange=0xff8022
const sides=[-1,1], lanes=[-1,0,1]
const clamp=x=>Math.max(0,Math.min(1,x))
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const here=(s,i,seat)=>s.local?i<2:i===seat

// Readouts are billboards. Repaint only on state changes, including a
// change of pilot at alternating stations. An open pip means no credit yet.
function sign(root,{T},width,height) {
  const canvas=document.createElement('canvas')
  canvas.height=112
  canvas.width=Math.ceil(112*width/height)
  const c=canvas.getContext('2d'), w=canvas.width
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  root.add(sprite)
  sprite.renderOrder=21
  let last=''
  return (text,x,y,z,tint=paper,solid=false,helped,zoom=1)=>{
    sprite.visible=!!text
    if(!text)return
    sprite.position.set(x,y,z)
    sprite.scale.set(width*zoom,height*zoom,1)
    const key=[text,tint,solid,helped].join('/')
    if(key===last)return
    last=key
    c.clearRect(0,0,w,112)
    c.beginPath()
    c.roundRect(6,6,w-12,100,45)
    c.fillStyle=hex(solid?tint:ink)
    c.fill()
    c.lineWidth=11
    c.strokeStyle=hex(solid?ink:tint)
    c.stroke()
    const pip=helped!==undefined
    if(pip){
      c.beginPath()
      c.arc(53,56,26,0,Math.PI*2)
      c.fillStyle=hex(helped?lemon:ink)
      c.fill()
      c.lineWidth=7
      c.strokeStyle=hex(solid?ink:tint)
      c.stroke()
      if(helped){
        c.beginPath()
        c.moveTo(36,54)
        c.lineTo(50,69)
        c.lineTo(71,42)
        c.strokeStyle=hex(ink)
        c.lineWidth=9
        c.stroke()
      }
    }
    c.fillStyle=hex(solid?ink:paper)
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='78px Lilita, system-ui'
    c.fillText(text,w/2+(pip?33:0),60,w-(pip?124:52))
    map.needsUpdate=true
  }
}

function hull(root,{build},tint,deck){
  const shell=build(root,({box,ball})=>{
    box(ink,0,-.46,0,7.18,.67,6.54)
    box(tint,0,-.25,0,7.21,.37,6.56)
    box(deck,0,-.12,0,6.94,.24,6.32)
    for(const side of sides){
      for(const end of sides){
        ball(ink,3.11*side,-.016,2.77*end,.19)
        ball(tint,3.11*side,.078,2.77*end,.128)
      }
      for(let i=-2;i<3;i++)box(tint,side*3.26,.03,i*.56,.134,.084,.31)
    }
  })
  const apron=build(root,({box})=>box(ink,0,.012,2.4,6.78,.12,1.51))
  return wide=>{
    apron.visible=!wide
    shell.scale.z=wide?.777:1
    shell.position.z=wide?-.72:0
  }
}

export function props(root,id,count,kit){
  const {group,build,hue}=kit
  const court=group(root)
  const animate={snail,ember,lung,copper}[id](court,kit)
  const size=count%2?3:2
  const positions=Array.from({length:size},()=>{
    const pod=group(root)
    build(pod,({disk,ring})=>{
      disk(steel,0,.09,0,.59,.15)
      ring(ink,0,.17,0,.53,.058)
    })
    const rim=build(pod,({ring})=>ring(paper,0,.17,0,.51,.048),kit.glow.clone())
    const label=sign(root,kit,size===3?2.27:2.85,.61)
    return {pod,rim,label}
  })
  return (s,clock,seat,f)=>{
    const t=s.event.teams[s.players[seat].crew]
    f.pointer={x:s.players[seat].x,z:t.z}
    // A shallow phone has room for the crew on either side. Fold away
    // the apron and bring the actual lanes closer to the camera.
    const wide=f.width>=18.9&&f.unit<50
    const wing=Math.min(8.55,f.width/2-2.35)
    const span=wide?Math.min(1.57,(wing-2.37)/3.71):1
    court.scale.set(span,wide?1.26:1,wide?1.26:1)
    court.position.z=wide?1.07:0
    const jobs=animate(t,s,clock,seat,wide)
    for(let i=0;i<count;i++)f.pilots[i]={hidden:true}
    positions.forEach(({pod,rim,label},j)=>{
      const i=t.seats[j]
      pod.visible=i!==undefined
      if(!pod.visible)return label('')
      const trio=t.seats.length===3
      const x=wide?(j?wing:-wing):(j-(t.seats.length-1)/2)*(trio?2.32:3.38)
      const z=wide?(j&&trio?(j===1?-1.18:2.37):.55):2.55
      const local=here(s,i,seat), tint=hue[i]
      pod.position.set(x,0,z)
      pod.scale.setScalar(wide?1.65:1)
      rim.material.color.setHex(local?paper:tint)
      f.pilots[i]={x,y:wide?.272:.165,z,scale:wide?(trio&&j?.94:1.31):local?.64:.54,noMarker:true}
      const name=local&&!s.local?'You':'P'+(i+1)
      label(name+' '+jobs[j],x,.09,z+(wide?.94:.74),tint,local,s.players[i].helped,wide?1.55:1)
    })
  }
}

function duties(t,lead,owner,rest='Next'){
  return t.seats.map((i,j)=>!j?lead:i===t.owner?owner:rest)
}

// The striped section reserves transit time before resolution. The mint
// insert marks the recommended trim window, matching the button prompt.
function gauge(root,kit,z,width,transit=.4,window=false){
  const {build,glow}=kit
  build(root,({box})=>{
    box(ink,0,.23,z,width+.35,.33,.48)
    box(steel,0,.41,z,width,.085,.235)
  })
  const band=window&&build(root,({box})=>box(mint,0,.47,z,1,.11,.34),glow)
  const stripes=build(root,({box})=>{
    for(let i=0;i<4;i++)box(orange,(i-1.5)*.25,.55,z,.114,.044,.28,0,-.25)
  },glow)
  const bead=build(root,({ball})=>{
    ball(ink,0,.56,z,.212)
    ball(paper,0,.63,z+.04,.16)
  })
  return (age,duration,start,end)=>{
    const speed=width/duration
    bead.position.x=(clamp(age/duration)-.5)*width
    stripes.scale.x=transit*speed
    stripes.position.x=width/2-stripes.scale.x/2
    if(band){
      band.visible=start!=null
      if(band.visible){
        end=Math.min(end,duration-transit)
        band.position.x=((end+start)/2-duration/2)*speed
        band.scale.x=(end-start)*speed
      }
    }
  }
}

function arrow(root,kit,tint,span=1){
  return kit.build(root,({box})=>{
    for(const d of sides)box(tint,d*.196*span,.11,0,.165*span,.088,.65*span,0,d*.83)
  },kit.glow)
}

function snail(root,kit){
  const {T,group,build,glow}=kit
  const frameHull=hull(root,kit,0x92eb67,0x1a795e)
  const gaugeTrim=gauge(root,kit,-2.79,5.27,.75,true)
  const track=1.92
  build(root,({box,ball})=>{
    for(const lane of lanes){
      box(ink,lane*track,.024,-.19,1.74,.094,3.69)
      box(0x379e73,lane*track,.071,-.19,1.58,.091,3.66)
      for(const d of sides)box(0x8adc69,lane*track+d*.76,.121,-.23,.067,.04,3.33)
    }
    for(const d of sides)for(let j=0;j<4;j++){
      const z=j*.81-1.62
      ball(0x65d645,d*3,.14,z,.22,.1,.36,d*.39)
      ball(j%2?paper:lemon,d*3.09,.25,z+.13,.117)
    }
  })
  const dash=build(root,({box})=>{
    for(const lane of lanes)for(let i=0;i<4;i++)
      box(0x96dc74,lane*track,.123,-1.83+i*.83,.1,.014,.28)
  })
  const target=group(root,0,0,-1.56)
  build(target,({box})=>{
    box(ink,0,.15,0,1.65,.16,.92)
    box(lemon,0,.23,0,1.53,.14,.81)
  })
  const tick=arrow(target,kit,ink,1.07)
  tick.position.y=.23
  const racer=group(root), shell=group(racer,0,.66,.41)
  build(racer,({ball})=>ball(ink,0,.151,.65,.77,.024,.842))
  build(shell,({ball,box,add})=>{
    ball(0x82dd44,0,-.24,.24,.67,.25,.89)
    ball(0xcaff5f,0,-.11,.69,.57,.395,.43)
    ball(0xc64320,-.16,.13,.02,.66,.6,.58)
    ball(orange,-.16,.19,.024,.597,.591,.551)
    // Curled shell ridge, tipped toward the overhead camera.
    const bead=new T.SphereGeometry(.057,7,5)
    for(let i=0;i<=64;i++){
      const a=i*.155,r=.045+i*.006
      const u=Math.sin(a)*r, v=Math.cos(a)*r
      const h=Math.sqrt(.585**2-r*r)
      add(bead,lemon,-.16+u,.19+.82*h+.57*v,.024+.57*h-.82*v,1,1,1)
    }
    for(const d of sides){
      box(0xb6ed4c,d*.337,.219,.77,.099,.59,.112,0,0,-d*.27)
      ball(0x4f8033,d*.408,.49,.81,.23)
      ball(paper,d*.408,.548,.85,.19)
      ball(ink,d*.41,.636,.926,.113)
      ball(paper,d*.376,.706,.965,.036)
      ball(0xf78261,d*.31,.046,.978,.092,.074,.066)
    }
    ball(ink,0,.062,1.021,.117,.06,.054)
    box(ink,.39,.75,-.18,.079,1.63,.079)
    ball(lemon,.39,1.585,-.18,.102)
  })
  const sail=group(shell,.39,1.46,-.18)
  sail.rotation.x=-.59
  build(sail,({add,box})=>{
    const cloth=new T.Shape()
    cloth.moveTo(.03,0)
    cloth.lineTo(.74,-.87)
    cloth.lineTo(.03,-.87)
    cloth.closePath()
    add(new T.ExtrudeGeometry(cloth,{depth:.072,bevelSize:.021,bevelThickness:.02,bevelSegments:2}),
      paper,0,0,0,1,1,1)
    box(coral,.221,-.55,.079,.409,.142,.068)
    box(coral,.391,-.862,.079,.778,.129,.081)
  })
  const sock=group(root,-2.92,.76,-2.76)
  build(sock,({add})=>{
    for(let i=0;i<5;i++){
      const r=.236-.023*i
      add(new T.CylinderGeometry(r,r-.023,1,10),i%2?paper:coral,.088+i*.17,0,0,1,.176,1,0,0,Math.PI/2)
    }
  })
  const trim=sign(root,kit,1.69,.59)
  const lamps=Array.from({length:5},(_,i)=>{
    const x=1.29+i*.386
    build(root,({ball})=>ball(ink,x,.99,-3.09,.185))
    return build(root,({ball})=>ball(lemon,x,1.13,-3.01,.127),glow)
  })
  return (t,s,clock,seat,wide)=>{
    frameHull(wide)
    const preparing=t.phase==='trim', open=trimOpen(t)
    gaugeTrim(t.age,t.duration,preparing?t.band:null,t.band+1)
    sock.rotation.z=open?.08*Math.sin(clock*12):-.86
    sock.scale.x=open?1:.54
    dash.position.z=t.progress*6%1*.83
    target.visible=preparing
    target.position.x=t.groove*track
    tick.position.z=Math.sin(clock*7)*.059
    racer.position.x=t.lane*track
    shell.rotation.z=t.tip?.49:.056*Math.sin(clock*7)
    shell.position.y=.66+.045*Math.sin(clock*10)
    sail.scale.y=t.trim==='good'||!preparing?1:.37
    sail.rotation.y=.2*Math.sin(clock*11)
    const text=t.trim==='good'?'Set!':t.trim==='early'?'Early':t.trim?'Late':open?'Trim!':t.age<t.band?'Wait':'Closing'
    trim(preparing?text:t.phase==='run'?'Run!':t.finish?'Finish!':'End',0,.99,-3.11,
      t.trim&&t.trim!=='good'?coral:open||t.trim?mint:paper,!!t.trim||open)
    lamps.forEach((m,i)=>m.visible=t.completed>i)
    return duties(t,'Drive','Trim')
  }
}

function ember(root,kit){
  const {build,group,T,glow}=kit
  const frameHull=hull(root,kit,orange,0x773959)
  const countdown=gauge(root,kit,-2.85,5.62)
  const track=1.65
  build(root,({box,disk})=>{
    for(const d of sides){
      box(ink,d*track,.019,-1.53,2.96,.093,1.97)
      box(0x286598,d*track,.074,-1.53,2.82,.1,1.84)
      box(ink,d*track,.018,.61,2.96,.087,2.08)
      box(0xad5c39,d*track,.068,.61,2.82,.092,1.94)
      for(const side of sides){
        disk(ink,d*track+side*1.2,.134,-1.55,.086,.067)
        for(let j=0;j<3;j++)box(lemon,d*track+side*1.2,.14,.03+j*.5,.157,.041,.35,0,.52)
      }
    }
  })
  const ice=group(root)
  build(ice,({add})=>{
    const shape=new T.DodecahedronGeometry()
    for(let i=-2;i<=2;i++){
      const z=Math.abs(i)*-.12
      add(shape,0x30cfff,i*.384,.54,z,.251,.278,.325)
      add(shape,0xd8f9ff,i*.384,.655,z,.196,.247,.263)
    }
  })
  const shield=group(root,0,0,-.79)
  build(shield,({box})=>{
    box(ink,0,.21,0,2.16,.39,.41)
    box(aqua,0,.364,0,2,.312,.42)
    box(paper,0,.493,0,1.79,.117,.34)
  })
  const locked=build(shield,({box})=>{
    for(const d of sides)box(mint,d*.96,.41,0,.27,.617,.51)
  },glow)
  const fire=group(root)
  build(fire,({disk,ring,box})=>{
    disk(ink,0,.15,0,.746,.127)
    ring(coral,0,.221,0,.684,.077)
    for(let i=-2;i<=2;i++)box(orange,i*.22,.209,0,.13,.097,1.13-Math.abs(i)*.169)
  })
  const flames=build(fire,({add})=>{
    for(let i=-1;i<=1;i++){
      const height=i===0?.809:.639
      add(new T.ConeGeometry(1,1,7),coral,i*.34,.47,0,.242,height,.24)
      add(new T.ConeGeometry(1,1,7),lemon,i*.34,.45,.119,.15,height*.71,.167)
    }
  },glow)
  const safe=arrow(root,kit,mint,1.5)
  const rig=group(root)
  build(rig,({ball})=>ball(ink,0,.152,0,.79,.023,.428))
  const body=group(rig)
  const stove=build(body,({box,ball,disk})=>{
    box(ink,0,.537,0,1.41,.89,.822)
    box(0xff6d24,0,.635,0,1.31,.892,.806)
    box(ink,0,.836,.22,1.15,.65,.635,-.84)
    disk(ink,-.459,1.1,-.21,.158,.481)
    disk(lemon,-.459,1.33,-.21,.213,.101)
    for(const d of sides){
      ball(steel,d*.67,.54,0,.165,.238,.227)
      ball(ink,d*.367,.249,.15,.232,.153,.198)
      ball(paper,d*.121,.536,.451,.064)
    }
  })
  const hot=sides.map(d=>build(body,({ball,add})=>{
    ball(orange,d*.248,1.012,.451,.195,.19,.157)
    add(new T.ConeGeometry(.198,.411,8),lemon,d*.248,1.155,.383,1,1,1,-.59)
    ball(lemon,d*.248,1.015,.527,.127)
  },glow))
  const hail=sign(root,kit,1.6,.53), hazard=sign(root,kit,1.49,.53)
  const state=sign(root,kit,2.04,.57)
  return (t,s,clock,seat,wide)=>{
    frameHull(wide)
    const reveal=t.phase!=='cross', advance=clamp((t.age-2.85)/.42)
    const blocked=t.plate===t.hail&&t.locked
    countdown(t.age,2.85)
    ice.position.set(t.hail*track,0,-2.15+1.03*clamp(t.age/2.85)+advance*(blocked?-.82:.66))
    ice.rotation.x=.054*Math.sin(clock*9)
    ice.scale.setScalar(1-.67*advance)
    shield.position.x=t.plate*track
    locked.visible=t.locked
    fire.position.set(t.vent*track,0,.14)
    flames.scale.y=.91+.16*Math.sin(clock*14)+.49*advance
    safe.position.set(-t.vent*track,.116,.091)
    rig.position.set(t.lane*track,0,1.29-.55*advance)
    body.position.y=.041*Math.sin(clock*11)
    body.rotation.z=.055*Math.cos(clock*11)
    if(!t.embers&&!stove.material.transparent){
      stove.material=stove.material.clone()
      stove.material.transparent=true
    }
    if(stove.material.transparent)stove.material.opacity=t.embers?1:.37
    hot.forEach((m,i)=>m.visible=t.embers>i)
    state(!t.embers?'Rehearse':reveal?(blocked&&t.lane===-t.vent?'Safe!':'Hit!'):t.locked?'Locked':'',0,.99,-3.11,
      blocked?mint:lemon,true)
    hail('Hail',t.hail*track,.92,-2.06,aqua,true)
    hazard('Vent',t.vent*track,.95,-.01,coral,true)
    return duties(t,'Carry','Shield')
  }
}

function lung(root,kit){
  const {group,build,glow,T}=kit
  const frameHull=hull(root,kit,aqua,0x175e92)
  const countdown=gauge(root,kit,-2.78,5.42,.75)
  const bubble=group(root,0,.84,-.31)
  build(root,({disk,ring,box,ball})=>{
    disk(ink,0,.055,-.31,1.28,.158)
    ring(0x67d7ff,0,.165,-.31,1.16,.081)
    for(const d of sides){
      box(ink,d*1.537,.21,-.31,1.16,.386,.49)
      box(aqua,d*1.537,.295,-.31,1.16,.318,.38)
      for(let j=0;j<4;j++)ball(0x78e6f7,d*(2.52+.38*Math.sin(j*7)),.17,-1.66-j*.216,.202-j*.036)
    }
  })
  const air=build(bubble,({ball})=>ball(0x66eaff,0,0,0,1),
    new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.58,roughness:.22}))
  build(bubble,({ball})=>{
    ball(paper,-.48,.837,.201,.193,.108,.127)
    ball(paper,-.66,.7,.238,.069)
    for(const d of sides){
      ball(ink,d*.251,.705,.617,.089,.13,.092)
      ball(0xff91a8,d*.413,.552,.715,.104,.065,.051)
    }
    ball(ink,0,.555,.827,.097,.072,.05)
  })
  const rim=build(root,({ring})=>ring(lemon,0,.279,-.31,1,.052),glow)
  const keys=['in','out'].map((job,i)=>{
    const x=sides[i]*2.21
    const cap=group(root,x,0,-.33)
    const tint=i?aqua:lemon
    build(cap,({disk,ring,ball})=>{
      disk(ink,0,.244,0,.939,.381)
      disk(tint,0,.39,0,.821,.294)
      disk(ink,0,.545,0,.695,.051)
      for(let j=0;j<8;j++)ball(tint,.813*Math.cos(j*.785),.363,.813*Math.sin(j*.785),.133)
      ring(paper,0,.562,0,.662,.042)
    })
    const pulse=build(cap,({ring})=>ring(mint,0,.612,0,.851,.108),glow)
    const plate=sign(root,kit,1.58,.74)
    const now=sign(root,kit,1.62,.586)
    return t=>{
      const first=job===t.first, value=t[job]
      const open=valveOpen(t,job)
      cap.position.y=value?-.189:0
      pulse.visible=open&&!value
      plate((first?'1 ':'2 ')+(i?'Out':'In'),x,.602+cap.position.y,-.33,tint,open&&!value)
      now(value?(value==='good'?'Set!':'Miss'):open?'Tap!':t.age>(first?.45:1.3)?'Closing':'Wait',x,.361,1,
        value==='miss'?coral:open||value?mint:paper,!!value||open)
    }
  })
  const order=sign(root,kit,3.41,.588)
  const seals=sign(root,kit,2.16,.561)
  return (t,s,clock,seat,wide)=>{
    frameHull(wide)
    countdown(t.age,2.45)
    const compress=clamp(t.age/2.45)
    const r=.86+(t.first==='in'?1:-1)*(.16-.32*compress)
    bubble.scale.setScalar(t.leak?.48:r)
    bubble.position.y=.86+.032*Math.sin(clock*4)
    rim.scale.setScalar(1.41-.58*compress)
    air.material.opacity=t.leak?.26:.68
    keys.forEach(update=>update(t))
    seals((t.leak?'Leak ':'')+t.sealed+'/5',0,.21,1.23,t.leak?coral:mint,true)
    order(t.upcoming?'Next '+(t.upcoming==='in'?'In → Out':'Out → In'):'Final',0,.99,-3.1)
    return duties(t,'In','Out')
  }
}

function shutter(root,kit,z,tint){
  const gate=kit.group(root,0,0,z)
  kit.build(gate,({box,ball})=>{
    box(ink,0,.28,0,1.57,.571,.503)
    box(tint,0,.382,.071,1.45,.472,.503)
    for(let i=-2;i<=2;i++)box(ink,i*.27,.621,.071,.133,.061,.468,0,.416)
    for(const d of sides)ball(paper,d*.619,.426,.264,.072)
  })
  return x=>{
    gate.visible=x!=null
    if(gate.visible)gate.position.x=x*1.75
  }
}

function puck(root,kit,tint){
  return kit.build(root,({ring,disk,ball})=>{
    disk(ink,0,0,0,.373,.221)
    disk(tint,0,.094,0,.336,.124)
    ring(ink,0,.161,0,.232,.037)
    ball(paper,0,.157,0,.138,.063,.138)
  })
}

function copper(root,kit){
  const {build,glow}=kit
  const frameHull=hull(root,kit,orange,0x8d3a3d)
  const timer=gauge(root,kit,-2.93,5.55)
  const track=1.75
  build(root,({box})=>{
    box(ink,0,.045,-1.167,5.55,.093,2.61)
    box(ink,0,.052,.97,5.55,.095,1.462)
    for(const x of lanes){
      box(0x216189,x*track,.116,-1.16,1.641,.111,2.39)
      box(0xa6502c,x*track,.117,.964,1.633,.11,1.24)
      box(0x103152,x*track,.181,-2,1.46,.079,.55)
      for(let j=-2;j<=2;j++)box(0x69bdd9,x*track+j*.239,.219,-2,.055,.038,.471)
      for(const d of sides)box(orange,x*track+d*.749,.366,-2.04,.179,.483,.811)
      box(lemon,x*track,.533,-2.37,1.581,.17,.167)
    }
  })
  const backstop=shutter(root,kit,-1.792,coral)
  const guard=shutter(root,kit,1.25,mint)
  const catcher=build(root,({box})=>{
    box(ink,0,.293,.031,1.372,.196,.279)
    box(aqua,0,.385,.031,1.278,.171,.224)
    for(const d of sides)box(aqua,d*.615,.391,-.202,.17,.176,.637)
  })
  const aim=arrow(root,kit,lemon,1.02)
  const token=puck(root,kit,lemon)
  const enemy=puck(root,kit,coral)
  const armed=build(root,({ring})=>ring(mint,0,0,0,.455,.064),glow)
  const status=sign(root,kit,2.31,.588)
  const opponent=sign(root,kit,1.14,.64)
  const target=sign(root,kit,1.14,.64)
  const role=sign(root,kit,1.35,.64)
  return (t,s,clock,seat,wide)=>{
    frameHull(wide)
    const pass=t.phase==='pass', reveal=t.result!==''
    const rival=s.event.teams[t.rival], foe=s.event.teams[t.defends]
    const striker=here(s,t.seats[0],seat)
    // A host can see the full simulation. Only the active striker may
    // see a committed lane, including when the host shares a keyboard.
    const lane=pass?t.feeder:reveal?t.shot:striker?t.aim??t.puck:t.puck
    const flight=clamp((t.age-4.2)/.185)
    timer(pass?t.age:t.age-2.1,2.1)
    backstop(rival.guard)
    guard(t.guard)
    catcher.visible=pass
    catcher.position.x=t.receiver*track
    token.visible=lane!=null
    token.position.set(lane*track,.334,pass?t.passed?.606:1.128:-.487-flight*1.45)
    armed.visible=pass?t.passed:!reveal&&striker&&t.fired&&t.aim!=null
    armed.position.copy(token.position)
    aim.visible=lane!=null&&!reveal&&(pass||striker&&t.aim!=null)
    aim.position.set(lane*track,.211,(pass?-.65:-1.203)+.054*Math.sin(clock*8))
    enemy.visible=!pass&&foe.puck!=null
    const incoming=reveal?foe.shot:foe.puck
    enemy.position.set((incoming??foe.puck)*track,.328,.568+flight*.702)
    const caught=t.receiver===t.feeder&&t.moved
    const text=pass?(t.passed&&caught?'Ready!':!t.passed?'Pass':'Catch'):
      reveal?(t.result==='goal'?'Goal!':t.result==='save'?'Saved!':'No shot'):
      t.puck==null?'No puck':striker&&t.aim==null?(t.fired?'Miss':'Aim'):striker&&t.fired?'Sent!':'Shoot'
    const defending=!pass&&!reveal&&!striker&&seat===t.next
    status(defending?'Block T'+(t.defends+1):text,0,1.04,-3.192,
      defending?mint:pass?(caught?mint:lemon):t.result==='save'?coral:aqua,true)
    opponent(!pass?'T'+(t.rival+1):'',-3.12,.57,-1.895,coral,true)
    target(!pass?'T'+(t.defends+1):'',-3.12,.47,.875,coral,true)
    role(pass?'Pass':'Block',3.06,.47,1,pass?lemon:mint,true)
    return pass?duties(t,'Catch','Pass','Guard'):t.seats.map((i,j)=>!j?'Shoot':i===t.next?'Guard':'Rest')
  }
}
