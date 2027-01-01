import { branchPoint, hullRadius, huskMesh, ribPoint, bootRadius, gustAt, barkPoint, rideTicks } from './runways.js'

const ink=0x132040,shadow=0x26375a,wood=0x743c3d,copper=0xc06032,brass=0xf69631
const gold=0xffd147,cream=0xfff7de,coral=0xff4967,rose=0xb12652
const pool=0x1d8eac,aqua=0x4eefff,mint=0x7affc3,kelp=0x156455,leaf=0x5eb74f
const tau=Math.PI*2,sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clip=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))

// The public Three bundle has a small geometry API. Allocate one indexed
// skin per moving rib and bend its cross sections in place, without a
// chain of joints, cracks or a new allocation per face every frame.
function skin(root,{T,glow},rows,colors){
  const geo=new T.BoxGeometry(),stride=colors.length*2,indices=[],rgb=[]
  const xyz=new T.Float32BufferAttribute(new Float32Array((rows+1)*stride*3),3)
  for(let i=0;i<=rows;i++)colors.forEach((color,j)=>{
    const c=new T.Color(color),a=i*stride+j*2,b=a+stride
    rgb.push(c.r,c.g,c.b,c.r,c.g,c.b)
    if(i<rows)indices.push(a,a+1,b,b,a+1,b+1)
  })
  geo.clearGroups()
  geo.deleteAttribute('normal')
  geo.deleteAttribute('uv')
  geo.setAttribute('position',xyz)
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(indices)
  const mesh=new T.Mesh(geo,glow)
  mesh.frustumCulled=false
  root.add(mesh)
  return sample=>{
    mesh.visible=!!sample
    if(!sample)return
    let v=0
    function put(x,y,z){
      xyz.setXYZ(v++,x,y,z)
      if(v%stride!==1&&v%stride!==0)xyz.setXYZ(v++,x,y,z)
    }
    for(let i=0;i<=rows;i++)sample(i/rows,put)
    xyz.needsUpdate=true
  }
}

// Bell-shaped glass fruit hangs from bent lengths of brass tubing.
function fruit({add,ball,box},gem,x,y,z,r,dir){
  box(copper,x,y+.93*r,z,.17*r,r,.17*r)
  ball(kelp,x+dir*.46*r,y+.86*r,z,.7*r,.25*r,.27*r,dir*.46)
  add(gem,dir>0?0xff7967:0x26d5cc,x,y,z,.83*r,r,.83*r)
  ball(cream,x-.29*r,y+.28*r,z+.66*r,.19*r,.32*r,.12*r,-.47)
  ball(gold,x,y-.86*r,z,.34*r,.19*r,.34*r)
}

function coast(root,{T,build,glow,group}){
  const bay=group(root),gem=new T.DodecahedronGeometry(1)
  build(bay,({add,ball,box})=>{
    const pane=new T.BoxGeometry()
    add(pane,0x407a91,0,0,-2,26,24,.1)
    add(pane,0x205571,0,-4.48,-1.8,26,12,.1)
    for(let j=0;j<29;j++)box(0x3b869b,6*Math.sin(j*7.7),1.38-(j%7)*.36,-1.61,.32+.17*(j%4),.048,.06)
    for(const d of sides)for(let j=0;j<7;j++)
      ball(0x315e78,d*(1.5+j*.86),1.39,-1.69,.97,.25+.36*Math.sin(j*.8)**2,.28)
    // A little pad across the sound, seen between the trunks.
    const pad=-3.14
    ball(0x66b89e,pad,1.46,-1.12,1.08,.13,.35)
    box(shadow,pad,1.62,-1.06,1.24,.16,.41)
    ball(cream,pad,2.09,-1,.255,.57,.25)
    ball(coral,pad,2.5,-1,.18,.26,.18)
    ball(ink,pad,2.15,-.78,.14)
    for(const d of sides)ball(coral,pad+.25*d,1.88,-.91,.1,.25,.13,.34*d)
  },glow)
  build(bay,api=>{
    const {add,box}=api
    for(const d of sides){
      box(wood,5.45*d,-.7,.2,.6,11,.7,0,0,-d*.18)
      box(copper,5.23*d,-.7,.43,.22,11,.57,0,0,-d*.18)
      box(brass,4.9*d,2.98,.19,2.55,.23,.31,0,0,d*.47)
      fruit(api,gem,d*4.14,1.89,.24,.51,d)
      for(let j=0;j<12;j++)
        add(gem,j%3?0x175465:0x297467,d*(4.7+.82*Math.sin(j*2)),-3.72+.32*j,.4,
          .87,.33,.47,0,0,d*.54)
    }
  })
  return f=>{
    const mid=(f.floor+f.ceiling)/2
    bay.rotation.x=-Math.asin(f.pitch)
    bay.position.set(0,mid*f.lift-19*f.pitch,-mid*f.pitch-19*f.lift)
    bay.scale.set(f.width/12,(f.ceiling-f.floor)/8,1)
  }
}

