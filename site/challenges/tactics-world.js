// Shared screens use only the public board, including for the hosting pilot.
const ink=0x131e43, steel=0x4765a0, sun=0xffd337, sky=0x54f2ff
const mint=0x62ffad, rose=0xff567c, orange=0xff8e28
const sides=[-1,1], half=Math.PI/2
const mine=(s,i,seat)=>s.local?i<2:i===seat
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))

export function props(root,id,seats,kit){
  const scene={fault,auction,spore,burrow}[id](root,seats,kit)
  const badges=list(seats,()=>badge(root,kit))
  const clock=deadline(root,id,kit)
  return (s,t,seat,frame)=>{
    scene(s,t,seat,frame)
    clock(s.event,frame)
    const e=s.event, reveal=e.phase==='reveal'
    badges.forEach((tag,i)=>{
      const p=frame.pilots[i], local=mine(s,i,seat)
      tag.visible=!p.hidden&&(id!=='fault'||local)
      if(!tag.visible)return
      const earned=e.awards[i]
      const mark=reveal?(earned?'+'+earned:'0'):local&&e.locked[i]?'✓':i+1
      tag.write(mark,reveal?(earned?mint:rose):kit.hue[i],local)
      tag.renderOrder=local?14:13
      const size=(local?.87:.73)*(reveal?1+.16*Math.sin(e.reveal*Math.PI):1)
      tag.scale.setScalar(size)
      tag.position.set(p.x,p.y,p.z)
      tag.position.y+=p.offset*frame.lift
      tag.position.z-=p.offset*frame.pitch
    })
  }
}

// Two steps share the three-second dial. The white tooth is the automatic
// scan or dive. The last amber segment is the final second to act.
function deadline(root,id,{T,group,build,glow,white}){
  const timed=id==='fault'||id==='burrow'
  const dial=group(root)
  const track=new T.RoundedBoxGeometry(6.18,.341,.126,2,.062)
  build(dial,({box,add})=>{
    add(track,ink,0,0,0,1,1,1)
    if(timed)box(white,-1,0,.139,.121,.399,.058)
  },glow)
  const bar=build(dial,({add})=>add(track,white,.5,0,0,1/6.18,.55,.61),glow.clone())
  bar.position.set(-3,0,.092)
  return (e,{pitch,lift})=>{
    const level=id==='fault'?3.83*pitch+1.32:timed?4.64:4.159
    dial.position.set(0,level*lift+5*pitch,-level*pitch+5*lift)
    dial.rotation.x=-Math.asin(pitch)
    bar.visible=e.timeLeft>0
    bar.scale.x=6*e.timeLeft
    bar.material.color.setHex(e.timeLeft<.145?rose:e.timeLeft<1/3?sun:mint)
  }
}

function badge(root,{T}){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  let last
  tag.write=(text,color,local)=>{
    const key=text+'-'+color+'-'+local
    if(last===key)return
    last=key
    ctx.clearRect(0,0,128,128)
    ctx.fillStyle='#111b3f'
    ctx.beginPath()
    ctx.arc(64,64,60,0,Math.PI*2)
    ctx.fill()
    if(local){
      ctx.strokeStyle='white'
      ctx.lineWidth=11
      ctx.stroke()
    }
    ctx.fillStyle='#'+color.toString(16).padStart(6,'0')
    ctx.beginPath()
    ctx.arc(64,64,local?47:51,0,Math.PI*2)
    ctx.fill()
    ctx.fillStyle='#111b3f'
    ctx.font='1000 88px system-ui'
    ctx.textAlign='center'
    ctx.fillText(text,64,96,88)
    map.needsUpdate=true
  }
  root.add(tag)
  return tag
}

