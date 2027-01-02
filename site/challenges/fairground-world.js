import * as fair from './fairground.js'

const ink=0x17203f, plum=0x432653, navy=0x212858, lilac=0x9b73e1
const chalk=0xfff5d8, gold=0xffc859, rose=0xff5e78, mint=0x67ffcf, sea=0x37bfbf
const hues=[0x37e1f5,0xff635b,0xffbd21,0xb78aff,0x65e058,0xff83bf,0x6186ff,0xff9944]
const bands=[mint,rose,gold,lilac], sides=[-1,1], tau=Math.PI*2
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=x=>Math.min(1,Math.max(0,x))
const pulse=(tick,at,d=16)=>at>0?clamp(1-(tick-at)/d):0

function standing(s,p){
  const best=Math.max(...s.players.map(player=>player.score))
  if(!best)return 'NO WINNER'
  if(p.score<best)return 'LOSS'
  return s.players.filter(player=>player.score===best).length>1?'TIE':'WIN'
}

// A reusable, camera-facing enamel plate. The texture changes only when
// a count or a verdict changes, and belongs to the event's disposal tree.
function plate(root,k,x,y,w,h){
  const {T}=k
  const canvas=globalThis.document?.createElement('canvas')
  const material=new T.MeshBasicMaterial({color:ink,transparent:true})
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,.01),material)
  mesh.position.set(x,y,2.8)
  root.add(mesh)
  if(!canvas)return ()=>{}
  canvas.width=Math.ceil(168*w)
  canvas.height=Math.ceil(168*h)
  const c=canvas.getContext('2d')
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  material.map=texture
  material.color.set(0xffffff)
  let prior=''
  return (label,tint=chalk)=>{
    const key=label+'|'+tint
    if(key===prior)return
    prior=key
    const {width:W,height:H}=canvas
    c.clearRect(0,0,W,H)
    c.fillStyle='#151d3d'
    c.beginPath()
    c.roundRect(0,0,W,H,H*.32)
    c.fill()
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='bold '+Math.floor(H*.68)+'px system-ui, sans-serif'
    c.fillStyle='#'+tint.toString(16).padStart(6,'0')
    c.fillText(label,W/2,H*.522,W*.9)
    texture.needsUpdate=true
  }
}

// Connect the two anchors in the station's own vertical plane.
function cord(root,{T,build},color,width){
  const line=build(root,({add})=>add(new T.BoxGeometry(),color,.5,0,0,1,width,width))
  return (x,y,u,v,z)=>{
    line.position.set(x,y,z)
    line.rotation.z=Math.atan2(v-y,u-x)
    line.scale.x=Math.hypot(v-y,u-x)
  }
}

function fairLights(root,{T,group,build,glow}){
  const sky=group(root)
  const tile=new T.BoxGeometry(), tip=new T.ConeGeometry(1,1,5)
  const twilight=build(sky,({add,ball})=>{
    add(tile,0x252052,0,0,-.4,40,40,.1)
    for(let i=0;i<8;i++)add(tile,0x322656+i*0x070302,0,2.1-i*.54,-.31+i*.01,40,.56,.018)
    for(let i=0;i<130;i++){
      const x=9.4*Math.sin(i*3.781),y=4.7*Math.sin(i*1.143)
      const size=i%5?.024:.053
      add(tile,i%3?chalk:gold,x,y,-.15,size,size,.012,0,0,.78)
    }
    for(let j=-18;j<=18;j++){
      const x=j*.63,y=-2.3+.41*Math.sin(9*j)
      add(tile,0x221c47,x,y-1,-.11,.65,2,.08)
      add(tip,plum,x,y+.41,-.1,.55,.81,.22)
      add(tile,j%4?0xc36865:gold,x,y-.26,-.04,.13,.18,.03)
      if(j%3===0)ball(gold,x,y+.86,-.07,.048)
    }
  },glow)
  const launch=build(sky,({box,ball,add})=>{
    ball(0xffd68e,0,.12,0,.64,.64,.07)
    ball(0xfff4d2,-.1,.21,.04,.48,.48,.07)
    box(plum,-.48,-.56,.11,.13,1.2,.09)
    box(plum,-.3,-.21,.11,.55,.06,.08)
    ball(ink,.03,-.25,.11,.156,.46,.12)
    add(tip,rose,.03,.29,.11,.14,.27,.14)
    ball(gold,.03,-.76,.11,.1,.16,.12)
    ball(mint,.03,-.11,.23,.072)
  },glow)
  return f=>{
    const h=f.ceiling-f.floor,mid=(f.floor+f.ceiling)/2
    sky.position.set(0,mid*f.lift-12*f.pitch,-mid*f.pitch-12*f.lift)
    sky.rotation.x=-Math.asin(f.pitch)
    twilight.scale.set(f.width/19,h/10,1)
    launch.scale.setScalar(Math.min(f.width/16,h/11))
    launch.position.set(-f.width*.436,h*.33,0)
  }
}