function chevron(root,{build,glow},color){
  return build(root,({box})=>{
    for(const d of sides){
      box(ink,.22*d,0,0,.72,.28,.09,0,0,-d*.57)
      box(color,.22*d,0,.06,.62,.14,.05,0,0,-d*.57)
    }
  },glow)
}

function finish(root,{T,build,glow},w){
  return build(root,({add,box,ball})=>{
    const tile=new T.BoxGeometry()
    for(let j=0;j<10;j++)for(let l=0;l<2;l++)
      add(tile,(j+l)%2?cream:ink,(j-4.5)*w/10,-l*.15,0,w/10,.15,.15)
    for(const d of sides){
      box(brass,w*.5*d,.27,0,.13,.94,.18)
      ball(gold,w*.5*d,.7,0,.17)
    }
  },glow)
}

// Enamel number plates work on masked snapshots without a text canvas.
function plate(root,{T,glow,hue,build},i){
  const segments=['12','01346','01236','1256','02356','023456','012','0123456']
  return build(root,({add,box})=>{
    const rim=new T.CylinderGeometry(1,1,1,12)
    add(rim,ink,0,0,0,.53,.11,.53,tau/4)
    add(rim,hue[i],0,0,.06,.44,.08,.44,tau/4)
    for(const seg of segments[i]){
      const j=Number(seg)
      if(j===0||j===3||j===6)box(ink,0,j===0?.27:j===3?-.27:0,.12,.38,.105,.06)
      else box(ink,(j<3?.143:-.143)-(i?0:.143),j===1||j===5?.134:-.134,.12,.105,.337,.06)
    }
  },glow)
}

export function props(root,id,seats,k){
  const backdrop=coast(root,k),panels=[]
  const create={branchline,husk,windstitch,barkecho}[id]
  return (s,t,seat,f)=>{
    backdrop(f)
    const split=s.local&&id!=='barkecho',height=f.ceiling-f.floor
    const stacked=split&&height>f.width*.85
    const w=f.width/(split&&!stacked?2:1),h=height/(stacked?2:1)
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const panel of panels)panel.frame.visible=false
    for(let j=0;j<(split?2:1);j++){
      if(!panels[j]){
        const frame=k.group(root)
        panels[j]={frame,badge:plate(frame,k,j),...create(frame,k,seats)}
      }
      const {frame,width,height:span,draw,badge}=panels[j]
      const scale=Math.min(w/width,h/span),cx=split&&!stacked?sides[j]*w/2:0
      const across=id==='barkecho'?Math.min(w/width,scale*1.69):scale
      const cy=(f.ceiling+f.floor-(stacked?sides[j]*h:0))/2
      frame.visible=true
      frame.scale.set(across,scale,scale)
      frame.rotation.x=-Math.asin(f.pitch)
      frame.position.set(cx,cy*f.lift,-cy*f.pitch)
      badge.visible=split
      badge.position.set(-width/2+.49,-span/2+.49,4)
      badge.scale.setScalar(clip(19/(scale*f.unit),.65,.88))
      // A point in a moving diorama goes through the same transform
      // whether it belongs to the mesh, the astronaut or the mouse.
      const pilot=(i,x,y,z,size,pose={},dx=1,dz=0)=>{
        const u=cx+x*across,v=cy+y*scale,d=z*scale
        const ground=v*f.lift+d*f.pitch
        f.pilots[i]={x:u,y:ground,z:d*f.lift-v*f.pitch,scale:scale*size,ground,noMarker:true,...pose}
        if(i===seat){
          const p=s.players[i],sx=1/(dx*across),sz=dz?f.pitch/(dz*scale):0
          f.pointer={x:p.x-u*sx,z:p.z+v*sz/f.pitch,sx,sz}
        }
      }
      draw(s,split?j:seat,pilot,f.unit*scale)
    }
  }
}