function fault(root,seats,{group,build,glow,white,hue,tau}){
  const rack=group(root)
  const caps=list(4,()=>{
    const base=group(rack)
    build(base,({disk,ring,box})=>{
      disk(ink,0,.049,0,1.25,.086)
      ring(steel,0,.104,0,1.17,.06)
      disk(0x4c79b9,0,.18,0,.76,.31)
      disk(0x294c91,0,.35,0,.79,.16)
      for(let j=0;j<12;j++){
        const a=j*tau/12
        box(0x94c2f5,.713*Math.sin(a),.331,.713*Math.cos(a),.109,.295,.208,0,a)
      }
    })
    const cap=build(base,({disk,box,ring})=>{
      disk(0xb5d7ff,0,0,0,.69,.17)
      ring(white,0,.052,0,.601,.059)
      disk(ink,0,.096,0,.515,.064)
      for(const a of [0,half])box(sun,0,.136,0,.185,.067,.72,0,a)
    })
    const burst=build(base,({disk,box})=>{
      disk(rose,0,.46,0,.68,.09)
      box(ink,-.085,.521,-.29,.164,.071,.733,0,.563)
      box(ink,.018,.523,0,.499,.07,.157)
      box(ink,.089,.521,.294,.164,.071,.733,0,-.509)
      for(let j=0;j<9;j++){
        const a=j*tau/9
        box(j%2?rose:sun,1.16*Math.sin(a),.661,1.16*Math.cos(a),.151,.149,.587,0,a)
      }
    },glow)
    return {base,cap,burst}
  })
  const axes=[sky,sun].map((color,i)=>{
    const pad=group(root)
    build(pad,({disk,ring})=>{
      disk(ink,0,.082,0,1,.16)
      ring(color,0,.132,0,.899,.069)
      disk(steel,0,.177,0,.781,.088)
    })
    const icon=build(pad,({box})=>{
      box(color,0,.255,0,1.21,.05,.191)
      for(const d of sides)for(const v of sides)
        box(color,d*.481,.256,v*.147,.175,.051,.563,0,-v*d*.806)
    },glow)
    icon.rotation.y=i*half
    const rails=build(rack,({box})=>{
      for(const d of sides)box(color,0,.144,d*.93,5.43,.079,.15)
      for(const d of sides)for(const j of [-1,0,1])
        box(color,d*2.685,.141,.428*j,.118,.068,.265)
    },glow)
    rails.rotation.y=i*half
    return {pad,rails,icon}
  })
  const sights=sides.map(()=>build(root,({ring,box})=>{
    ring(white,0,.184,0,1.228,.079)
    for(const a of [0,half,2*half,3*half])
      box(white,1.272*Math.sin(a),.224,1.272*Math.cos(a),.244,.114,.368,0,a)
  },glow.clone()))
  return (s,t,seat,frame)=>{
    const e=s.event, reveal=e.phase==='reveal'
    axes.forEach(({pad,rails,icon},i)=>{
      const {x,z}=e.scanners[i]
      pad.position.set(x,0,z)
      const clue=i?e.col:e.row
      rails.visible=clue>=0
      rails.position.set(i&&rails.visible?e.cells[clue].x:0,i*.013,!i&&rails.visible?e.cells[2*clue].z:0)
      icon.scale.setScalar(rails.visible?.81:1+.117*Math.sin(8*t))
    })
    caps.forEach(({base,cap,burst},i)=>{
      const {x,z}=e.cells[i]
      base.position.set(x,0,z)
      const pop=reveal&&e.fault===i?e.reveal:0
      cap.position.set(.63*pop,.49+1.595*Math.sin(pop*2.35),-1.072*pop)
      cap.rotation.x=-pop*2.2
      burst.visible=pop>0
      burst.scale.setScalar(.72+.49*Math.sin(pop*Math.PI))
      burst.rotation.y=.32*pop
    })
    sights.forEach((m,j)=>{
      const i=s.local?j:seat, p=s.players[i]
      m.visible=(!j||s.local)&&!reveal&&!e.locked[i]&&p.near>=0
      if(!m.visible)return
      const {x,z}=e.cells[p.near]
      m.position.set(x,j*.02,z)
      m.material.color.setHex(s.local?hue[i]:mint)
      m.scale.setScalar(j?.88:1)
    })
    s.players.forEach((p,i)=>{
      const local=mine(s,i,seat)
      const overlap=s.local&&Math.hypot(s.players[0].x-s.players[1].x,s.players[0].z-s.players[1].z)<.84
      // Pull local rigs toward the orthographic camera, keeping their feet
      // fixed to the exact contact point even while standing on a cap.
      const d=local?2:.63
      frame.pilots[i]={x:p.x,y:d*frame.pitch,z:p.z+d*frame.lift,scale:local?.75:.52,
        noMarker:true,offset:(overlap?i===1:p.z< -2.1)?-.757:1.552}
    })
  }
}

