// The glass seam. Instrument coordinates are screen right, up, and
// toward the lens. Keep all three axes at the same physical scale.
import { volcano } from './rimworks-world.js'
import { scarReach, scarCut, facetWall, facetHit, prismLens, prismGrains, prismValue } from './prospectors.js'

const ink=0x151937, slate=0x393459, mica=0x685683, brass=0xff932d, gold=0xffdb44
const cream=0xfff6df, mint=0x56ffb6, cyan=0x63edff, rose=0xff3961, plum=0xc979ff
const tau=2*Math.PI, sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const since=e=>e.trail?.length?Math.max(0,(e.decided?e.tick:210*e.wave+e.age*60)-e.trailTick):Infinity
const name=(s,i)=>s.local?'P'+(i+1):'You'

// One texture per moving inscription. The string changes only on a
// choice, a change of face or a verdict, never with the render clock.
function stamp(root,{T}){
  const c=document.createElement('canvas')
  c.width=640
  c.height=96
  const ctx=c.getContext('2d'),map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  root.add(sprite)
  sprite.renderOrder=22
  let last
  return (text,x,y,h,color=cream,max=Infinity)=>{
    sprite.visible=!!text
    if(!text)return
    const w=Math.min(640,46+text.length*43)
    sprite.position.set(x,y,1)
    sprite.scale.set(Math.min(h*w/96,max),h,1)
    if(last===text+color)return
    last=text+color
    ctx.clearRect(0,0,640,96)
    ctx.beginPath()
    ctx.roundRect(5,5,w-10,86,35)
    ctx.fillStyle='#11152d'
    ctx.fill()
    ctx.lineWidth=9
    ctx.strokeStyle='#'+color.toString(16).padStart(6,'0')
    ctx.stroke()
    ctx.font='bold 66px system-ui'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle='#fffaf0'
    ctx.fillText(text,w/2,50,w-28)
    map.repeat.x=w/640
    map.needsUpdate=true
  }
}

function hoop(root,k,color,r,tube,stretch=1){
  return k.build(root,({add})=>add(new k.T.TorusGeometry(r,tube,6,40),color,0,0,0,stretch,1,1),k.glow)
}

function crystal({add},T,color,x,y,z,r,h,a=0){
  const prism=new T.CylinderGeometry(.84,1,1,5),point=new T.ConeGeometry(.84,1,5)
  add(prism,color,x,y,z,r,h*.65,r,.1,0,a)
  add(point,color,x-h*.49*Math.sin(a),y+h*.49*Math.cos(a),z+.04*h,r,h*.36,r,.1,0,a)
}

export function props(root,id,seats,k){
  const backdrop=volcano(root,id,k),views=[]
  const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  const make={scarline,geode,facet,prismpress}[id]
  return (s,t,seat,f)=>{
    if(motion?.matches)t=0
    backdrop(s,t,f)
    const height=f.ceiling-f.floor,mid=(f.ceiling+f.floor)/2
    const split=s.local&&(id==='facet'||id==='prismpress')
    const stack=split&&height>f.width*.68
    const w=f.width/(split&&!stack?2:1),h=height/(stack?2:1)
    for(const view of views)view.root.visible=false
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const [j,i] of (split?[0,1]:[seat]).entries()){
      if(!views[j]){
        const panel=k.group(root)
        views[j]={root:panel,...make(panel,k,seats)}
      }
      const {root:panel,width,rise,draw}=views[j]
      const scale=Math.min(w/width,h/rise)
      const cx=split&&!stack?sides[j]*w/2:0,cy=mid-(stack?sides[j]*h/2:0)
      panel.visible=true
      panel.position.set(cx,cy*f.lift,-cy*f.pitch)
      panel.rotation.x=-Math.asin(f.pitch)
      panel.scale.setScalar(scale)
      const pose=(n,x,y,z,size,lean=0,stroke=0)=>{
        const up=cy+scale*y,d=z*scale,ground=up*f.lift+d*f.pitch
        f.pilots[n]={x:cx+scale*x,y:ground,z:d*f.lift-up*f.pitch,ground,
          scale:size*scale,lean,stroke,noMarker:true}
      }
      draw(s,t,i,pose,scale*f.unit)
      if(i===seat){
        const p=s.players[i]
        f.pointer={sx:1/scale,sz:f.pitch/scale,x:p.x-cx/scale,z:p.z+cy/scale}
      }
    }
  }
}