function branchline(frame,k){
  const {T,build,group,glow}=k
  const lane=skin(frame,k,46,[ink,brass,cream,copper,ink,pool,0x52c8c0,pool,ink,copper,cream,brass,ink])
  const ribbon=skin(frame,k,32,[cream,gold,cream])
  const hull=group(frame),wing=new T.Shape()
  wing.moveTo(0,0)
  wing.lineTo(.31,.2)
  wing.quadraticCurveTo(.82,.42,.73,1.21)
  wing.lineTo(.03,.64)
  wing.closePath()
  const cloth=new T.ExtrudeGeometry(wing,{depth:.05,bevelThickness:.016,bevelSize:.016,bevelSegments:1})
  build(hull,({ball,box})=>{
    ball(ink,0,0,0,hullRadius*1.25,.22,.88)
    ball(copper,0,.069,0,.435,.21,.88)
    ball(gold,0,.154,0,.417,.157,.82)
    ball(wood,0,.191,.02,.364,.126,.57)
    for(const d of sides)box(cream,.367*d,.183,.02,.078,.106,1.04)
    ball(coral,0,.229,-.715,.146,.17,.275)
  })
  const sails=sides.map(d=>{
    const stalk=group(hull,d*.294,.216,.1)
    stalk.rotation.y=d<0?Math.PI:0
    build(stalk,({add,box,ball})=>{
      add(cloth,rose,0,0,0,1,1,1)
      add(cloth,coral,.05,.08,d*.047,.86,.86,1)
      box(gold,.378,.917,d*.105,.067,.98,.061,0,0,-.91)
      ball(cream,.737,1.199,0,.087)
    })
    return stalk
  })
  const spray=list(5,j=>build(frame,({ball})=>ball(j%2?gold:cream,0,0,0,.06,.18,.067),glow))
  const flags=finish(frame,k,3.1)
  const stitches=list(5,()=>sides.map(()=>build(frame,({box})=>box(cream,0,0,0,.097,.041,.44),glow)))
  const wake=sides.map(()=>build(hull,({ball})=>ball(aqua,0,0,0,.084,.075,.46),glow))
  const tank=group(frame,0,-3.06,2.63)
  build(tank,({ball,box})=>{
    box(ink,0,0,0,2.44,.73,.32)
    for(const d of [-1,0,1])ball(brass,d*.7,0,.16,.316,.316,.092)
  })
  const chambers=list(3,j=>{
    const bulb=group(tank,(j-1)*.7,0,.24)
    build(bulb,({ball})=>ball(ink,0,0,0,.261,.261,.093))
    return build(bulb,({ball})=>{
      ball(j?mint:gold,0,0,.078,.233,.233,.126)
      ball(cream,-.083,.09,.173,.063)
    },glow)
  })
  const folded=build(tank,({box})=>{
    for(const d of sides)box(coral,0,0,.48,.13,.73,.12,0,0,.88*d)
  },glow)
  return {width:9.18,height:7.54,draw(s,i,pilot){
    const p=s.players[i],e=s.event,base=branchPoint(e,p.distance)
    const c=Math.cos(base.yaw),b=Math.sin(base.yaw)
    const end=Math.min(7.7,e.length-p.distance),tail=Math.min(1.96,p.distance)
    // Rigid chase basis at the hull. Taper the far channel laterally so
    // the next curve stays visible even on the uphill helical section.
    function station(a){
      const q=branchPoint(e,p.distance+a),dx=q.x-base.x,dz=q.z-base.z
      const yaw=q.yaw-base.yaw,zoom=1/(.8+.111*Math.max(0,a))
      const x=(c*dx+b*dz)*zoom,y=q.y-base.y,z=c*dz-b*dx
      const sn=Math.sin(yaw),cs=Math.cos(yaw)
      return {x,y:-1.69+.62*y-.47*z,z:.605*y+.796*z,w:q.width,zoom,sn,cs}
    }
    function section(q,put,list){
      for(const [u,v] of list)put(q.x+u*q.cs*q.zoom,q.y-.47*u*q.sn+.796*v,q.z+.796*u*q.sn+.605*v)
    }
    lane((u,put)=>{
      const q=station(u*(end+tail)-tail),w=q.w
      section(q,put,[[-w-.29,-.32],[-w-.26,.21],[-w-.11,.21],[-w,.21],[-w,0],
        [-w+.085,0],[-w*.76,0],[w*.76,0],[w-.085,0],[w,0],[w,.21],[w+.11,.21],[w+.26,.21],[w+.29,-.32]])
    })
    ribbon(end>1.6&&((u,put)=>{
      const a=1.52+(end-1.52)*u,q=station(a)
      const h=.21+.083*Math.sin(p.tick*.115-a*2.6)
      section(q,put,[[-.13,h],[-.073,h],[.073,h],[.13,h]])
    }))
    // The inlaid stitches stay fixed to the track, so acceleration and
    // wall drag remain visible even on a straight length of channel.
    stitches.forEach((stitch,j)=>{
      const a=j*2-p.distance%2,q=station(a)
      stitch.forEach((m,n)=>{
        const u=(q.w-.232)*sides[n]
        m.visible=a>=-tail&&a<end-.22
        m.position.set(q.x+u*q.cs*q.zoom,q.y-.47*u*q.sn+.035,q.z+.796*u*q.sn+.03)
        m.rotation.set(.54,-Math.atan2(q.sn*q.zoom,q.cs),0)
        m.scale.x=q.zoom
      })
    })
    flags.visible=p.distance+end>=e.length
    const last=station(end)
    const across=last.cs*last.zoom,along=last.sn*Math.hypot(.47,.796)
    flags.scale.x=Math.hypot(across,along)
    flags.rotation.set(Math.atan2(.47,.796),-Math.atan2(along,across),0)
    flags.position.set(last.x,last.y+.04,last.z+.06)
    const puff=clip(1-(p.tick-p.strike)/22),scrape=clip(1-(p.tick-p.miss)/10)
    hull.position.set(p.offset*1.25,-1.51,.125)
    hull.rotation.set(.65,-p.angle,-p.angle*.35)
    for(let j=0;j<2;j++){
      const d=sides[j],flatten=p.fold?.16:p.rub===d?.32:1
      sails[j].scale.set(.71+.14*puff,flatten,1)
      sails[j].rotation.z=(1-flatten)*.67-.15*puff
      wake[j].visible=p.speed>0
      wake[j].position.set(.23*d,-.04,.87+puff*.25)
      wake[j].scale.z=p.speed*4+1.14*puff
    }
    spray.forEach((m,j)=>{
      const a=((p.tick+j*3)%13)/13
      m.visible=scrape>0
      m.position.set(Math.sign(p.offset)*(base.width*1.25-a*.44),-1.58+a*.85,.33+.29*(j%2))
      m.rotation.z=Math.sign(p.offset)*.57
      m.scale.setScalar((1-a)*scrape)
    })
    chambers.forEach((m,j)=>m.scale.setScalar(j<p.air?1:j===p.air?Math.max(.01,p.coast/54):.01))
    folded.visible=!!p.fold
    pilot(i,p.offset*1.25,-1.26,.32,.57,{lean:p.angle*1.6,yaw:p.angle*.57},1.25)
  }}
}