export function props(root,id,seats,k){
  const lights=fairLights(root,k)
  const stations=[]
  const make={guyline:ribbons,drumskin:drums,postmark:post,skywhale:whaleCrew}[id]
  return (s,t,seat,f)=>{
    lights(f)
    const height=f.ceiling-f.floor,mid=(f.floor+f.ceiling)/2
    // The playable area shrinks when a hint wraps. Use the full viewport
    // to keep both stations in place throughout an aim or swing.
    const split=!!s.local,stack=split&&(f.view??height)>f.width
    const w=split&&!stack?f.width/2:f.width,h=stack?height/2:height
    const scale=Math.min(w/10,h/7.6)
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const station of stations)station.root.visible=false
    for(let j=0;j<(split?2:1);j++){
      const i=split?j:seat
      if(!stations[j]){
        const stage=k.group(root)
        stations[j]={root:stage,draw:make(stage,k,seats)}
      }
      const station=stations[j]
      const cx=split&&!stack?sides[j]*w/2:0,cy=mid-(stack?sides[j]*h/2:0)
      const {pitch,lift}=f
      station.root.visible=true
      station.root.scale.setScalar(scale)
      station.root.rotation.x=-Math.asin(pitch)
      station.root.position.set(cx,cy*lift,-cy*pitch)
      const pilot=(x,y,z,size,pose={})=>{
        const ground=cy*lift+scale*(y*lift+z*pitch)
        f.pilots[i]={x:cx+x*scale,y:ground,z:-cy*pitch+scale*(z*lift-y*pitch),
          ground,scale:size*scale,headPitch:-.67,noMarker:true,run:0,...pose}
      }
      if(i===seat)f.pointer={x:-cx/scale,z:cy/(scale*pitch),sx:1/scale,sz:1/scale}
      station.draw(s,i,pilot,i===seat?f:null)
    }
  }
}

// A fabric dirigible with a ribbed belly, embroidered smile, seams and
// moon patches. The tail and fin hinge independently under the tow load.
function skyWhale(root,k){
  const {T,build,group}=k
  const whale=group(root), tail=group(whale,1.68,.09,0),fin=group(whale,-.26,-.32,.77)
  const shell=new T.SphereGeometry(1,36,20)
  const dot=new T.SphereGeometry(1,9,6)
  const thread=new T.BoxGeometry()
  build(whale,({add,ball})=>{
    add(shell,0x288dba,-.22,0,0,1.87,.96,.85)
    ball(0x216599,.99,.05,0,.88,.52,.51)
    ball(0x3367a9,1.56,.07,0,.46,.24,.24)
    ball(0xffe1b7,-.38,-.39,.19,1.55,.58,.72,.07)
    ball(0x162548,-1.17,.155,.728,.127,.155,.085)
    add(dot,chalk,-1.207,.215,.798,.043,.048,.031)
    ball(rose,-.9,-.02,.815,.184,.072,.036)
    ball(0x184072,-.51,.81,.14,.22,.23,.22)
    for(let i=0;i<11;i++){
      const a=.99+i*.1
      add(thread,plum,-1.24+.55*Math.cos(a),-.01-.28*Math.sin(a),.755,.063,.037,.046,0,0,.5*Math.cos(a))
    }
    for(let j=-6;j<=5;j++){
      const q=j/7.5
      const x=-.22+1.87*q
      const y=.49*Math.sqrt(1-q*q)
      const z=.85*Math.sqrt(1-q*q-y*y/.96**2)
      add(thread,chalk,x,y,z,.145,.035,.036,0,.54*q,-.37*q)
    }
    for(const x of [-.68,-.42,-.16,.1,.36]){
      const z=.19+.72*Math.sqrt(1-((x+.38)/1.55)**2)
      add(thread,0xf6b893,x,-.51,z-.024,.027,.31,.032,.32,0,-.12)
    }
    for(const [x,y] of [[.28,.29],[.68,.32],[.88,.16],[.46,.13]]){
      const z=.85*Math.sqrt(1-((x+.22)/1.87)**2-(y/.96)**2)
      add(thread,gold,x,y,z,.087,.087,.067,0,.4,.78)
    }
    ball(gold,.04,-.88,.52,.24,.13,.19)
    ball(ink,.04,-.93,.53,.119,.09,.11)
    for(const d of sides){
      ball(mint,-.52+d*.19,1.12,0,.077,.224,.071,-d*.68)
      add(dot,chalk,-.53+d*.43,1.31,0,.064,.091,.065)
    }
  })
  build(tail,({ball,box})=>{
    for(const d of sides){
      ball(0x247caa,.35,d*.19,0,.51,.237,.172,d*.86)
      ball(mint,.57,d*.47,.018,.24,.12,.112,d*.76)
      box(gold,.36,d*.298,.155,.12,.054,.038,0,0,d*.74)
    }
  })
  build(fin,({ball,box})=>{
    ball(0x245a91,.35,-.09,0,.55,.229,.146,-.31)
    ball(sea,.42,-.045,.07,.428,.14,.117,-.31)
    box(gold,.67,-.123,.166,.12,.051,.035,0,0,-.31)
  })
  return (x,y,lean,tick,load)=>{
    whale.position.set(x,y,0)
    whale.rotation.z=lean
    tail.rotation.z=.29*Math.sin(tick*.068)
    fin.rotation.z=-.21+.21*Math.sin(tick*.053)-.32*load
    const keel=new T.Vector3(.04,-.93,.53).applyEuler(whale.rotation)
    return [x+keel.x,y+keel.y]
  }
}