// A hydraulic vise pinches the resin between two toothed shoes. The
// scoring contour is an ellipsoid. Only grains in its true depth glow.
function prismpress(root,k){
  const {T,build,group,glow}=k
  const {x:rx,y:ry,z:rz}=prismLens
  const lens=group(root,0,.28)
  const glass=new T.MeshStandardMaterial({transparent:true,opacity:.16,
    color:cyan,roughness:.22,depthWrite:false})
  build(lens,({ball})=>ball(cream,0,0,0,rx,ry,rz),glass)
  const rim=hoop(lens,k,cyan,ry,.034,rx/ry)
  const sealed=hoop(lens,k,gold,ry,.061,rx/ry)
  build(lens,({box,add})=>{
    box(ink,0,0,-1.18,5.99,2.34,.45)
    box(slate,0,0,-.94,5.8,2.15,.12)
    add(new T.CircleGeometry(1,48),0x123754,0,0,-.86,rx,ry,1)
    for(const d of sides){
      box(ink,d*2.76,0,-.69,.36,2.33,.4)
      box(brass,d*2.76,0,-.53,.22,2.09,.17)
      for(let j=-2;j<=2;j++)box(ink,d*2.76,j*.36,-.42,.22,.125,.05,0,0,.52)
      for(const v of sides){
        box(mica,d*1.98,v*.62,-.83,1.18,.043,.04)
        box(mica,d*1.98,v*.33,-.83,1.18,.043,.04)
      }
    }
    // The shelf and the operator's matching foot pedal.
    box(ink,0,-1.86,0,5.99,.34,.72)
    box(mica,0,-1.68,0,5.78,.12,.55)
    box(brass,-1.96,-1.56,.29,1.18,.17,.72)
    box(ink,0,-1.72,.27,1.54,.19,.55)
  })
  const jaws=sides.map(d=>{
    const shoe=group(lens)
    build(shoe,({box,ball})=>{
      box(mica,0,.21*d,.19,.72,.49,.33)
      box(ink,0,0,.18,1.62,.23,.38)
      box(brass,0,-.013*d,.36,1.48,.16,.14)
      for(const v of sides){
        ball(cream,v*.58,0,.45,.066)
        box(gold,v*.37,.2*d,.35,.15,.35,.17)
      }
    })
    return shoe
  })
  const lever=group(lens,-1.54,-1.5,.65)
  build(lever,({box,ball})=>{
    box(ink,0,.26,0,.085,.56,.08)
    ball(rose,0,.56,0,.132)
  })
  const grain=()=>{
    const body=group(lens)
    const one=build(body,({add})=>{
      const cone=new T.ConeGeometry(1,1,5)
      for(const d of sides)add(cone,d>0?cyan:0x228df5,0,d*.08,0,.116,.174,.116,0,0,d>0?0:Math.PI)
    })
    const fork=build(body,b=>{
      for(const d of sides)crystal(b,T,gold,.066*d,.025,0,.085,.29,-d*.41)
      b.ball(brass,0,-.073,0,.105,.088,.091)
    })
    const contour=hoop(body,k,cream,.224,.029)
    const shade=build(lens,({ball})=>ball(ink,0,0,0,.127,.079,.014),glow)
    return (g,locked)=>{
      body.visible=shade.visible=!!g
      if(!g)return
      body.position.set(g.x,g.y,g.z)
      one.visible=g.value===1
      fork.visible=!one.visible
      one.rotation.y=g.x*2
      fork.rotation.y=.41*Math.sin(4*g.x)
      contour.visible=g.inside
      contour.position.z=.13
      contour.scale.setScalar(fork.visible?1:.9)
      shade.position.set(g.x+.085*(g.z+.65),g.y-.102*(g.z+.65),-.78)
      shade.scale.x=fork.visible?1.52:1
      body.scale.setScalar(locked?1.08:1)
    }
  }
  const drops=list(10,grain),ghosts=list(10,()=>hoop(lens,k,mica,.096,.022))
  const total=stamp(root,k),fine=stamp(root,k),rich=stamp(root,k)
  build(lens,b=>{
    const one=new T.ConeGeometry(1,1,5)
    for(const d of sides){
      b.add(one,cyan,-2.55,d*.084+1.39,0,.126,.18,.126,0,0,d>0?0:Math.PI)
      crystal(b,T,gold,1.91+.075*d,1.37,0,.096,.34,-d*.41)
    }
  })
  return {width:6.27,rise:4.18,draw(s,t,i,pose,px){
    const p=s.players[i],tick=p.tick,pressed=p.seal>=0
    const age=pressed?tick-p.seal:0,closed=pressed&&age>=18
    const live=prismGrains(s.event,tick)
    const grains=closed?prismGrains(s.event,p.seal+18).filter(g=>g.inside):live
    const press=clamp(age/18),snap=Math.sin(Math.PI*clamp((age-18)/13))
    lever.rotation.z=-.3-press*.99
    jaws.forEach((jaw,j)=>jaw.position.y=sides[j]*(ry+.42-.32*press+.058*snap))
    rim.visible=!closed
    sealed.visible=closed
    glass.opacity=.13+.15*press
    drops.forEach((draw,j)=>{
      const g=grains[j],a=live[j]
      draw(g&&Math.abs(g.x)<2.88?g:null,closed)
      const ghost=ghosts[j]
      ghost.visible=closed&&!!a&&Math.abs(a.x)<2.82
      if(ghost.visible){
        ghost.position.set(a.x,a.y,-.67)
        ghost.scale.setScalar(a.value===4?1.5:1)
      }
    })
    const h=clamp(22/px,.35,.54)
    fine('1',-2.05,1.68,h,cyan)
    rich('4',2.46,1.68,h,gold)
    total(name(s,i)+' '+(closed?'sealed '+p.preview:pressed?'pressing':prismValue(live)),
      1.23,-1.36,h,closed?gold:k.hue[i],2.97)
    pose(i,-1.97,-1.17,.49,.472,press*.86-.28*snap,.18+.78*press)
  }}
}