function husk(frame,k){
  const {T,build,glow,group}=k,axle=1.35
  const rod=new T.CylinderGeometry(1,1,1,18)
  const gear=(x,y,c)=>{
    const g=group(frame,x,y,0)
    build(g,({add,ball})=>{
      const tooth=new T.BoxGeometry()
      for(let j=0;j<12;j++){
        const a=j*tau/12
        add(tooth,c,.919*Math.sin(a),.919*Math.cos(a),0,.215,.292,.38,0,0,-a)
      }
      add(rod,c,0,0,0,.857,.39,.857,tau/4)
      add(rod,ink,0,0,.185,.708,.103,.708,tau/4)
      for(let j=0;j<6;j++){
        const a=(j+.5)*tau/6
        add(tooth,c,.44*Math.sin(a),.44*Math.cos(a),.254,.126,.62,.08,0,0,-a)
      }
      add(rod,brass,0,0,.27,.302,.14,.302,tau/4)
      ball(cream,0,0,.35,.171,.171,.063)
    })
    return g
  }
  const drive=gear(axle,-1.19,gold),shift=gear(axle,0,aqua)
  build(frame,api=>{
    const {add,box,ball}=api
    const gem=new T.DodecahedronGeometry()
    box(ink,axle,.14,-1.05,2.91,6.08,.53)
    box(shadow,axle,.14,-.78,2.57,5.8,.15)
    for(const d of sides){
      box(copper,axle+d*1.45,.16,-.58,.19,5.12,.29)
      for(const v of sides)ball(gold,axle+d*1.45,.16+v*2.57,-.58,.17)
    }
    box(ink,-2.76,0,-.74,.32,6.36,.36)
    box(brass,-2.76,0,-.56,.178,6.36,.18)
    box(copper,-1.43,-1.26,-.33,3.43,.61,1.02)
    box(ink,-1.38,-1.11,-.11,3.62,.34,1.21)
    box(gold,-1.4,-.925,-.05,3.56,.145,1.23)
    box(brass,-2.78,-.18,-.67,.79,1.63,.92)
    for(const d of sides){
      add(rod,ink,-2.76,-.24+d*.435,-.172,.4,.297,.4,tau/4)
      add(rod,copper,-2.76,-.24+d*.435,.016,.31,.15,.31,tau/4)
    }
    fruit(api,gem,-2.01,-2.13,-.73,.35,1)
  })
  const traveler=build(frame,({box})=>{
    for(let n=0;n<14;n++)box(cream,-2.76,n*.46-2.78,-.425,.22,.08,.076,0,0,.44)
  })
  const rollers=sides.map(d=>{
    const g=group(frame,-2.76,-.24+d*.435,.14)
    build(g,({box})=>{
      for(let j=0;j<3;j++)box(gold,0,0,0,.093,.568,.071,0,0,j*tau/6)
    })
    return g
  })
  const bell=group(frame,-2.76,0,-.17)
  build(bell,({add,ball,disk})=>{
    add(new T.CylinderGeometry(.21,.46,.61,12),gold,0,.36,0,1,1,1)
    disk(brass,0,.08,0,.53,.16)
    ball(coral,0,-.05,0,.157)
    ball(brass,0,.7,0,.129)
  })
  const handle=group(frame,-.71,-.86,.47)
  build(handle,({box,ball})=>{
    box(ink,0,.46,0,.19,1.08,.19)
    box(brass,0,.46,.09,.086,.96,.11)
    ball(coral,0,1,0,.217)
    ball(gold,0,0,0,.176)
  })
  const lamps=list(4,j=>{
    const base=group(frame,-1.21+j*.448,-1.28,.51)
    build(base,({ball})=>ball(ink,0,0,0,.204,.204,.065))
    return build(base,({ball})=>ball(mint,0,0,.074,.148,.148,.081),glow)
  })
  const arrows=sides.map(d=>{
    const m=chevron(frame,k,mint)
    m.rotation.z=d*tau/4
    return m
  })
  const late=chevron(frame,k,gold)
  const slip=build(frame,({box})=>{
    for(const d of sides)box(coral,0,0,0,.17,.93,.085,0,0,d*.78)
  },glow)
  return {width:7.66,height:6.72,draw(s,i,pilot){
    const p=s.players[i],e=s.event,{ready,progress,late:passed}=huskMesh(e,p)
    const open=!p.cooldown&&(!p.huskGear||ready),hit=clip(1-(p.tick-p.strike)/17)
    // Opposed wheels advance by equal tooth counts. The shoulder stays
    // seated throughout the whole public mesh window, then slips clear.
    const r=.78+.045*p.huskGear
    const gap=p.huskGear===4?.04:open?0:passed?.42:
      .19+1.36*clip(1-progress)+.18*clip(p.cooldown/33)
    const joint=drive.position.y+.96*r
    drive.scale.setScalar(r)
    shift.scale.setScalar(r)
    shift.position.y=joint+.96*r+gap
    drive.rotation.z=-p.turns*.026
    shift.rotation.z=tau/24-drive.rotation.z
    arrows.forEach((m,j)=>{
      m.visible=open
      m.position.set(axle+sides[j]*.744,joint,.662)
    })
    late.visible=passed&&!p.cooldown
    late.position.set(axle,joint+.214,.66)
    slip.visible=!!p.cooldown
    slip.position.set(axle,joint+gap/2,.66)
    traveler.position.y=-(p.y%.46)
    rollers.forEach(m=>m.rotation.z=-p.y*2.5)
    handle.rotation.z=p.cooldown?-1.31:.32-.98*hit
    lamps.forEach((m,j)=>m.visible=p.huskGear>j)
    bell.visible=e.height-p.y<2.3
    bell.position.y=1.24+.51*(e.height-p.y)
    bell.rotation.z=p.finish?.32*Math.sin(.28*(p.tick-p.finish)):0
    // Face the lever from above the rim even at the steep portrait pitch.
    // The small upward tilt leaves room for the backward recoil on slips.
    pilot(i,-1.65,-.854,.018,.869,
      {lean:p.cooldown?-.96:.64*hit,yaw:.39,headPitch:frame.rotation.x-.08,stroke:hit*.45})
  }}
}