function pump(root,k,d){
  const {T,group,build}=k
  const base=group(root,d*1.26,-2.95,.43)
  const block=new T.BoxGeometry()
  const folds=group(base)
  const pedal=group(base)
  build(base,({add,box})=>{
    box(ink,0,-.08,0,1.78,.21,.84)
    add(block,gold,0,.032,0,1.61,.064,.72)
  })
  build(folds,({add})=>{
    for(let i=0;i<6;i++){
      add(block,i%2?plum:rose,0,(i+.5)/6,0,1.5-i%2*.21,.16,.68-i%2*.11)
    }
  })
  build(pedal,({box,add})=>{
    box(ink,0,0,0,1.52,.15,.81)
    add(block,sea,0,.08,0,1.41,.05,.72)
    for(let j=-3;j<=3;j++)add(block,chalk,j*.18,.112,0,.056,.026,.53)
  })
  return amount=>{
    const h=.63-.36*amount
    folds.scale.y=h
    pedal.position.y=h
    return -2.95+h+.13
  }
}

function whaleCrew(root,k,seats){
  const {T,group,build,glow}=k
  const whale=skyWhale(root,k)
  const pumps=sides.map(d=>pump(root,k,d))
  const partner=group(root)
  const helmet=build(partner,({ball,box})=>{
    box(navy,0,.36,0,.52,.68,.46)
    ball(chalk,0,.86,0,.48,.43,.42)
    ball(navy,0,.84,.29,.403,.306,.212)
    for(const d of sides){
      ball(mint,d*.14,.845,.493,.056,.091,.03)
      ball(chalk,d*.47,.82,0,.108,.176,.15)
      box(gold,d*.3,.39,.09,.19,.42,.22,0,0,d*.52)
      box(ink,d*.16,.079,.048,.211,.17,.28)
    }
    box(rose,0,.48,.245,.23,.12,.071)
  })
  const counters=sides.map(d=>plate(root,k,d*1.27,-3.41,2.24,.61))
  const total=plate(root,k,0,3.31,6.83,.72)
  const anchors=list(Math.ceil(seats/2),j=>{
    const x=(j-(Math.ceil(seats/2)-1)/2)*2.46
    const y=-.55
    const cell=group(root,x,y,.15)
    const teeth=group(cell)
    const bar=new T.BoxGeometry()
    build(cell,({box,add})=>{
      box(ink,0,0,0,1.81,.67,.36)
      add(bar,bands[j],0,.26,.2,1.68,.086,.052)
      for(const d of sides)box(gold,d*.84,.07,.23,.12,.69,.14)
    })
    build(teeth,({add})=>{
      for(let i=-4;i<=4;i++)add(bar,chalk,i*.145,.07,.24,.068,.24,.043)
    },glow)
    const label=plate(root,k,x,y-.46,2.18,.56)
    const strap=cord(root,k,bands[j],.115)
    const bright=cord(root,k,chalk,.05)
    return (sum,lead,local,u,v)=>{
      teeth.position.x=-(sum%5)*.029
      strap(x,y+.27,u,v,lead?.36:.19)
      bright(x,y+.27,u,v,lead?.435:.25)
      label((local?'★ ':'')+(j+1)+' · '+sum,lead?mint:bands[j])
    }
  })
  return (s,i,pilot)=>{
    const {players,event:e}=s
    const p=players[i],j=i>>1,other=p.partner<0?e.ghost:players[p.partner]
    const counts=anchors.map((_,n)=>fair.whaleCrew(s,2*n).total)
    const {total:sum,best}=fair.whaleCrew(s,i)
    const max=Math.max(...counts),leaders=counts.filter(n=>n===max).length
    const difference=counts.length===2?counts[1]-counts[0]:leaders===1?counts.indexOf(max)-(counts.length-1)/2:0
    const sway=counts.length===2?Math.tanh(difference/14):difference/1.5
    const load=Math.max(pulse(p.tick,p.strike,8),pulse(other.tick,other.strike,8))
    const [x,y]=whale(sway*1.12,1.28+.06*Math.sin(p.tick*.042),-.15*sway,p.tick,load)
    anchors.forEach((draw,n)=>draw(counts[n],counts[n]===max&&max>0,n===j,x,y))
    const verdict=!p.pumps?'IDLE':sum<best?'LOSS':sum===best?'TIE':'WIN'
    const done=e.phase==='reveal'
    total(done?verdict+' · '+sum:('~ '+sum+'    /    '+best+' RIVAL'),done&&p.score===0?rose:sum>=best?mint:chalk)
    for(let n=0;n<2;n++){
      const own=n===i%2,member=own?p:other
      const press=pulse(member.tick,member.strike,8)
      const height=pumps[n](press)
      const who=own?'P'+(i+1):p.partner<0?'BOT':'P'+(p.partner+1)
      counters[n]((own?'▶ ':'')+who+' · '+member.pumps,own?hues[i]:chalk)
      if(own)pilot(sides[n]*1.26,height,.48,.72,{lean:sides[n]*press*.4,stroke:press*.65})
      else{
        partner.position.set(sides[n]*1.26,height,.5)
        partner.scale.setScalar(.69)
        helmet.rotation.z=sides[n]*press*.12
      }
    }
  }
}
function ribbonLoop(root,k,open){
  const {T,group,build,glow}=k
  const loop=group(root)
  const box=new T.BoxGeometry()
  build(loop,({add,ball})=>{
    for(const d of sides){
      add(box,open?mint:plum,d*.23,.17,0,.083,.37,.11)
      ball(gold,d*.23,0,.06,.053)
    }
    add(box,gold,0,0,0,.59,.085,.13)
    add(box,open?mint:rose,0,.35,.01,.55,.076,.11)
    if(!open){
      add(box,rose,0,.17,0,.54,.275,.09)
      for(const d of sides)add(box,chalk,0,.17,.054,.37,.052,.04,0,0,.55*d)
    }
  },glow)
  return loop
}