const worth=v=>v===-2?'×2':v?'+'+v:'Miss'
const hueOf=v=>v===-2?plum:v===5?gold:v?cyan:rose

// Five gem drums in the same track. Each drum carries a bright mineral
// face on one side and bare basalt on the back. A pin crosses its crown
// at the instant the inscribed side turns away.
function facet(root,k){
  const {T,group,build,glow}=k
  const arc=x=>.51+.065*x*x
  const trolley=group(root)
  build(root,b=>{
    const {box,ball}=b
    box(ink,0,-.19,-1,6.07,2.72,.64)
    box(slate,0,-.24,-.66,5.93,2.46,.13)
    box(ink,0,-1.44,.04,6.09,.35,.5)
    box(brass,0,-1.44,.31,5.91,.144,.05)
    for(const d of sides){
      box(mica,2.84*d,-.38,-.46,.23,1.93,.31)
      for(let j=0;j<3;j++)crystal(b,T,j%2?0x43b6d0:0x149099,d*(2.78-j*.34),1.36,-.74,.21,.54-j*.082,-d*.5)
      ball(gold,2.83*d,-1.43,.349,.11)
    }
    for(let j=-6;j<=6;j++){
      const x=j*.45
      box(ink,x,arc(x),-.53,.58,1.49,.41,0,0,.13*x)
      box(brass,x,arc(x)-.701,-.28,.49,.069,.1,0,0,.13*x)
    }
  })
  const drums=list(5,()=>{
    const carriage=group(root),drum=group(carriage)
    build(drum,({add,box})=>{
      add(new T.CylinderGeometry(.91,1,1,7),mica,0,0,0,.446,1.08,.456)
      box(slate,0,0,-.37,.555,.95,.15)
      for(const d of sides)box(brass,0,.548*d,0,.31,.08,.27)
    })
    const mineral=build(drum,b=>{
      crystal(b,T,cream,0,-.087,.298,.34,1.02)
      for(const d of sides)crystal(b,T,cream,d*.23,-.155,.21,.161,.695,-d*.31)
    })
    mineral.material=mineral.material.clone()
    const pin=build(carriage,({ball})=>ball(cream,0,.589,.51,.071),glow)
    const face=stamp(root,k)
    return ({x,value,angle,open},active,hit,px)=>{
      carriage.position.set(x,arc(x),-.064*x*x)
      carriage.scale.y=1-hit*.18
      drum.rotation.y=angle
      mineral.material.color.setHex(hueOf(value))
      pin.position.x=.37*Math.sin(angle)
      face(open?worth(value):'',x,arc(x),clamp(23/px,.44,.61),active?cream:hueOf(value),.84)
    }
  })
  build(trolley,({box,ball})=>{
    box(ink,0,0,0,1.13,.26,.48)
    box(gold,0,.097,.038,1.06,.094,.49)
    for(const d of sides)ball(slate,d*.34,-.115,.08,.115)
  })
  const mallet=group(root)
  build(mallet,({box,ball})=>{
    box(ink,0,-.47,0,.132,1.09,.137)
    box(brass,0,-.53,.06,.064,.88,.071)
    box(ink,0,0,0,.79,.337,.39)
    box(0x22acc0,0,0,0,.51,.371,.4)
    for(const d of sides)box(cream,d*.337,0,0,.118,.267,.421)
    ball(gold,0,0,.212,.108)
  })
  const shadow=build(root,({ball})=>ball(ink,0,0,0,.453,.589,.085),glow.clone())
  shadow.material.transparent=true
  shadow.material.opacity=.51
  shadow.material.depthWrite=false
  const focus=hoop(root,k,gold,.634,.052,.762)
  const splinters=sides.map(d=>build(root,b=>crystal(b,T,plum,0,0,0,.154,.56,-d*.29)))
  const result=stamp(root,k)
  return {width:6.29,rise:4.05,draw(s,t,i,pose,px){
    const e=s.event,p=s.players[i],row=e.trail?.find(a=>a.i===i)
    const reveal=e.phase==='reveal',locked=p.locked||reveal
    const now=Math.floor(e.age*60+1e-8)
    const tick=clamp(reveal?row?.tick??143:p.lockTick??now,0,143)
    const x=reveal?row?.x??0:p.aim??0
    const wall=facetWall(e,tick),index=facetHit(e,tick,x)
    const target=wall[index],tx=target.x,ty=arc(tx)
    const age=since(e),struck=locked&&(!reveal||row?.tick>=0)
    const elapsed=reveal?age:now-tick
    const impact=struck?clamp(1-elapsed/17):0
    const value=reveal?row?.value:target.open?target.value:0
    const side=clamp((1.83-x)*2,-1,1)
    drums.forEach((draw,j)=>draw(wall[j],j===index,j===index?impact:0,px))
    shadow.position.set(tx,ty,.51)
    focus.position.set(tx,ty,.62)
    shadow.visible=focus.visible=!reveal||struck
    shadow.scale.set(.93,.96,.7)
    // Leave a legible value over the shadow at all times.
    mallet.position.set(x+(tx-x)*impact,ty-.811+.805*impact,.81)
    mallet.rotation.z=.121*x*(1-impact)
    trolley.position.set(x+side*.55,-1.31,.34)
    pose(i,x+side*.55,-1.16,.46,.49,-side*(.48+.49*impact),.44+.52*impact)
    splinters.forEach((chip,j)=>{
      chip.visible=struck&&value===-2&&elapsed<34
      const fly=clamp(elapsed/34)
      chip.position.set(tx+sides[j]*(.121+.59*fly),ty+.24+.75*Math.sin(fly*Math.PI),.92)
      chip.scale.setScalar(1-.83*fly)
    })
    const verdict=row&&age<63?worth(row.value)+' → ':struck?worth(value)+'? ':''
    result(name(s,i)+' '+verdict+p.score,0,1.64,clamp(21/px,.362,.559),
      row&&age<63?hueOf(row.value):k.hue[i],3.19)
  }}
}