function windstitch(frame,k){
  const {T,build,group,glow}=k
  const pitch=.4,lift=Math.sqrt(1-pitch*pitch)
  const ribs=[false,true].map(short=>{
    const vein=short?0xc7e967:0x59d2a1
    const rib=skin(frame,k,38,[ink,short?gold:mint,short?leaf:kelp,vein,short?leaf:kelp,short?gold:mint,ink])
    const cuff=group(frame)
    build(cuff,({ball,box})=>{
      for(const d of sides){
        box(copper,d*.47,0,0,.28,.44,.11)
        ball(gold,d*.47,.04,.078,.112,.112,.056)
      }
      box(brass,0,0,-.03,1.12,.18,.16)
    })
    const arrow=chevron(frame,k,short?gold:mint)
    const selected=chevron(frame,k,cream)
    return {rib,cuff,arrow,selected}
  })
  const docks=sides.map(d=>{
    const base=group(frame)
    base.rotation.x=Math.asin(pitch)
    build(base,api=>{
      const {ball,disk,box}=api
      disk(wood,0,-.277,0,1.33,.44)
      disk(brass,0,-.104,0,1.38,.165)
      disk(ink,0,-.017,0,1.28,.075)
      disk(0x247c6b,0,.022,0,1.133,.04)
      const gem=new T.DodecahedronGeometry()
      for(const dir of sides){
        box(copper,dir*1.37,-.34,0,.92,.17,.129,0,0,.35*dir)
        if(d>0)fruit(api,gem,dir*1.69,-.659,0,.371,dir)
        else ball(mint,dir*1.13,.061,0,.102)
      }
    })
    return base
  })
  const summit=finish(frame,k,2.33)
  const rescue=group(frame)
  build(rescue,({ball,ring})=>{
    ring(coral,0,0,0,.44,.102)
    for(let j=0;j<4;j++)ball(cream,.441*Math.cos(j*tau/4),0,.441*Math.sin(j*tau/4),.122)
  })
  rescue.rotation.x=.56
  const boots=build(frame,({ball})=>{
    for(const d of sides)ball(cream,bootRadius*.71*d,0,0,bootRadius*.37,.068,.135)
  },glow)
  const gusts=sides.map(()=>{
    const wave=group(frame)
    build(wave,({box,ball})=>{
      for(let j=0;j<5;j++){
        const x=.27*Math.cos(2.4*j),y=(j-2)*.77
        ball(j%2?cream:mint,x,y,0,.27,.108,.092,.36)
        box(cream,x-.45,y,0,.39,.057,.043)
      }
    },glow)
    return wave
  })
  const direction=chevron(frame,k,cream)
  return {width:11.14,height:7.74,draw(s,i,pilot,px){
    const e=s.event,p=s.players[i],j=Math.min(p.junction,2),quick=e.short[j]
    // One fixed, level view from the fork to the landing. The slope is
    // part of ribPoint, including the crossfall under the outside boot.
    const x0=1.43*quick
    function project(q){
      const y=q.y-j*1.2,z=q.z+j*9
      return [q.x+x0,-2.59+lift*y-pitch*z,3.15+pitch*y+lift*z]
    }
    ribs.forEach(({rib,cuff,arrow,selected},n)=>{
      const side=n?quick:-quick,length=ribPoint(e,j,side,0).length
      rib((u,put)=>{
        const d=length*u,{width:w}=ribPoint(e,j,side,d)
        for(const v of [-w,-w+.079,-w+.17,-.058,.058,w-.17,w-.079,w]){
          const [x,y,z]=project(ribPoint(e,j,side,d,v))
          put(x,y,z)
        }
      })
      const [a,b,c]=project(ribPoint(e,j,side,.209*length))
      arrow.position.set(a,b+.086,c+.16)
      arrow.rotation.z=-side*.8
      selected.visible=side===p.side
      selected.rotation.z=arrow.rotation.z
      selected.position.set(a+.33*side,b+.371,c+.075)
      const [x,y,z]=project(ribPoint(e,j,side,.59*length))
      cuff.position.set(x,y-.18,z-.34)
      cuff.scale.x=2.13*ribPoint(e,j,side,.59*length).width
      cuff.rotation.z=n?-side*.16:0
    })
    docks.forEach((m,n)=>m.position.set(...project(ribPoint(e,j,quick,n*20))))
    summit.visible=j===2
    summit.position.copy(docks[1].position)
    summit.position.y+=.271
    summit.position.z+=.32
    const next=e.gusts.find(g=>g.start+48>p.tick)
    const wind=gustAt(e,p.tick),until=next?next.start-p.tick:Infinity
    direction.visible=until<84
    if(next){
      direction.position.set(-quick*2.36,2.95,1.8)
      direction.rotation.z=-next.dir*tau/4
      direction.scale.setScalar(1+Math.abs(wind)*.38)
    }
    gusts.forEach((m,n)=>{
      const u=(82-until-n*24)/108
      m.visible=u>0&&u<1
      if(!m.visible)return
      m.position.set(next.dir*(u-.5)*9.17,.141+.18*Math.sin(u*tau),1.73)
      m.scale.x=next.dir
    })
    const [x,y,z]=project(p)
    rescue.visible=!!p.stun
    rescue.position.set(x,y,z+.086)
    boots.visible=!p.stun
    boots.position.set(x,y+.016,z+.065)
    pilot(i,x,y+.045,z+.033,clip(20/px,.68,.81),
      {lean:p.stun?0:p.angle*2.43,yaw:p.side*.21,stroke:p.stun?.92:0},1,pitch)
  }}
}