// A ticket stays in its tray until settlement, even after the pilot bids.
function auction(root,seats,kit){
  const {T,group,build,glow,white,hue}=kit
  const rig=group(root,0,1.35,-1.88)
  const nut=new T.CylinderGeometry(.84,.84,.43,6)
  const stations=list(4,i=>{
    const bay=group(rig,(i-1.5)*2.36)
    build(bay,({box,ball})=>{
      box(ink,0,-.11,0,2.33,3.19,.33)
      box(steel,0,-.106,.101,2.172,3.038,.274)
      for(const d of sides){
        box(ink,d*.862,.025,.255,.262,2.4,.18)
        ball(white,d*.861,1.16,.334,.071)
      }
      box(ink,0,-1.43,.266,2.245,.453,.586)
      for(let j=-3;j<=3;j++)box(orange,j*.286,-1.435,.572,.129,.324,.043,0,0,-.37)
    })
    const piston=build(bay,({box})=>box(0xb9ccff,0,.5,.342,.504,1,.31))
    piston.position.y=-1.268
    const lift=group(bay)
    build(lift,({add,box})=>{
      box(ink,0,-.811,.513,2.07,.28,.63)
      box(white,0,-.801,.831,1.851,.147,.039)
      add(nut,orange,0,0,.481,1,1,1,half)
      add(nut,sun,0,0,.631,.88,.85,.88,half)
      add(nut,ink,0,0,.706,.724,.818,.724,half)
    })
    const lights=build(lift,({box})=>{
      for(const d of sides)for(let j=-1;j<=1;j++)
        box(mint,d*.87,j*.334,.823,.165,.198,.096)
      box(mint,0,-.802,.872,1.976,.195,.106)
    },glow)
    const number=badge(lift,kit)
    number.position.set(0,0,1.02)
    number.scale.setScalar(1.24)
    return {piston,lift,lights,number}
  })
  const spacing=Math.min(2.06,10.2/seats)
  const tills=list(seats,i=>{
    const x=(i-(seats-1)/2)*spacing
    const tray=group(root,x,.28,4.024)
    build(tray,({box})=>{
      box(ink,0,0,0,1.209,.861,.272)
      box(hue[i],0,-.397,.074,1.107,.119,.21)
      for(const d of sides)box(steel,d*.26,0,.13,.439,.574,.106)
    })
    const tickets=sides.map(d=>build(tray,({box,ball})=>{
      box(sun,d*.26,0,.192,.421,.586,.103)
      box(orange,d*.26,-.122,.25,.41,.062,.039)
      for(const side of sides)ball(ink,d*.26+side*.212,-.119,.265,.048)
    },glow))
    const coin=build(root,({add,box})=>{
      add(nut,orange,0,0,0,.429,.362,.429,half)
      add(nut,sun,0,0,.069,.367,.269,.367,half)
      for(const a of [0,half])box(ink,0,0,.142,.102,.347,.041,0,0,a)
    },glow)
    return {x,tray,tickets,coin}
  })
  return (s,t,seat,frame)=>{
    const e=s.event, reveal=e.phase==='reveal', tilt=-Math.asin(frame.pitch)
    rig.rotation.x=tilt
    stations.forEach(({piston,lift,lights,number},i)=>{
      const active=i===e.wave
      const raise=active?Math.min(1,e.progress*16):0
      lift.position.y=-.336+raise*(.871+.037*Math.sin(7*t))
      piston.scale.y=lift.position.y+.47
      lights.visible=active
      number.write(e.lots[i],active?mint:i<e.wave?steel:sun,false)
      number.scale.setScalar(active?1.37:1.144)
    })
    tills.forEach(({x,tray,tickets,coin},i)=>{
      const p=s.players[i]
      frame.pilots[i]={x,y:.08,z:2.35,scale:seats>6?.7:.82,noMarker:true,offset:1.66}
      tray.rotation.x=tilt
      tickets.forEach((m,j)=>m.visible=j<p.tickets)
      coin.visible=reveal&&e.shown[i]===0&&e.awards[i]>0
      if(!coin.visible)return
      const f=Math.min(1,e.reveal*1.47)
      const arc=Math.sin(f*Math.PI)
      coin.position.set((e.wave-1.5)*2.36*(1-f)+x*f,2.12-1.7*f+arc*1.34,-1.01+5.32*f)
      coin.rotation.set(tilt,2*Math.PI*f,0)
    })
  }
}