// The hollow opens like a hungry mouth. Neither the rig nor the stone
// animation sees a pick in shared play before the public reveal.
function geode(root,k){
  const {T,build,group,glow}=k
  const colors=[cyan,gold,plum,mint]
  const compass=[[-2.06,0],[0,1.52],[2.06,0],[0,-1.52]]
  const rock=new T.DodecahedronGeometry(1)
  build(root,b=>{
    const {box,ball,add}=b
    add(new T.CylinderGeometry(1,1.06,1,12),ink,0,0,-1.16,2.63,.53,2.49,Math.PI/2)
    add(new T.CylinderGeometry(1,1,1,12),slate,0,0,-.89,2.44,.07,2.33,Math.PI/2)
    add(new T.TorusGeometry(1.71,.079,6,12),mica,0,0,-.75,1.14,1,1)
    for(const d of sides){
      box(ink,d*2.06,0,-.79,.42,4.03,.396)
      box(mica,d*2.06,0,-.57,.15,4.02,.13)
      for(const v of sides){
        const x=d*2.06,y=1.85*v
        ball(ink,x,y,-.61,.32,.32,.22)
        ball(brass,x,y,-.43,.219,.219,.14)
        ball(gold,x,y,-.305,.096)
      }
      box(mica,0,d*1.52,-.66,.46,1.82,.21)
    }
    box(ink,0,-.421,.03,1.95,.31,.71)
    box(brass,0,-.338,.119,1.84,.111,.67)
    for(const d of sides)ball(gold,d*.791,-.414,.46,.088)
  })
  const stones=compass.map(([x,y],j)=>{
    const pod=group(root),gem=group(pod)
    const tint=colors[j]
    build(gem,b=>{
      b.add(rock,slate,0,0,0,.828,.734,.653,.44,j*.77,.24)
      b.add(rock,mica,0,0,.135,.736,.685,.601,.41,j*.82,.53)
      for(let q=0;q<7;q++){
        const a=q*tau/7+j
        crystal(b,T,q%3?tint:cream,.53*Math.sin(a),.481*Math.cos(a),.172,
          .137+.031*(q%2),.38+.09*(q%3),-a)
      }
    })
    const hole=build(pod,b=>{
      b.add(new T.TorusGeometry(.495,.103,7,11),tint,0,0,.581,1,.904,1)
      b.ball(ink,0,0,.632,.466,.413,.157)
      for(const d of sides){
        b.add(new T.ConeGeometry(.092,.227,5),cream,d*.22,.276,.774,1,1,1,0,0,Math.PI)
        b.ball(cream,d*.169,.515,.58,.122,.15,.093)
        b.ball(ink,d*.169,.49,.666,.049,.074,.041)
      }
    })
    const tongue=build(pod,({ball})=>ball(rose,0,-.31,.798,.196,.26,.084))
    const arrow=build(pod,({box,ball})=>{
      ball(ink,0,0,.705,.397,.397,.089)
      box(cream,0,-.039,.817,.121,.429,.075)
      for(const d of sides)box(cream,d*.104,.124,.82,.126,.342,.073,0,0,d*.816)
    },glow)
    arrow.rotation.z=(1-j)*Math.PI/2
    const focus=hoop(pod,k,gold,.862,.061)
    const riders=stamp(root,k)
    return (s,t,seat,age,reveal)=>{
      const e=s.event,p=s.players[seat]
      pod.visible=j<e.count
      const broken=reveal&&e.hollow===j
      const lift=reveal?clamp(age/13):0
      const selected=!s.local&&!reveal&&!p.out&&p.aim===j
      const wobble=.049*Math.sin(t*3+j*2)
      pod.position.set(x,y+(broken?-.22:.17)*lift+wobble,.064)
      pod.scale.setScalar(e.count===3?1.13:1)
      gem.rotation.y=.32*Math.sin(t*1.62+j)
      gem.rotation.z=broken?.176*Math.sin(age*.72)*(1-clamp(age/21)):wobble
      gem.scale.y=1-(broken?.21:.1)*Math.sin(lift*Math.PI)
      focus.visible=selected
      focus.scale.setScalar(1+wobble*.55)
      hole.visible=tongue.visible=broken
      tongue.scale.y=.76+lift*.54
      arrow.visible=!broken
      const seats=reveal?e.trail.filter(r=>r.stone===j).map(r=>r.i+1):[]
      riders(seats.join(seats.length>5?'':' '),x,pod.position.y-.633,.39,broken?rose:tint,2.13)
      return pod.position
    }
  })
  const last=stamp(root,k)
  const sling=sides.map(d=>build(root,({box,ball})=>{
    box(ink,0,-.05,0,.978,.194,.36,0,0,.19*d)
    box(rose,0,0,.07,.956,.136,.35,0,0,.19*d)
    for(const v of sides)ball(cream,.4*v,.076*v*d,.12,.103)
  }))
  return {width:6.36,rise:5.34,draw(s,t,i,pose){
    const e=s.event,age=since(e),reveal=e.phase==='reveal'
    const sockets=stones.map(draw=>draw(s,t,i,age,reveal))
    const previous=e.lastHollow
    last(!reveal&&age<82?'Last '+['←','↑','→','↓'][previous]:'',-1.92,1.68,.46,rose)
    for(const basket of sling)basket.visible=false
    for(const [j,n] of (s.local?[0,1]:[i]).entries()){
      const p=s.players[n],ride=e.trail?.find(a=>a.i===n)
      const d=sides[j],center=s.local?d*.419:0
      if(p.out){
        const a=ride?clamp(age/23):1,from=sockets[ride?.stone]
        const x=d*1.52,y=-2.12
        sling[j].visible=true
        sling[j].position.set(x,y,.94)
        const startX=from?.x??center,startY=from?.y??-.269
        pose(n,x+(startX-x)*(1-a),y+(startY-y)*(1-a)+.11+1.09*Math.sin(Math.PI*a),
          1.19,.429,d*(1-a)*3,1)
      }else if(reveal&&ride?.stone>=0){
        const v=sockets[ride.stone],a=clamp(age/10)
        pose(n,center+a*v.x,-.27+a*(v.y+.143)+.392*Math.sin(Math.PI*a),
          1.03,.411,0,1)
      }else{
        const aim=s.local?null:p.aim
        pose(n,center,-.277,.54,.459,aim===0?-.78:aim===2?.78:0,aim!=null?.56:0)
      }
    }
  }}
}