const sapX=1.3,sapY=-4.59
function poolPoint(q){
  return [q.x*sapX,sapY+q.y-.12*q.z,q.z]
}

// Only a publicly ridden line has a curve. Build it in travel order so
// the cutaway exposes just the part reached by the first bubble.
function siphon(frame,k,j,line){
  const {T,build,group,glow}=k
  const [x,y]=poolPoint(barkPoint(j,line,false,0))
  const base=group(frame,x,y-.57,.67)
  build(base,({add,ball,box})=>{
    const bezel=new T.CylinderGeometry(1,1,1,14)
    add(bezel,brass,0,0,0,.467,.164,.467,tau/4)
    add(bezel,ink,0,0,.091,.383,.125,.383,tau/4)
    ball(cream,0,0,.167,.11)
    box(brass,0,.44,-.63,1.12,.158,.974)
    box(ink,0,.527,-.63,1.014,.105,.94)
  })
  const lift=chevron(base,k,mint)
  lift.scale.setScalar(.54)
  lift.position.z=.2
  const loop=build(base,({add,box,ball})=>{
    ball(ink,0,0,.19,.284,.284,.064)
    add(new T.TorusGeometry(.205,.056,6,19,tau*.82),coral,0,0,.277,1,1,1,0,0,.18)
    box(coral,.144,-.148,.29,.198,.096,.09,0,0,.43)
    box(coral,.195,-.184,.29,.098,.165,.09,0,0,.43)
  },glow)
  const head=build(frame,({ball})=>{
    ball(aqua,0,0,0,.163)
    ball(cream,-.041,.05,.117,.068)
  },glow)
  const steps=26
  let path,rising
  return e=>{
    const mark=e.marks[j][line]
    if(!mark){
      lift.visible=loop.visible=head.visible=false
      if(path)path.visible=false
      return
    }
    const u=clip((e.tick-mark.start)/rideTicks)
    const at=v=>poolPoint(barkPoint(j,line,mark.rise,v))
    if(!path||mark.rise!==rising){
      if(path){
        path.removeFromParent()
        path.geometry.dispose()
      }
      rising=mark.rise
      const glass=new T.CylinderGeometry(1,1,1,7)
      const bubble=new T.SphereGeometry(1,7,5)
      path=build(frame,({add})=>{
        for(let n=0;n<steps;n++){
          const [x,y,z]=at(n/steps),[a,b,c]=at((n+1)/steps)
          const dx=a-x,dy=b-y,dz=c-z,len=Math.hypot(dx,dy,dz)
          add(glass,rising?0x168372:0x9c3853,x+dx/2,y+dy/2,z+dz/2,.122,len+.034,.122,
            Math.atan2(dz,Math.hypot(dx,dy)),0,-Math.atan2(dx,dy))
          const r=n%3?.047:.092
          add(bubble,rising?mint:0xff977f,x,y,z+.107,r,r,r)
        }
      },glow)
    }
    path.visible=true
    const g=path.geometry
    g.setDrawRange(0,Math.floor(u*steps)*(g.attributes.position.count/steps))
    head.visible=u<1
    head.position.set(...at(u))
    lift.visible=!!rising&&u>=1
    loop.visible=!rising&&u>=1
  }
}