function spore(root,seats,kit){
  const {build,group,glow,hue,white,tau}=kit
  const count=Math.floor(seats/2)
  const spacing=Math.min(1.86,(10.9-.28*count)/seats)
  const beds=list(count,k=>{
    const n=!k&&seats%2?3:2
    const bed=group(root)
    const w=n*spacing
    const trim=[0x67ffb2,0xff94c1,0x79d7ff,0xffcd4c][k]
    build(bed,({box,ball})=>{
      box(0x165465,0,.024,0,w,.303,7.87)
      box(trim,0,.157,0,w-.088,.22,7.71)
      box(0x10474e,0,.246,0,w-.29,.129,7.482)
      box(0x864357,0,.33,-1.992,w-.466,.13,3.078)
      for(const d of sides)for(let j=-1;j<2;j++){
        ball(0xefa15b,d*(w/2-.477),.401,-1.772+.78*j,.132,.089,.133)
        ball(0x60d66b,d*(w/2-.526),.592,-2.06+.78*j,.145,.33,.129,d*.542)
      }
    })
    const plant=group(bed,0,.356,-1.89)
    build(plant,({ball})=>{
      ball(0x19a974,0,.496,0,.201,.86,.201)
      for(const d of sides){
        ball(0x42f5a5,d*.456,.436,.196,.594,.216,.273,d*.648)
        ball(0xa8ff51,d*.32,.228,.452,.46,.166,.217,d*.488)
      }
    })
    const cap=build(plant,({ball})=>{
      ball(0xffe9b6,0,1.077,0,.814,.198,.796)
      ball(0xf63c74,0,1.231,0,.834,.562,.804)
      ball(white,0,1.779,0,.206,.051,.203)
      for(let j=0;j<6;j++){
        const a=j*tau/6
        ball(white,.592*Math.sin(a),1.592,.582*Math.cos(a),.141,.095,.13)
      }
    })
    const spark=build(bed,({box})=>{
      for(const d of sides)for(const a of [-.3,.52,1.34])
        box(sun,d*1.048*Math.cos(a),1.71+.953*Math.sin(a),-1.86,.155,.413,.145,0,0,d*(a-half))
    },glow)
    return {bed,plant,cap,spark,w}
  })
  const choices=list(seats,i=>{
    const pod=group(root)
    build(pod,({box,ball})=>{
      box(ink,0,0,0,1,.89,.181)
      box(hue[i],0,-.387,.094,.84,.082,.127)
      ball(steel,0,.049,.121,.12)
    })
    const seed=build(pod,({ball,box})=>{
      box(mint,0,-.057,.251,.092,.432,.103)
      for(const d of sides)ball(mint,d*.146,.148,.268,.21,.105,.101,d*.659)
    },glow)
    const pick=build(pod,({box})=>{
      box(sun,0,-.103,.214,.608,.354,.111)
      for(const d of sides)box(sun,d*.141,.159,.211,.107,.379,.116,0,0,d*.78)
    },glow)
    return {pod,seed,pick}
  })
  return (s,t,seat,frame)=>{
    const e=s.event, reveal=e.phase==='reveal'
    let start=-(spacing*seats+.28*(count-1))/2
    beds.forEach(({bed,plant,cap,spark,w},k)=>{
      const members=e.beds[k]
      bed.position.x=start+w/2
      const f=reveal?Math.min(1,e.reveal*2.31):0
      const winner=reveal?members.find(i=>e.awards[i]>0):undefined
      const solo=winner!==undefined&&e.awards[winner]===3
      const fail=reveal&&winner===undefined
      plant.scale.y=1+f*(fail?-.78:.234)+.051*Math.sin(t*6+k)
      plant.rotation.z=fail?f*1.05:.078*Math.sin(t*4+k)
      spark.visible=reveal&&!fail
      spark.scale.x=1+.155*Math.sin(f*Math.PI)
      const side=solo?members.indexOf(winner)-(members.length-1)/2:0
      cap.position.set(side*spacing*f,solo?.45*Math.sin(f*Math.PI):0,solo?1.018*f:0)
      cap.scale.setScalar(solo?1-.224*f:1)
      members.forEach((i,j)=>{
        const x=start+(j+.5)*spacing
        frame.pilots[i]={x,y:.33,z:2.18,scale:seats>6?.69:.81,noMarker:true,offset:1.545}
        const {pod,seed,pick}=choices[i]
        pod.position.set(x,.396,3.79)
        pod.rotation.x=-Math.asin(frame.pitch)
        seed.visible=reveal&&e.shown[i]===0
        pick.visible=reveal&&e.shown[i]===1
      })
      start+=w+.28
    })
  }
}