// Forecast every possible cut, including a timeout by an earlier pilot.
// The lamps are about the new strip only. The little row below plays
// the previous fracture in the actual resolving order.
function forecast(e,i){
  const starts=scarReach(e,i),reach=new Set()
  const options=[1,3].map(cut=>{
    const cuts=starts.map(start=>scarCut(e,start,cut))
    for(const {start,end} of cuts)for(let n=start+1;n<=end;n++)reach.add(n)
    const losses=cuts.filter(a=>a.lost).length
    const trap=e.order.at(-1)!==i&&cuts.every(a=>scarCut(e,a.end,1).lost)
    if(!cuts.length)return ['Out',rose]
    if(losses===cuts.length)return [cut+' Out',rose]
    if(losses)return [cut+' Risk',gold]
    return [cut+(trap?' Trap':' Safe'),mint]
  })
  return {reach,options}
}

function scarline(root,k,seats){
  const {T,group,build,glow,hue}=k
  const count=3*seats,rows=count>12?2:1,cols=Math.ceil(count/rows)
  const dx=7.18/cols
  const center=j=>rows===1?.63:j?.097:1.13
  const belt=build(root,({box,ball})=>{
    box(ink,0,.009,-.55,7.92,.746,.4)
    box(mica,0,.03,-.275,7.8,.45,.191)
    for(const d of sides)ball(brass,d*3.777,.006,0,.103)
  })
  build(root,({box})=>{
    box(ink,0,.61,-.6,7.96,2.32,.479)
    box(slate,0,.61,-.31,7.78,2.15,.192)
    box(ink,0,-.696,-.47,7.84,.388,.24)
    for(let j=0;j<rows;j++){
      const y=center(j),d=j?-1:1
      box(0x702744,0,y,-.099,7.22,rows===1?1.23:.853,.21)
      for(const v of sides)box(gold,-d*3.732,y+v*.092,.19,.093,.327,.13,0,0,v*.743*d)
    }
    if(rows===2)for(const v of sides)box(gold,3.709+v*.092,.62,.19,.091,.318,.11,0,0,-v*.752)
  })
  const helmets=list(seats,n=>{
    const rig=group(root),number=stamp(root,k)
    build(rig,({ball,box})=>{
      ball(hue[n],0,0,0,.384,.365,.28)
      box(hue[n],0,.003,.026,.849,.214,.212)
      ball(cream,-.151,.25,.195,.091,.031,.04,.4)
    })
    const own=hoop(rig,k,cream,.423,.035)
    return (s,i,j,reveal,h)=>{
      rig.visible=j>=0
      const mine=s.local?n<2:i===n
      own.visible=mine
      const x=(j-(s.event.order.length-1)/2)*.923*belt.scale.x
      const ejected=reveal&&s.players[n].out
      rig.scale.setScalar(belt.scale.x)
      rig.position.set(x,belt.position.y,.138)
      rig.rotation.z=ejected?-.58:0
      number(j<0?'':ejected?'×':String(n+1),x,belt.position.y,h,ejected?rose:hue[n])
    }
  })
  // Three lights per notch share a single mesh and color buffer, even
  // with eight cutters. Only upload it when a lamp actually changes.
  const bulbs=build(root,({add})=>{
    const bar=new T.BoxGeometry()
    for(let j=0;j<count;j++){
      const row=Math.floor(j/cols),col=j%cols
      const x=(col-(cols-1)/2)*dx*(row?-1:1)
      for(const d of sides)add(bar,ink,x+d*dx*.2,center(row)-(rows===1?.478:.339),.335,dx*.363,.115,.064)
      add(bar,ink,(j-(count-1)/2)*7.42/count,-.689,.071,7.13/count,.148,.071)
    }
  },glow)
  const colors=bulbs.geometry.attributes.color,block=colors.count/(count*3)
  const lit=[],tint=new T.Color()
  function light(index,color){
    if(lit[index]===color)return
    lit[index]=color
    tint.setHex(color)
    for(let i=0;i<block;i++)tint.toArray(colors.array,(block*index+i)*3)
    colors.needsUpdate=true
  }
  const slabs=list(count,j=>{
    const row=Math.floor(j/cols),col=j%cols
    const x=(col-(cols-1)/2)*dx*(row?-1:1),y=center(row)
    const slab=group(root,x,y)
    slab.scale.set(dx/.6,rows===1?1.42:1,1)
    build(slab,({box})=>{
      box(ink,0,0,.012,.581,.878,.312)
      box(j%2?0x625a82:mica,0,.041,.114,.528,.684,.254)
      box(0xb4a2bc,0,.273,.248,.349,.068,.054)
    })
    const fault=build(slab,({box})=>{
      box(rose,0,.039,.264,.481,.679,.055)
      for(const d of sides)box(cream,0,.045,.319,.116,.61,.051,0,0,d*.561)
    },glow)
    return (e,local,plans,age,reveal)=>{
      const n=j+1
      fault.visible=e.faults.includes(n)
      const hit=e.trail?.find(a=>n>a.start&&n<=a.end)
      const cut=hit&&age>=Math.min(48,2.16*(n-1))
      const color=cut?(hit.lost&&hit.end===n?rose:hue[hit.i]):slate
      light(j*3+2,!cut&&e.lastFaults?.includes(n)?0x932747:color)
      for(let q=0;q<2;q++){
        const pilot=local.length===1?0:q
        light(j*3+q,reveal?color:plans[pilot].reach.has(n)?hue[local[pilot]]:ink)
      }
      slab.position.y=y-(reveal&&cut?.108:0)
    }
  })
  const stations=sides.map(()=>{
    const rig=group(root)
    build(rig,({box,ball})=>{
      box(ink,0,0,-.035,3.84,.361,.733)
      box(brass,0,.096,.031,3.6,.136,.749)
      for(const d of sides){
        ball(ink,d*1.121,.515,0,.44,.414,.212)
        ball(mica,d*1.121,.515,.072,.358,.322,.174)
      }
    })
    const chisel=group(rig,0,.394,.533)
    build(chisel,({add,box})=>{
      box(ink,0,.202,0,.114,.572,.139)
      box(gold,0,.427,.031,.267,.155,.153)
      add(new T.ConeGeometry(.112,.274,5),cream,0,-.145,0,1,1,1,0,0,Math.PI)
    })
    build(rig,({add,box})=>{
      add(new T.TorusGeometry(.196,.062,6,22),cream,-1.12,.524,.287,1,1,1)
      for(const v of [-1,0,1])box(cream,1.12+.147*v,.551,.28,.085,.342,.094,0,0,-v*.27)
      box(cream,1.12,.37,.28,.313,.088,.094)
    },glow)
    const focus=hoop(rig,k,gold,.432,.042)
    const labels=[stamp(root,k),stamp(root,k)],self=stamp(root,k)
    return (s,n,plan,x,pose,age,reveal,h,offset)=>{
      rig.visible=n!=null
      if(!rig.visible){
        labels.forEach(label=>label(''))
        return self('')
      }
      rig.position.set(x,-2.13,.078)
      const p=s.players[n],hit=s.event.trail?.find(a=>a.i===n)
      const pick=reveal?hit?.cut:s.local?null:p.aim
      const side=pick===3?1:pick===1?-1:0
      focus.visible=!!side
      focus.position.set(side*1.12,.513,.26)
      const shock=hit?Math.sin(Math.PI*clamp(age/23)):0
      chisel.position.set(side*.815,.656-shock*.226,.75)
      chisel.rotation.z=side*.59
      chisel.visible=!p.out&&!!side
      const y=Math.max(-2.612,-2.96+h/2)
      labels.forEach((label,j)=>{
        const [word,col]=plan.options[j]
        label(!reveal&&!p.out?word:'',x+sides[j]*offset,y,h,col,h*3.04)
      })
      self(p.out?'Out':reveal?'Safe':name(s,n),x,y,h,p.out?rose:hue[n])
      pose(n,x,-1.974+shock*(p.out?.395:.097),.353,.472,
        p.out?-2.26*shock:side*.74,p.out?1:shock)
    }
  })
  return {width:8.24,rise:5.94,draw(s,t,i,pose,px){
    const e=s.event,reveal=e.phase==='reveal',age=since(e)
    const local=s.local?[0,1]:[i],plans=local.map(n=>forecast(e,n))
    // Short screens have room on the sides. Widen the helmet belt and
    // spread each pair of forecasts independently of the physical strip.
    const numeral=clamp(17/px,.533,.96)
    belt.scale.x=Math.max(1,numeral/.755)
    belt.position.y=Math.max(2.254,1.795+.458*belt.scale.x)
    helmets.forEach((draw,n)=>draw(s,i,e.order.indexOf(n),reveal,numeral))
    for(const draw of slabs)draw(e,local,plans,age,reveal)
    const h=clamp(17/px,.49,.96)
    // Half widths in stamp heights: 1.52 for '1 Risk', .69 for 'P1', .92 for 'You'.
    const offset=Math.max(1.21,h*(s.local?2.21:2.44)+.07)
    const station=Math.max(1.993,offset+h*1.52+.05)
    stations.forEach((draw,j)=>draw(s,local[j],plans[j],s.local?sides[j]*station:0,pose,age,reveal,h,offset))
  }}
}