function barkecho(frame,k,seats){
  const {T,group,build,hue,glow}=k
  build(frame,api=>{
    const {add,box,ball}=api
    const gem=new T.DodecahedronGeometry(1)
    box(ink,0,0,-2.54,9.84,10.74,.83)
    box(0x273961,0,0,-2.08,9.31,10.21,.39)
    for(const d of sides){
      box(wood,d*4.96,-.14,-1,.73,10.19,1.22)
      box(copper,d*4.64,-.06,-.71,.24,10.4,1.26)
      for(let j=0;j<3;j++){
        const y=sapY+3*j
        box(brass,d*4.93,y-.14,-1,.998,.582,1.48)
        box(gold,d*4.93,y+.07,-1,1.046,.086,1.51)
        fruit(api,gem,d*5.13,y+1.71,-.13,.342,-d)
      }
    }
    for(let j=0;j<4;j++){
      const y=sapY+3*j
      box(wood,0,y-.396,-.37,9.6,.666,1.33)
      box(brass,0,y-.259,-.298,9.54,.45,1.581)
      box(pool,0,y-.167,-.266,9.39,.298,1.71)
      box(aqua,0,y-.069,-.243,9.31,.117,1.78)
      for(const d of sides)ball(gold,d*4.63,y+.032,.31,.172)
      if(j===3)for(const d of sides)for(let n=0;n<3;n++)
        add(gem,mint,d*(3.22+n*.466),y+.173,-.42,.46,.24,.27,0,0,d*.66)
    }
  })
  const goal=finish(frame,k,4.73)
  goal.position.set(0,sapY+8.79,.665)
  const routes=list(9,n=>siphon(frame,k,Math.floor(n/3),n%3))
  const fleet=list(seats,i=>{
    const skiff=group(frame),badge=plate(skiff,k,i)
    build(skiff,({ball,box})=>{
      ball(ink,0,-.113,0,.55,.157,.389)
      box(hue[i],0,-.047,0,1.06,.143,.744)
    })
    const tether=build(frame,({box})=>box(hue[i],0,0,0,1,.05,.056),glow)
    const signal=build(skiff,({box})=>{
      for(const d of sides)box(cream,.578*d,.034,0,.119,.45,.158,0,0,-d*.312)
    },glow)
    return {skiff,badge,tether,signal}
  })
  return {width:11.61,height:11.81,draw(s,seat,pilot,px){
    const e=s.event,used=[]
    routes.forEach(route=>route(e))
    const local=i=>s.local?i<2:i===seat
    // The closest board keeps the true contact. A tether joins other
    // hulls to the same position when several pilots enter one siphon.
    const order=list(seats,i=>i).sort((a,b)=>Number(local(b))-Number(local(a)))
    for(const i of order){
      const p=s.players[i],own=local(i)
      const [a,b,c]=poolPoint(p),{skiff,badge,tether,signal}=fleet[i]
      const size=own?clip(18/px,.585,.726):.41
      const offsets=[0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6,-7,7]
      const u=offsets.find(n=>{
        const x=a+.75*n
        return Math.abs(x)<4.465&&used.every(q=>Math.abs(q.y-b)>.81||Math.abs(q.x-x)>(size+q.size)*.73)
      })??0
      const x=a+.75*u,y=b+.093,z=c+.19
      used.push({x,y:b,size})
      skiff.position.set(x,y,z)
      skiff.scale.setScalar(own?.93:.626)
      signal.visible=own&&p.line>=0&&!p.ride&&!p.finish
      badge.visible=own
      // Keep all seven segments clear of the helmet and ears in portrait.
      badge.position.set(.59,1.045,2)
      badge.scale.setScalar(.579)
      tether.visible=!!u
      tether.position.set((x+a)/2,y-.028,z+.024)
      tether.scale.x=Math.abs(x-a)
      pilot(i,x,y+.026,z,size,
        {depth:own?.22:0,headPitch:frame.rotation.x,lean:p.ride?.32*Math.sin(tau*p.ride/rideTicks):0},sapX)
    }
  }}
}