function ribbons(root,k){
  const {T,group,build}=k
  const box=new T.BoxGeometry()
  const field=group(root)
  const stripe=group(field)
  const loops=list(10,()=>{
    const row=group(field)
    const braids=sides.map(d=>cord(row,k,d>0?gold:chalk,.052))
    const cells=sides.map(d=>{
      const open=ribbonLoop(row,k,true),shut=ribbonLoop(row,k,false)
      const strap=cord(row,k,d<0?rose:lilac,.11)
      const label=plate(row,k,d*3.57,.15,.87,.49)
      return (x,y,on,h)=>{
        open.visible=on
        shut.visible=!on
        const buckle=on?open:shut
        buckle.position.set(x,y,0)
        strap(x,y+.35,d*3.1,y+.425,-.08)
        label(String(h),on?mint:chalk)
      }
    })
    return (e,index,tick)=>{
      const r=e.rungs[index]
      row.visible=!!r&&index>0
      if(!row.visible)return
      const [l,rgt]=sides.map(d=>fair.buckle(e,index,d,tick))
      const y=r.height*.62
      row.position.y=y
      row.visible=y+field.position.y<2.2&&y+field.position.y> -3.45
      braids.forEach((draw,n)=>draw(-3.22,.414+n*.045,3.22,.414+n*.045,-.16))
      cells[0](l.x*1.59,0,r.side<0,r.height)
      cells[1](rgt.x*1.59,0,r.side>0,r.height)
    }
  })
  build(stripe,({add})=>{
    for(const d of sides){
      add(box,d<0?rose:lilac,d*3.1,0,-.21,.37,7.3,.14)
      add(box,gold,d*3.1,0,-.08,.061,7.3,.05)
      for(let j=-15;j<=15;j++)add(box,chalk,d*3.1,j*.23,-.07,.22,.025,.065,0,0,d*.29)
    }
    add(box,ink,-4.29,0,-.04,.45,7.3,.16)
    for(let j=-5;j<=5;j++)add(box,gold,-4.29,j*.62,0,.32,.043,.12)
  })
  const net=build(field,({add,box})=>{
    box(ink,0,-.05,0,5.8,.11,.3)
    for(let j=-13;j<=13;j++){
      for(const d of sides)add(new T.BoxGeometry(),gold,j*.206,-.21,0,.42,.029,.05,0,0,d*.81)
    }
  })
  const gloves=sides.map(d=>{
    const cuff=group(field)
    build(cuff,({ball,box})=>{
      ball(chalk,0,0,.24,.162,.135,.127)
      box(gold,0,-.088,.27,.28,.1,.13)
      ball(ink,-d*.115,.048,.28,.064)
    })
    const arm=cord(field,k,navy,.172)
    return (x,y,stretch)=>{
      const end=x+d*.175+d*stretch*.34
      cuff.position.set(end,y+stretch*.19,.15)
      arm(x+d*.25,y-.71,end,y+stretch*.19,.36)
      cuff.rotation.z=d*stretch*.16
    }
  })
  const marker=build(field,({add})=>add(new T.ConeGeometry(.23,.36,4),gold,0,0,0,1,1,1))
  const result=plate(root,k,0,3.32,6.3,.7)
  const tag=plate(root,k,4.35,3.32,1,.65)
  const notch=build(field,({add})=>add(new T.ConeGeometry(.26,.4,4),mint,-4.28,0,.2,1,1,1,0,0,-Math.PI/2))
  return (s,i,pilot,f)=>{
    const p=s.players[i],e=s.event
    const g=fair.glove(e,p)
    const focus=Math.min(p.height,g.y)
    field.position.y=-1.58-.62*focus
    const first=Math.max(1,p.grip-5)
    const next=e.rungs[p.grip+1]
    stripe.position.y=-field.position.y
    net.visible=focus<2.9
    loops.forEach((draw,j)=>draw(e,first+j,p.tick))
    const x=g.x*1.59,y=g.y*.62
    const side=p.leap?.side??p.hand
    notch.position.y=p.height*.62
    marker.visible=!!side&&!!next&&!p.leap
    if(marker.visible){
      const target=fair.buckle(e,p.grip+1,side,p.tick)
      marker.position.set(target.x*1.59-side*.61,target.y*.62+.17,.23)
      marker.rotation.z=-side*Math.PI/2
    }
    const wobble=p.leap?Math.sin(Math.PI*(p.tick-p.leap.at)/p.leap.duration):0
    const z=.04
    pilot(x,y+field.position.y-1.37,z,.91,{
      yaw:side*.33,lean:side*(.32+.34*wobble),stroke:.65,headPitch:-.3
    })
    gloves.forEach((draw,n)=>draw(x,y,side===sides[n]&&!p.leap?1:0))
    const feedback=p.tick>=792?'SECURED':p.leap?p.leap.hit?'LEAP':'MISS':
      pulse(p.tick,p.miss,26)?'DROP':pulse(p.tick,p.strike,22)?'GRIP':
      !side?'CHOOSE':side<0?'← LEFT':'RIGHT →'
    const verdict=e.phase==='reveal'?standing(s,p):feedback
    result(p.height+'  ·  '+verdict,feedback==='MISS'||feedback==='DROP'||verdict==='LOSS'?rose:mint)
    tag('P'+(i+1),hues[i])
    if(!f?.pointer)return
    f.pointer.sx/=1.59
    f.pointer.x=f.pointer.x/1.59+p.x
  }
}
function kite(root,k){
  const {T,build,group}=k
  const a=group(root)
  const bar=new T.BoxGeometry()
  build(a,({add})=>{
    for(const d of sides){
      add(bar,d<0?mint:gold,d*.155,0,0,.438,.438,.036,0,0,Math.PI/4)
      add(bar,ink,d*.154,-.16,.027,.45,.023,.024,0,0,d*Math.PI/4)
      add(bar,chalk,d*.154,.16,.026,.45,.023,.024,0,0,-d*Math.PI/4)
    }
    add(bar,rose,0,0,.049,.097,.63,.038)
    for(let j=0;j<3;j++)add(bar,rose,.05*Math.sin(j*4),-.38-.1*j,.054,.13,.07,.05,0,0,.44*j)
  })
  return a
}