function burrow(root,seats,kit){
  const {T,build,group,white,glow,hue,tau}=kit
  const bore=new T.ConeGeometry(.438,1.127,12)
  const hills=list(3,()=>{
    const mound=group(root)
    build(mound,({ball,disk,ring,box})=>{
      ball(0x7e3e57,0,.053,0,1.47,.537,1.34)
      ball(0xff9b46,0,.252,0,1.375,.533,1.246)
      disk(ink,0,.74,0,.699,.131)
      ring(0xffdc79,0,.81,0,.729,.114)
      for(let j=0;j<10;j++){
        const a=j*tau/10
        ball(0xffd56a,1.038*Math.sin(a),.603,.921*Math.cos(a),.128,.071,.131)
      }
      for(const d of sides)box(ink,0,.077,d*2.843,2.914,.149,1.3)
    })
    const cage=build(mound,({ring,box})=>{
      for(const y of [0,.931]){
        ring(ink,0,y,0,.873,.144)
        ring(sky,0,y+.052,0,.886,.099)
      }
      for(let j=0;j<8;j++){
        const a=j*tau/8
        box(sky,.872*Math.sin(a),.483,.872*Math.cos(a),.117,.935,.117)
      }
    })
    const trail=build(mound,({ball})=>{
      for(let j=0;j<10;j++){
        const a=j*tau/10
        ball(j%2?white:0xffde9c,.737*Math.sin(a),.26+.21*Math.sin(a),1.023+.613*Math.cos(a),.311,.245,.296)
      }
    })
    const inside=build(mound,({disk})=>disk(white,0,.828,0,.558,.081),glow.clone())
    return {mound,cage,trail,inside}
  })
  const cars=list(seats,i=>{
    const cart=group(root)
    build(cart,({box,ball})=>{
      box(hue[i],0,.216,0,1.115,.416,1.056)
      for(const d of sides)for(const v of sides)ball(ink,d*.476,.208,v*.342,.186,.203,.203)
    })
    const drill=build(cart,({add})=>{
      add(bore,orange,0,0,-.992,1,1,1,-half)
      add(bore,white,0,0,-1.141,.834,.803,.834,-half)
      add(bore,sun,0,0,-1.326,.612,.591,.612,-half)
    })
    drill.position.y=1.132
    const claw=build(cart,({box})=>{
      for(const d of sides){
        box(sky,d*.313,.327,.748,.163,.232,.668)
        box(white,d*.225,.327,1.084,.341,.231,.164)
      }
    })
    const tether=build(root,({box})=>box(hue[i],0,0,.5,.126,.079,1),glow)
    return {cart,drill,claw,tether}
  })
  return (s,t,seat,frame)=>{
    const e=s.event, reveal=e.phase==='reveal'
    const hiding=e.dived&&!reveal
    hills.forEach(({mound,cage,trail,inside},k)=>{
      mound.position.x=e.hills[k]
      const drill=s.players.some(p=>p.drill&&p.moved&&p.hill===k)
      const covered=s.players.some(p=>!p.drill&&p.moved&&p.hill===k)
      cage.visible=covered
      cage.position.y=reveal?1.332-.716*Math.min(1,e.reveal*3.44):1.247+.075*Math.sin(6*t)
      cage.scale.y=.821
      cage.position.z=.228
      trail.visible=hiding&&drill
      trail.scale.setScalar(.838+.156*Math.cos(t*9))
      inside.material.color.setHex(reveal&&drill?(covered?rose:mint):drill?sun:ink)
    })
    // Fan matching roles out across their rail. Tethers stay connected to
    // the exact active hill until the dive, even for a four-way overlap.
    for(const drilling of [false,true]){
      const row=s.players.map((_,i)=>i).filter(i=>s.players[i].drill===drilling)
        .sort((a,b)=>s.players[a].x-s.players[b].x)
      const left=row.map(i=>s.players[i].x), right=left.slice()
      for(let j=1;j<row.length;j++)right[j]=Math.max(right[j],right[j-1]+1.08)
      for(let j=row.length-2;j>=0;j--)left[j]=Math.min(left[j],left[j+1]-1.08)
      const positions=left.map((x,j)=>(x+right[j])/2)
      const offset=Math.max(0,positions.at(-1)-4.043)+Math.min(0,positions[0]+4.043)
      row.forEach((i,j)=>{
        const p=s.players[i], {cart,drill,claw,tether}=cars[i]
        const x=positions[j]-offset, z=drilling?3.16:-2.56
        const hidden=drilling&&hiding
        const jump=drilling&&reveal&&e.awards[i] ? .42*Math.sin(e.reveal*Math.PI) : 0
        const scale=mine(s,i,seat)?.79:.689
        frame.pilots[i]={x,z,y:.453+jump,scale,hidden,noMarker:true,offset:drilling?-.967:1.524}
        cart.visible=!hidden
        cart.position.set(x,.141+jump,z)
        cart.scale.setScalar(scale*1.19)
        drill.visible=drilling
        drill.rotation.z=12*t
        claw.visible=!drilling
        tether.visible=!hidden&&p.moved
        tether.position.set(x,.589,z)
        const dx=e.hills[p.hill]-x
        tether.rotation.y=Math.atan2(dx,-z)
        tether.scale.z=Math.hypot(dx,z)
      })
    }
  }
}