function drums(root,k){
  const {T,build,group,glow}=k
  const bar=new T.BoxGeometry(),arc=new T.TorusGeometry(1,.065,7,36)
  const field=group(root,-1.5,-.76,0)
  const rig=group(field)
  const rim=group(rig)
  const knot=group(rig)
  const line=cord(rig,k,chalk,.043)
  const spring=cord(rig,k,gold,.14)
  const led=cord(rig,k,sea,.09)
  const pad=group(rig,-1.14,-.82,0)
  const sail=kite(rig,k)
  const spool=group(rig,4.11,1.42,0)
  const scale=1.03
  rig.scale.setScalar(scale)
  rig.rotation.y=-.16
  build(rig,({add,box})=>{
    box(ink,-1.21,-.7,-.12,1.5,.21,.42)
    box(rose,-1.21,-.57,-.1,1.35,.08,.41)
    box(ink,4.14,-.05,-.38,.13,3.31,.35)
    box(gold,4.14,1.64,-.36,.3,.27,.43)
    add(arc,0x46768e,0,0,-.36,.56,.56,.56)
    for(const d of sides){
      add(bar,ink,0,d*.48,-.2,1.05,.12,.16)
      add(bar,mint,0,d*.48,-.09,.66,.05,.08)
      add(new T.ConeGeometry(.11,.27,4),gold,-.54,d*.48,-.14,1,1,1,0,0,-Math.PI/2)
    }
    for(let j=0;j<6;j++){
      add(bar,0xa4f3ef,.63+j*.4,-.89,-.21,.24,.036,.028,0,0,.16)
    }
  })
  build(spool,({add,ball})=>{
    add(arc,rose,0,0,-.06,.28,.28,.28)
    ball(navy,0,0,0,.229,.229,.116)
    ball(gold,0,0,.098,.106,.1,.054)
    for(let j=0;j<4;j++)add(bar,chalk,0,0,0,.48,.05,.15,0,0,j*Math.PI/4)
  })
  build(pad,({ball,box})=>{
    ball(gold,0,0,.11,.225,.225,.17)
    ball(ink,0,0,.215,.14,.144,.087)
    box(rose,0,0,.19,.11,.48,.09)
  })
  build(rim,({add,ball})=>{
    ball(0x15506b,0,0,-.034,.46,.48,.12)
    ball(0x47c7c3,0,0,.031,.397,.412,.093)
    add(arc,ink,0,0,.04,.46,.449,.38)
    add(arc,gold,0,0,.11,.412,.428,.35)
    for(let i=0;i<10;i++){
      const a=i*tau/10
      add(bar,chalk,.41*Math.sin(a),.42*Math.cos(a),.148,.085,.043,.03,0,0,-a)
    }
    for(const d of sides)add(bar,chalk,0,0,.12,.47,.062,.022,0,0,d*.78)
  })
  build(knot,({ball,add})=>{
    ball(ink,0,0,.25,.25,.25,.195)
    ball(rose,0,0,.3,.2,.2,.181)
    for(const d of sides){
      add(arc,gold,0,0,.34,.2,.125,.25,0,0,d*.78)
      ball(chalk,d*.14,.15,.417,.039)
    }
    ball(chalk,0,0,.485,.063)
  })
  const feedback=plate(root,k,0,3.33,5.2,.64)
  const score=plate(root,k,3.91,3.33,1.84,.64)
  const slots=list(8,i=>{
    const x=(i-3.5)*1.11
    const cell=group(root,x,-3.14,0)
    const face=plate(cell,k,0,0,.8,.61)
    const outline=build(cell,({add})=>add(bar,gold,0,0,-.06,1.03,.78,.035),glow)
    return (current,won,missed)=>{
      outline.visible=current
      face(won?'✓':missed?'×':String(i+1),won?mint:missed?rose:chalk)
    }
  })
  return (s,i,pilot)=>{
    const p=s.players[i],e=s.event
    const {slot,age,knot:a,rim:r,spent,hit,delta}=fair.drumPose(e,p)
    const lost=delta<=0&&!hit
    const rise=clamp(-delta/20)
    const flash=pulse(p.tick,p.strike,20)
    knot.position.set(a.x,a.y,0)
    knot.rotation.z=(age+slot*13)*.08
    spool.rotation.z=age*.19
    rim.position.set(r.x,r.y,r.z)
    spring(-1.14,-.82,r.x,r.y,-.13)
    led(-1.14,-.82,r.x,r.y,.07)
    const x=a.x+(hit?rise*.42:.11)
    const y=a.y+(hit?.26+.55*rise:.53)
    sail.position.set(x,y,.076)
    sail.rotation.z=.14*Math.sin(age*.1)
    sail.scale.set(hit?.94:.27,hit?.94:.49,.58)
    line(a.x,a.y,x,y,.18)
    pad.rotation.z=r.y*.78
    pilot(field.position.x-1.24*scale,field.position.y-.525*scale,.08,.82,{
      yaw:.66,lean:-.46,stroke:spent?clamp(.5+.5*r.y):.16
    })
    const label=e.phase==='reveal'?standing(s,p):hit?'UP!':lost?'MISS':spent?'SWING':'STRIKE'
    feedback('P'+(i+1)+'   ·   '+label,label==='LOSS'||lost?rose:hit?mint:hues[i])
    score(p.count+' / 8',flash?mint:chalk)
    slots.forEach((draw,n)=>draw(n===slot,!!(p.kites&(1<<n)),p.tick>=e.lines[n].at))
  }
}
function canopy(floor,k){
  const {T,build,glow,group}=k
  // Replay moves the seal. Keep the cloth, hem and stitching in seal space.
  const root=group(floor)
  const origin={seal:{x:0,z:0}}
  const edge=list(96,j=>fair.canopyRim(origin,tau*j/96))
  const cloth=new T.BoxGeometry()
  cloth.clearGroups()
  cloth.deleteAttribute('uv')
  cloth.deleteAttribute('normal')
  const coords=[],colors=[],faces=[]
  const shade=new T.Color()
  for(let j=0;j<edge.length;j++){
    const {x,z}=edge[j]
    for(let t=0;t<=12;t++){
      const f=t/12
      coords.push(x*f,0,z*f)
      shade.set(t===12?gold:j%8<4?0xb33e76:0xc35183)
      colors.push(shade.r,shade.g,shade.b)
      if(t===12)continue
      const a=j*13+t,b=((j+1)%edge.length)*13+t
      faces.push(a,b,a+1,a+1,b,b+1)
    }
  }
  cloth.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  cloth.setIndex(faces)
  cloth.computeVertexNormals()
  const fabric=new T.Mesh(cloth,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
  root.add(fabric)
  const bar=new T.BoxGeometry()
  build(root,({add,ball})=>{
    for(let j=0;j<edge.length;j++){
      const a=edge[j],b=edge[(j+1)%edge.length]
      const dx=b.x-a.x,dz=b.z-a.z
      add(bar,ink,(a.x+b.x)/2,-.07,(a.z+b.z)/2,Math.hypot(dx,dz)+.04,.09,.116,
        0,-Math.atan2(dz,dx))
      if(j%2===0)ball(chalk,a.x,.013,a.z,.036)
    }
    for(let j=0;j<12;j++){
      const a=j*tau/12
      for(let n=0;n<6;n++){
        const r=.42+n*.14
        add(bar,0xffb8a0,r*Math.cos(a),.013,r*Math.sin(a),.069,.014,.021,0,-a)
      }
    }
    ball(ink,0,.029,0,.37,.061,.37)
    ball(gold,0,.057,0,.31,.058,.31)
    ball(rose,0,.066,0,.253,.065,.253)
    for(const d of sides)add(bar,chalk,0,.129,0,.4,.022,.043,0,d*.78)
  },glow)
  const vertices=cloth.attributes.position
  let lastDent=0,lastX=0,lastZ=0
  return (seal,p)=>{
    root.position.set(seal.x,0,seal.z)
    const hit=p.landing&&p.cm!=null
    const dent=hit?pulse(p.tick,p.strike,23):0
    const x=dent?p.landing.x-seal.x:0,z=dent?p.landing.z-seal.z:0
    if(lastDent===dent&&lastX===x&&lastZ===z)return
    lastDent=dent
    lastX=x
    lastZ=z
    for(let i=0;i<vertices.count;i++){
      const distance=dent?Math.hypot(vertices.getX(i)-x,vertices.getZ(i)-z):1
      vertices.setY(i,dent?-dent*.125*clamp(1-distance/.44):0)
    }
    vertices.needsUpdate=true
    cloth.computeVertexNormals()
  }
}

function post(root,k){
  const {T,build,group,glow}=k
  const floor=group(root,0,-1.7,0)
  const sling=group(floor)
  const pennant=group(floor)
  const envelope=group(floor)
  const shadow=group(floor)
  const bar=new T.BoxGeometry(),disc=new T.CylinderGeometry(1,1,1,30)
  const hoops=new T.TorusGeometry(1,.073,6,36)
  const line=cord(root,k,chalk,.054)
  const compass=plate(root,k,-3.47,-2.99,2.52,.62)
  const power=plate(root,k,3.47,-2.99,2.6,.62)
  const message=plate(root,k,0,3.3,6.3,.7)
  const stamp=plate(root,k,4.23,3.3,1.2,.64)
  const cloth=canopy(floor,k)
  floor.rotation.x=.82
  floor.scale.setScalar(.95)
  build(floor,({add,ball})=>{
    // Recess the grid beyond the deepest dent along the camera axis.
    // Compensating in z keeps the projected grid and aim unchanged.
    const y=-.18,z=-2.53+y/Math.tan(floor.rotation.x)
    add(bar,ink,0,y-.16,z,8.8,.12,7.2)
    for(let j=-4;j<=4;j++)add(bar,navy,j,y,z,.966,.041,7.2)
    for(let j=-3;j<=3;j++){
      add(bar,0x353969,0,y+.024,j+z,8.68,.011,.035)
      for(const d of sides)add(bar,sea,d*4.31,y+.04,j+z,.079,.052,.4)
    }
    add(disc,plum,0,.046,0,1.25,.073,1.25)
    add(hoops,gold,0,.082,0,1.17,.27,1.17,Math.PI/2)
    for(let j=-6;j<=6;j++){
      const a=.105*j
      add(bar,j===0?mint:chalk,1.17*Math.sin(a),.119,-1.17*Math.cos(a),.05,.06,j%3?.137:.235,0,-a)
    }
    add(bar,ink,3.49,.3,-3.28,.097,.95,.127)
    ball(gold,3.49,.81,-3.28,.11)
  })
  build(pennant,({add})=>{
    for(let i=0;i<5;i++){
      add(bar,i%2?chalk:rose,.165*i,.06-i*.022,0,.2,.31-i*.045,.042,0,0,-.17)
    }
  })
  build(sling,({add,ball})=>{
    add(bar,ink,0,.16,-.34,.11,.12,1.49)
    add(new T.ConeGeometry(.168,.33,4),mint,0,.21,-1.06,1,1,1,-Math.PI/2)
    for(const d of sides){
      add(bar,gold,d*.65,.31,-.34,.12,.51,.13)
      ball(chalk,d*.65,.59,-.34,.12)
      add(bar,rose,d*.51,.17,-.16,.094,.1,.59,0,d*.26)
    }
  })
  const ropes=sides.map(d=>{
    const cordGroup=group(sling,d*.65,.57,-.34)
    const line=build(cordGroup,({add,ball})=>{
      add(bar,rose,0,0,.5,.081,.061,1)
      for(let j=0;j<5;j++)ball(j%2?gold:chalk,0,0,j/5,.078,.079,.053)
    })
    return pull=>{
      const x=-d*.65,y=-.32,z=.34+pull
      cordGroup.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(x,y,z).normalize())
      line.scale.z=Math.hypot(x,y,z)
    }
  })
  build(envelope,({add,ball})=>{
    add(bar,chalk,0,.041,0,.56,.079,.4)
    for(const d of sides){
      add(bar,0xe69873,d*.143,.091,-.099,.32,.035,.034,0,d*.55)
      add(bar,rose,d*.15,.088,.096,.25,.026,.028,0,-d*.55)
    }
    ball(rose,0,.11,0,.103,.035,.093)
    ball(gold,0,.136,0,.045,.019,.047)
  })
  build(shadow,({add})=>add(disc,ink,0,.017,0,.31,.021,.2),glow)
  const mark=build(floor,({add})=>add(hoops,mint,0,.103,0,.37,.44,.37,Math.PI/2),glow)
  return (s,i,pilot,f)=>{
    const p=s.players[i],e=s.event
    cloth(e.seal,p)
    const pull=clamp((p.range-2.5)/3.2)
    const age=p.sent==null?0:p.tick-p.sent
    const recoil=p.sent==null?1:clamp(1-age/7)
    const a=fair.letter(e,p)
    const launchZ=.31*pull*recoil
    sling.rotation.y=-p.bearing
    ropes.forEach(draw=>draw(launchZ))
    const sign=Math.sign(e.wind)
    pennant.position.set(3.49,.72,-3.28)
    pennant.scale.x=sign*(.47+Math.abs(e.wind)*2.5)
    pennant.rotation.z=.12*Math.sin(p.tick*.18)
    envelope.position.set(a.x,a.y+.04,a.z)
    envelope.rotation.y=-p.bearing
    envelope.rotation.x=age>0&&age<72?Math.sin(age/72*Math.PI)*.41:0
    shadow.position.set(a.x,.016,a.z)
    shadow.scale.setScalar(1-.3*a.y)
    shadow.visible=age>0&&age<72
    mark.visible=p.cm!=null
    if(mark.visible)mark.position.set(a.x,0,a.z)
    const proj=(x,z)=>[x*.95,-1.7-z*.95*Math.sin(.82)]
    const [x,y]=proj(a.x,a.z),[u,v]=proj(e.seal.x,e.seal.z)
    if(p.cm!=null)line(x,y,u,v,1.38)
    else line(0,0,0,0,0)
    const [px,py]=proj(-.72,.72)
    pilot(px,py,.36,.71,{yaw:.54,stroke:p.sent==null?.22:.5,lean:-.3})
    const verdict=p.landing?p.cm==null?'MISS':p.cm+' CM':p.sent!=null?'IN FLIGHT':p.tick>=720?'NO SEND':'AIM'
    const resolved=e.phase==='reveal'
    const summary=resolved?(p.score===6?'WIN':p.score===3?'LANDED':'LOSS')+'  ·  '+verdict+'  /  +'+p.score:
      'P'+(i+1)+'   ·   '+verdict
    message(summary,(resolved&&!p.score||p.landing&&p.cm==null)?rose:mint)
    stamp(sign<0?'←':sign>0?'→':'•',gold)
    compass(Math.round(p.bearing*180/Math.PI)+'°',hues[i])
    power(p.range.toFixed(2)+' M',chalk)
    if(!f?.pointer)return
    const scale=f.pointer.sx
    f.pointer={sx:scale/.95,sz:scale*f.pitch/(.95*Math.sin(.82)),
      x:f.pointer.x/.95,z:(f.pointer.z*f.pitch-1.7)/(.95*Math.sin(.82))}
  }
}
