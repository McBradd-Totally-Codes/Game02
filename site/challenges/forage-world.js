import {
  hat, mastTop, fallingRings, ringHeight, spool, bundleShadow, nectar, blossomAt,
  draft, draftHeight, draftWind, ribs
} from './forage.js'

const ink=0x152442, wood=0x78433c, copper=0xd37536, brass=0xffb740, sun=0xffe66a
const chalk=0xfff7db, jade=0x147576, mint=0x60ffb9, pool=0x46e6ff, rose=0xff496e
const tau=Math.PI*2, quarter=tau/4, sides=[-1,1]
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const unit=v=>Math.max(0,Math.min(1,v))
const pulse=(tick,at,n=16)=>at>0?1-unit((tick-at)/n):0
const glass=(T,opacity)=>new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})

function repeat(n,root,model){
  return list(n,i=>{
    if(!i)return model
    const copy=model.clone()
    root.add(copy)
    return copy
  })
}

// The kit's full arena hoops are too finely subdivided for the dozens
// of small rings, rivets and bobbins in these views.
function smallParts(k){
  const post=new k.T.CylinderGeometry(1,1,1,18)
  return {...k,build(root,fn,material){
    return k.build(root,kit=>fn({...kit,
      disk:(c,x,y,z,r,h)=>r>1?kit.disk(c,x,y,z,r,h):kit.add(post,c,x,y,z,r,h,r),
      ring:(c,x,y,z,r,t)=>r>1?kit.ring(c,x,y,z,r,t):
        kit.add(new k.T.TorusGeometry(r,t,6,30),c,x,y,z,1,1,1,quarter)
    }),material)
  }}
}

// Across the water. The island and branch tips stay out at the corners
// while the lower fronds frame the terrace, even in a very wide window.
function coast(root,id,{T,group,build,glow}){
  const horizon=group(root),bar=new T.BoxGeometry(),bud=new T.DodecahedronGeometry()
  const [sky,sea,fruit]={
    hatrack:[0xffc781,0x468da5,0xff984a],sunspool:[0xffdf83,0x3c8f98,0xffcf34],
    nectar:[0xf6a9ad,0x6478ad,0xff6596],draft:[0x98e5df,0x347393,0x78edda]
  }[id]
  const water=build(horizon,({add})=>{
    add(bar,sky,0,0,-2,36,60,.05)
    add(bar,sea,0,-26.7,-1.8,36,60,.05)
    for(let i=0;i<68;i++){
      add(bar,i%4?0x77bbc5:0xbbe1d2,5.93*Math.cos(7*i),3.24-i%31*.21,-1.65,.12+i%6*.077,.028,.02)
    }
    for(const d of sides)for(let j=0;j<8;j++){
      const x=d*(5.67+.29*Math.cos(j*8)),y=-4.3+j*.85
      add(bud,0x254b64,x,y,-.7,.81,.87,.36)
      add(bud,0x246669,x,y+.25,-.25,.83,.77,.34)
    }
  },glow)
  const pad=build(horizon,({box,ball})=>{
    ball(0xd19a6e,0,-.12,0,1.68,.33,.76)
    ball(0x55ab81,0,0,0,1.54,.23,.72)
    box(ink,0,.26,0,1.5,.16,.65)
    box(copper,-.61,.79,-.18,.13,1,.12)
    box(brass,-.48,1.22,-.18,.4,.11,.12)
    for(const d of sides)ball(rose,.27*d,.61,.05,.16,.32,.25,d*.28)
    ball(chalk,0,.99,0,.34,.76,.33)
    ball(rose,0,1.55,0,.266,.36,.259)
    ball(ink,0,1.07,.323,.176,.176,.09)
    ball(pool,0,1.07,.368,.121,.121,.08)
  },glow)
  const limb=build(horizon,({ball,box,add})=>{
    box(wood,0,0,0,.33,3.5,.3,0,0,-.33)
    box(brass,-.22,.16,.04,.21,1.54,.19,0,0,.76)
    box(copper,-.78,.68,.04,.93,.2,.24)
    for(let i=0;i<3;i++){
      const x=-.68-.32*i,y=.51-.23*i
      box(brass,x,y,.04,.054,1.38-2*y,.056)
      add(bud,fruit,x,y-.3,.04,.211,.29,.211)
      ball(chalk,x-.086,y-.2,.22,.052,.082,.032,-.31)
      add(bud,jade,x-.16,.76,.05,.27,.107,.16,0,0,-.56)
    }
  })
  return f=>{
    const h=f.ceiling-f.floor,cy=(f.ceiling+f.floor)/2
    horizon.rotation.x=-Math.asin(f.pitch)
    horizon.position.set(0,cy*f.lift-19*f.pitch,-cy*f.pitch-19*f.lift)
    water.scale.set(f.width/12,h/10,1)
    const scale=Math.min(f.width/19,h/12)
    pad.position.set(-f.width*.382,h*.33,0)
    limb.position.set(f.width*.465,h*.32,0)
    pad.scale.setScalar(scale)
    limb.scale.setScalar(scale)
  }
}

// Each playing surface is a uniformly scaled world. The pointer uses the
// inverse orthographic projection, including the incline of the seed bed.
export function props(root,id,seats,k){
  k=smallParts(k)
  const backdrop=coast(root,id,k),views=[]
  const make={hatrack,sunspool,nectar:nursery,draft:harvest}[id]
  return (s,t,seat,f)=>{
    backdrop(f)
    const height=f.ceiling-f.floor,split=s.local&&id==='hatrack'
    const stacked=split&&height>f.width,mid=(f.ceiling+f.floor)/2
    const w=split&&!stacked?f.width/2:f.width,h=stacked?height/2:height
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const view of views)view.stage.visible=false
    for(let j=0;j<(split?2:1);j++){
      const i=split?j:seat
      if(!views[j]){
        const stage=k.group(root)
        views[j]={stage,...make(stage,k,seats)}
      }
      const {stage,bounds,draw}=views[j],{pitch,lift}=f
      const [width,top,bottom]=bounds(pitch,lift)
      const scale=Math.min(w/width,h/(top+bottom))
      const cx=split&&!stacked?sides[j]*w/2:0
      const cy=mid-(stacked?sides[j]*h/2:0)+(bottom-top)*scale/2
      stage.visible=true
      stage.position.set(cx,cy*lift,-cy*pitch)
      stage.scale.setScalar(scale)
      if(i===seat){
        const y=id==='draft'?draftHeight(0):0
        const slope=id==='draft'?draftHeight(1)-y:0
        const ratio=pitch-slope*lift
        f.pointer={sx:1/scale,sz:pitch/(scale*ratio),x:-cx/scale,z:(cy/scale+y*lift)/ratio}
      }
      const pilot=(n,x,y,z,size,pose)=>{
        const p=s.players[n],run=unit(Math.hypot(p.vx,p.vz)/.082)
        const ground=stage.position.y+scale*y
        const local=s.local?n<2:n===seat
        f.pilots[n]={x:cx+scale*x,y:ground,ground,z:stage.position.z+scale*z,
          scale:size*scale,yaw:Math.sin(p.angle)*.62,headPitch:-.65,run,
          lean:.33*run*Math.sin(p.angle),noMarker:true,depth:local?2.3*scale:0,...pose}
        return local?2.3:0
      }
      draw(s,i,pilot,scale*f.unit,f)
    }
  }
}

// Low brass lip, recessed fasteners and clipped moss. Flush inlays keep
// ground contacts unobstructed when a pilot runs right to the edge.
function terrace(root,{T,build},r,grass,edge,strip){
  const leaf=new T.DodecahedronGeometry(),pin=new T.CylinderGeometry(1,1,1,8)
  build(root,({disk,ring,add})=>{
    disk(ink,0,-.51,0,r+.19,.73)
    disk(copper,0,-.38,0,r+.205,.39)
    ring(brass,0,-.57,0,r+.15,.083)
    disk(edge,0,-.16,0,r+.26,.24)
    disk(grass,0,-.056,0,r+.065,.112)
    ring(ink,0,-.005,0,r+.072,.07)
    ring(sun,0,0,0,r,.04)
    for(let i=0;i<48;i++){
      const a=i*tau/48,x=Math.sin(a),z=Math.cos(a)
      if(i%2===0)add(pin,brass,(r+.19)*x,-.036,(r+.19)*z,.056,.062,.056)
      if(i%6===0)for(const d of sides){
        add(leaf,i%4?jade:0x48c985,(r+.33)*x,-.237,(r+.33)*z,.147,.16,.44,-.12,a+.42*d)
      }
      if(i%3&&(r-.18)*z<(strip??r))add(leaf,edge,(r-.18)*x,.006,(r-.18)*z,.041,.013,.11,0,a)
    }
    if(strip){
      const a=Math.acos(strip/r),shape=new T.Shape()
      shape.absarc(0,0,r,quarter-a,quarter+a)
      shape.closePath()
      add(new T.ExtrudeGeometry(shape,{depth:.01,bevelEnabled:false}),edge,0,.018,0,1,1,1,quarter)
      for(let i=-5;i<=5;i++)for(const d of sides){
        add(leaf,chalk,i*.51+d*.068,.037,strip+.11,.047,.024,.15,0,.65*d)
      }
    }
  })
}

// Brief four-point glints are tied to a contact, never to the render clock.
function glint(root,{T,build,glow},color=chalk){
  const cut=new T.DodecahedronGeometry()
  const flare=build(root,({add})=>{
    for(let j=0;j<6;j++){
      const a=j*tau/6
      add(cut,j%2?color:sun,.64*Math.sin(a),.18,.64*Math.cos(a),.079,.111,.24,0,a)
    }
  },glow)
  return (x,y,z,p)=>{
    flare.visible=p>0
    flare.position.set(x,y+.25*(1-p),z)
    flare.scale.setScalar(1.42-.74*p)
    flare.rotation.y=(1-p)*.48
  }
}

// The underside of each bark curl is its contact plane. Even a missed
// collar continues through mast height before it settles into the moss.
function hatrack(root,k){
  const {T,build,group,glow,marker}=k
  const r=hat.radius,high=ringHeight({at:hat.warning},0)
  terrace(root,k,r,0x4aa865,0x286861)
  const trellis=group(root)
  build(trellis,({box,disk,ball,ring})=>{
    for(const d of sides){
      const x=d*3.87
      disk(wood,x,high/2-.25,-2.35,.136,high+.45)
      for(const y of [0,high-.2,high])disk(brass,x,y,-2.35,.213,.19)
      ball(jade,x,high+.15,-2.35,.24)
      box(copper,d*3.82,-.35,-1.8,.33,.28,2.2,0,d*.45)
    }
    box(wood,0,high,-2.35,7.76,.25,.27)
    box(brass,0,high+.087,-2.35,7.79,.079,.3)
    for(let j=-3;j<=3;j++){
      disk(copper,j,high-.168,-2.35,.159,.178)
      ring(brass,j,high-.26,-2.35,.149,.052)
    }
  })
  const sign=[marker(root,'P1','#125774'),marker(root,'P2','#ad361f')]
  const shaft=build(root,({disk})=>disk(ink,0,.5,0,.059,1))
  const pin=build(root,({disk})=>{
    disk(brass,0,-.061,0,.105,.119)
    disk(chalk,0,0,0,.072,.01)
  })
  const rack=repeat(13,root,build(root,({add})=>{
    add(new T.TorusGeometry(.32,.085,6,24),copper,0,.07,0,1,1,.81,quarter)
    add(new T.TorusGeometry(.324,.03,5,24),sun,0,.11,0,1,1,.7,quarter)
  }))
  const flash=glint(root,k)
  const rings=list(4,()=>{
    const drop=group(root)
    const shadow=build(drop,({disk,ring})=>{
      disk(0x133d4c,0,.019,0,hat.catch,.022)
      ring(sun,0,.039,0,hat.catch,.046)
      disk(jade,0,.035,0,.33,.016)
    },glow)
    const aim=build(drop,({ring})=>ring(chalk,0,.058,0,1,.058),glow)
    const shaft=build(drop,({add})=>{
      const bead=new T.CylinderGeometry(1,1,1,6)
      for(let j=0;j<11;j++)add(bead,chalk,0,(j+.45)/11,0,.02,.043,.02)
    },glow)
    const curl=build(drop,({ring,ball})=>{
      ring(wood,0,.078,0,.536,.078)
      ring(brass,0,.131,0,.536,.09)
      ring(chalk,0,.189,0,.536,.044)
      for(const d of sides)ball(0xff7533,d*.54,.154,0,.114,.116,.128)
    })
    return {drop,shadow,aim,shaft,curl}
  })
  return {
    bounds:(p,l)=>[9.35,Math.max(3.8*p+(high+.28)*l,2.65*p+(high+.46)*l)+.16,4.18*p+.8*l+.14],
    draw(s,i,pilot,px){
      const p=s.players[i],top=mastTop(p),visible=fallingRings(s.event,p)
      pilot(i,p.x,0,p.z,.51,{noMarker:true,lean:-1.6*p.leanX})
      sign.forEach((m,n)=>{
        m.visible=!!s.local&&n===i
        const h=Math.min(.96,Math.max(.56,18/px))
        m.position.set(-3.78,high*.76,-2.2)
        m.scale.set(1.52*h,h,1)
      })
      shaft.position.set(p.x,.65,p.z)
      shaft.scale.y=top-.65
      pin.position.set(p.x,top,p.z)
      const contact=pulse(p.tick,p.strike,6)
      const last=contact&&s.event.rings.find(r=>(p.caught&(1<<r.id))&&r.at-4*(p.stack-1)===p.strike)
      rack.forEach((m,n)=>{
        m.visible=n<p.stack
        if(!m.visible)return
        const lean=(n+1)/p.stack,settle=n===p.stack-1&&last?contact:0
        const x=settle?(last.x-p.x)*settle:p.leanX*lean
        const z=settle?(last.z-p.z)*settle:p.leanZ*lean
        m.position.set(p.x+x,hat.mast+n*hat.height,p.z+z)
        m.scale.set(1+.55*settle,1,1+.55*settle)
      })
      flash(p.x,top,p.z,pulse(p.tick,p.strike))
      rings.forEach(({drop,shadow,aim,shaft,curl},j)=>{
        const r=visible[j]
        drop.visible=!!r
        if(!r)return
        const y=ringHeight(r,p.tick),ahead=y>=top
        drop.position.set(r.x,0,r.z)
        curl.position.y=y
        curl.rotation.y=(r.at-p.tick)*.023
        curl.scale.setScalar(ahead?1:unit(y/top))
        shadow.visible=aim.visible=shaft.visible=ahead
        shaft.scale.y=y
        const radius=hat.catch*(1-.75*unit((y-top)/(high-top)))
        aim.scale.set(radius,1,radius)
      })
    }
  }
}

// Trim the light and the sail shadows to the edge of the moss. Transform
// the original unlit mesh each time so a reversed sweep gives the same rim.
function footprint(mesh,radius){
  const pos=mesh.geometry.attributes.position,base=pos.array.slice()
  mesh.frustumCulled=false
  return (x,z,w,d)=>{
    mesh.visible=Math.hypot(x,z)<=radius+Math.max(w,d)
    if(!mesh.visible)return
    for(let j=0;j<base.length;j+=3){
      const a=x+w*base[j],b=z+d*base[j+2]
      const t=Math.min(1,radius/Math.sqrt(a*a+b*b))
      pos.array[j]=a*t
      pos.array[j+2]=b*t
    }
    pos.needsUpdate=true
  }
}

// The golden ellipse and both shadows are projected from spindle height.
// Gauze sails ride overhead so the pilot remains visible through the folds.
function sunspool(root,k,seats){
  const {T,build,group,glow}=k
  const identify=pilotLabels(root,k,seats)
  terrace(root,k,spool.radius,0x348971,0x255263,spool.strip)
  const shaft=group(root,-3.05,0,-3.57),mill=group(shaft,0,1.26,.1)
  build(shaft,({disk,ball})=>{
    disk(wood,0,.48,0,.165,1.51)
    disk(brass,0,.79,0,.19,.18)
    ball(ink,0,1.26,0,.28)
  })
  build(mill,({box,ball})=>{
    for(let j=0;j<4;j++){
      const a=j*quarter
      box(j%2?brass:chalk,.61*Math.sin(a),.61*Math.cos(a),0,.279,.76,.108,0,0,-a+.17)
    }
    ball(pool,0,0,.17,.235,.235,.102)
  })
  const beam=footprint(build(root,({ring,disk})=>{
    disk(0xffc838,0,.033,0,.99,.012)
    disk(0xffe670,0,.043,0,.86,.005)
    ring(chalk,0,.052,0,1,.037)
  },glow),spool.radius)
  const tips=build(root,({add})=>{
    const leaf=new T.DodecahedronGeometry()
    for(const d of sides)for(let j=0;j<3;j++)
      add(leaf,ink,d*.119,.072,j*.23,.05,.016,.191,0,-d*.89)
  },glow)
  const bundles=list(2,()=>{
    const shadow=build(root,({ring,disk,box})=>{
      disk(0x272b53,0,.084,0,1,.026)
      ring(0x906abe,0,.099,0,.96,.055)
      for(const d of sides)box(0xb19ec8,0,.106,0,.12,.02,.99,0,d*.82)
    },glow)
    const cloth=build(root,({disk,ring,box})=>{
      disk(0x958ace,0,0,0,.99,.048)
      ring(chalk,0,.026,0,.96,.058)
      for(const d of sides)box(chalk,d*.345,.042,0,.08,.05,1.81)
    },glass(T,.29))
    const ray=build(root,({add})=>{
      // Parallel rays through opposite points on the perimeter.
      const cube=new T.BoxGeometry()
      for(let j=0;j<8;j++)add(cube,0xa592d1,spool.rayX*j/8,1-j/8,spool.rayZ*j/8,.044,.118,.044)
    },glow)
    return {shadow,project:footprint(shadow,spool.radius),cloth,ray}
  })
  const bobbins=list(seats,()=>{
    const spindle=group(root)
    build(spindle,({disk})=>{
      disk(ink,0,-.162,0,.078,.59)
      for(const d of sides)disk(copper,0,d*.128,0,.233,.059)
    })
    const silk=build(spindle,({disk,ball})=>{
      disk(chalk,0,0,0,.21,.194)
      ball(brass,.187,0,0,.034,.122,.055)
    })
    const star=build(spindle,({ring,ball})=>{
      ring(ink,0,.152,0,.204,.054)
      ring(chalk,0,.188,0,.21,.032)
      ball(sun,.132,.189,0,.084,.08,.089)
    },glow)
    return {spindle,silk,star}
  })
  return {
    bounds:(p,l)=>[10.9,Math.max(5.2*p+1.35*l,3.83*p+2.32*l)+.14,5.09*p+.72*l+.15],
    draw(s,seat,pilot,px,f){
      const e=s.event,{x,z,vx,vz,rx,rz}=e.sun
      beam(x,z,rx,rz)
      mill.rotation.z=e.mirror.phase+e.mirror.rate*e.tick
      const a=Math.atan2(vx,vz),reach=.92/Math.hypot(Math.sin(a)/rx,Math.cos(a)/rz)
      tips.position.set(x+Math.sin(a)*reach,0,z+Math.cos(a)*reach)
      tips.rotation.y=a
      bundles.forEach(({shadow,project,cloth,ray},j)=>{
        const b=e.bundles[j]
        shadow.visible=cloth.visible=ray.visible=!!b
        if(!b)return
        const q=bundleShadow(b)
        project(q.x,q.z,q.r,q.r)
        ray.visible=shadow.visible
        cloth.position.set(b.x,b.y,b.z)
        cloth.scale.set(b.r,1,b.r)
        ray.position.set(b.x-b.r,0,b.z)
        ray.scale.y=b.y
        ray.scale.x=ray.scale.z=b.y-spool.head
      })
      s.players.forEach((p,n)=>{
        const {spindle,silk,star}=bobbins[n]
        const depth=pilot(n,p.x,0,p.z,.48)
        spindle.position.set(p.x,spool.head+depth*f.pitch,p.z+depth*f.lift)
        silk.rotation.y=star.rotation.y=p.light*tau/18
        const width=.41+.59*unit(p.light/410)
        silk.scale.set(width,1,width)
        star.visible=p.lit
      })
      identify(s,seat,px,f)
    }
  }
}

// A feather-tailed glider with translucent leaf wings. Its snout follows
// the feeding center and the whole animal turns around that exact point.
function glider(root,k){
  const {T,group,build,glow}=k
  const animal=group(root),wing=new T.DodecahedronGeometry()
  build(animal,({ball,add})=>{
    ball(ink,0,.061,-.79,.439,.27,.62)
    ball(0x43c6cd,0,.146,-.79,.41,.25,.58)
    ball(0x187e9d,0,.12,-1.39,.167,.127,.47)
    for(const d of sides){
      add(wing,pool,d*.153,.194,-1.65,.162,.086,.337,0,-d*.51)
      ball(chalk,d*.237,.277,-.49,.148,.141,.14)
      ball(ink,d*.237,.366,-.408,.084,.081,.09)
      ball(chalk,d*.215,.407,-.358,.026)
      add(wing,brass,d*.32,.35,-.873,.1,.25,.11,-.38,0,-.44*d)
    }
  })
  const wings=sides.map(d=>{
    const w=group(animal,d*.25,.15,-.8)
    build(w,({add})=>{
      add(wing,0x8ffefc,d*.63,0,-.117,.903,.081,.414,0,d*.278)
      add(wing,pool,d*.38,0,-.432,.7,.083,.253,0,d*.63)
      add(wing,chalk,d*.696,.026,.096,.746,.076,.095,0,d*.21)
    },glass(T,.5))
    return w
  })
  const collar=build(root,({ring,disk})=>{
    disk(ink,0,0,0,.277,.124)
    ring(sun,0,.056,0,.29,.096)
    ring(chalk,0,.129,0,.291,.037)
    ring(ink,0,-nectar.height+.036,0,nectar.feed,.084)
    ring(mint,0,-nectar.height+.091,0,nectar.feed,.049)
  },glow)
  const flash=glint(root,k,mint)
  return ({glider:g,tick},players)=>{
    animal.position.set(g.x,nectar.height,g.z)
    animal.rotation.y=Math.atan2(g.vx,g.vz)
    wings.forEach((w,j)=>w.rotation.z=sides[j]*(.138+.253*Math.sin(tick*.239)))
    const fed=Math.max(...players.map(p=>pulse(tick,p.strike)))
    collar.position.copy(animal.position)
    flash(g.x,nectar.height,g.z,fed)
  }
}

function nursery(root,k,seats){
  const {T,group,build,glow}=k
  const identify=pilotLabels(root,k,seats)
  terrace(root,k,nectar.radius,0x347e81,0x205575)
  const fly=glider(root,k)
  const petal=new T.DodecahedronGeometry()
  const cups=[1,3].map(value=>{
    const rare=value===3
    const bloom=group(root)
    build(bloom,({add,ring,disk,ball})=>{
      disk(ink,0,.017,0,.543,.034)
      for(let j=0;j<6;j++){
        const a=j*tau/6,x=Math.sin(a),z=Math.cos(a)
        add(petal,j%2?0x73d074:jade,x*.39,.075,z*.39,.23,.098,.368,.145,a+.25)
        add(petal,rare?0xec4061:0xffeda4,x*.317,.202,z*.317,.218,rare?.236:.131,rare?.297:.365,-.21,a)
        if(rare)add(petal,sun,x*.402,.335,z*.402,.059,.077,.214,-.376,a)
      }
      disk(rare?0x97315b:wood,0,.222,0,.302,.23)
      ring(rare?brass:chalk,0,.342,0,.289,.052)
      for(let j=0;j<value;j++){
        const a=j*tau/value,r=rare?.151:0
        ball(rare?sun:brass,r*Math.sin(a),.366,r*Math.cos(a),rare?.093:.16)
      }
    })
    build(bloom,({add})=>add(new T.TorusGeometry(nectar.fill,.031,5,32),
      rare?rose:0xa5ded1,0,.032,0,1,1,1,quarter),glow)
    return repeat(rare?2:Math.max(6,seats-1),root,bloom)
  })
  const reach=repeat(2,root,build(root,({ring})=>ring(chalk,0,.09,0,nectar.fill,.075),glow))
  const bulbs=list(seats,()=>{
    const vial=group(root)
    const fills=[1,3].map(value=>build(vial,({ball,disk,ring})=>{
      ball(ink,0,-.048,0,.258,.266,.243)
      ball(value===1?brass:rose,0,0,0,.239,.269,.239)
      disk(copper,0,.272,0,.112,.132)
      ring(chalk,0,.278,0,.117,.042)
      for(let i=0;i<value;i++)ball(chalk,(i-(value-1)/2)*.11,.078,.212,.039,.088,.045)
    }))
    return {vial,fills,flash:glint(root,k)}
  })
  return {
    bounds:(p,l)=>[11.18,5.36*p+1.3*l+.19,5.32*p+.69*l+.16],
    draw(s,seat,pilot,px,f){
      const e=s.event,count=[0,0]
      fly(e,s.players)
      for(const f of e.flowers){
        const n=f.value===3?1:0
        const m=cups[n][count[n]++]
        m.position.set(f.x,0,f.z)
      }
      cups.forEach((set,n)=>set.forEach((c,j)=>c.visible=j<count[n]))
      reach.forEach((m,j)=>{
        const p=s.players[s.local?j:seat]
        const f=(s.local||!j)&&!p.bulb&&blossomAt(e,p)
        m.visible=!!f
        if(f)m.position.set(f.x,0,f.z)
      })
      s.players.forEach((p,n)=>{
        const yaw=.68*Math.sin(p.angle),{vial,fills,flash}=bulbs[n]
        const depth=pilot(n,p.x,0,p.z,.505,{yaw,stroke:p.bulb?.38:0})
        vial.visible=!!p.bulb
        fills.forEach((m,j)=>m.visible=p.bulb===(j?3:1))
        vial.position.set(p.x+.431*Math.sin(yaw),.37+depth*f.pitch,p.z+.431*Math.cos(yaw)+depth*f.lift)
        vial.rotation.y=yaw
        vial.scale.setScalar(1+.36*pulse(e.tick,p.filled))
        flash(p.x,.29,p.z,pulse(e.tick,p.filled))
      })
      identify(s,seat,px,f)
    }
  }
}

// A low rack of padded baskets catches swept-up gatherers. Their earned
// fins remain in the score tiles while the fan continues to collect.
function seedBed(root,k,seats){
  const {T,build,group}=k,{width:w,depth:d,strip}=draft
  const floor=group(root,0,draftHeight(0),0)
  const m=draftHeight(1)-draftHeight(0)
  floor.rotation.x=-Math.atan(m)
  floor.scale.z=Math.hypot(1,m)
  const rail=new T.BoxGeometry()
  build(floor,({add,box})=>{
    box(ink,0,-.39,0,2*w+.46,.65,2*d+.45)
    box(copper,0,-.21,0,2*w+.36,.34,2*d+.36)
    add(rail,0x33878a,0,-.073,0,2*w,.146,2*d)
    add(rail,0x284e66,0,.008,(strip+d)/2,2*w,.019,d-strip)
    for(let j=-8;j<=8;j++)for(const side of sides)
      add(rail,0xa3e0d3,j*.51+.08*side,.032,strip+.184,.063,.022,.24,0,.76*side)
    for(const side of sides){
      box(brass,side*(w+.068),-.033,0,.115,.167,2*d+.16)
      box(brass,0,-.033,side*(d+.068),2*w+.23,.167,.115)
    }
    for(let i=-4;i<=4;i++)add(rail,0x469598,i,.007,-.41,.027,.012,6)
  })
  const basketX=n=>(n-(seats-2)/2)*1.06
  build(root,({disk,ring,box,ball})=>{
    for(const {x,z,r} of ribs){
      const y=draftHeight(z)
      disk(ink,x,y+.273,z,r,.617)
      for(const h of [.08,.522])disk(brass,x,y+h,z,r+.006,.096)
      ball(0x88cee2,x,y+.587,z,r*.88,.14,r*.88)
    }
    box(wood,0,-.23,-4.62,9.2,.29,2.1)
    box(jade,0,.006,-4,9.09,.118,.85)
    for(let i=0;i<seats-1;i++){
      const x=basketX(i)
      disk(copper,x,.061,-5.09,.45,.28)
      ring(brass,x,.19,-5.09,.408,.09)
      disk(0x8d4d4b,x,.178,-5.09,.37,.086)
    }
  })
  return basketX
}

// Wind vanes sample the same pull as a passing seed. Short tails sit in
// the lee of the brass ribs, long tails turn and point into the intake.
function air(root,k){
  const {T,build,glow}=k,leaf=new T.DodecahedronGeometry()
  const vanes=repeat(35,root,build(root,({add})=>{
    add(leaf,0x90ded3,0,0,-.33,.035,.019,.44)
    for(const d of sides)add(leaf,chalk,d*.072,0,.04,.046,.026,.159,0,-d*.64)
  },glow))
  return e=>vanes.forEach((v,i)=>{
    const z=2.36-1.06*Math.floor(i/7)-1.06*((e.tick%39)/39)
    const x=e.mouth.x+((i%7)-3)*(.38+.074*(z-draft.lip))
    const wind=draftWind(e,{x,z}),strength=unit(Math.hypot(wind.x,wind.z)*16)
    v.visible=strength>.11&&Math.abs(x)<draft.width-.14&&z>draft.lip+.14&&
      ribs.every(r=>Math.hypot(x-r.x,z-r.z)>r.r)
    v.position.set(x,draftHeight(z)+.079,z)
    v.rotation.y=Math.atan2(wind.x,wind.z)
    v.scale.set(.7+.3*strength,1,.22+.76*strength)
  })
}

function intake(root,k){
  const {T,group,build,glow}=k
  const mouth=group(root),rotor=group(mouth,0,.076,-.224)
  build(mouth,({box,disk})=>{
    box(ink,0,.061,-.213,2,.097,.459)
    disk(0x29445d,0,.062,-.247,.397,.072)
    for(const d of sides)box(brass,d*1.037,.148,-.21,.11,.32,.56)
  })
  const lip=build(mouth,({box})=>box(rose,0,.139,0,2,.073,.094),glow)
  build(rotor,({add,ball})=>{
    const leaf=new T.DodecahedronGeometry()
    for(let j=0;j<6;j++){
      const a=j*tau/6
      add(leaf,j%2?rose:chalk,.193*Math.sin(a),.06,.193*Math.cos(a),.092,.039,.195,0,a+.48)
    }
    ball(brass,0,.091,0,.138,.077,.138)
  })
  return e=>{
    const {x,z,half}=e.mouth
    mouth.position.set(x,draftHeight(z),z)
    mouth.scale.x=half
    lip.visible=e.on
    rotor.rotation.y=e.on?e.tick*.36:0
    rotor.scale.x=1/half
  }
}

// Pack labels in the camera plane. The model and its shadow stay on the
// simulation contact, even when the nearest clear patch is beside a crowd.
function pilotLabels(root,k,seats,numbers=[]){
  const {T,build,marker,glow}=k
  const names=['YOU','P1','P2'].map((name,i)=>marker(root,name,['#142043','#125774','#ad361f'][i]))
  const lines=list(seats,n=>build(root,({add})=>{
    const bar=new T.BoxGeometry()
    add(bar,ink,0,0,0,1,.1,.04)
    add(bar,[pool,rose,brass,0xb78aff,0x65e058,0xff83bf,0x6186ff,0xff9944][n],0,0,.03,1,.055,.03)
  },glow))
  return (s,seat,px,f)=>{
    const {pitch,lift}=f
    const scale=px/f.unit
    const offset=root.position.y*lift-root.position.z*pitch
    const top=(f.ceiling-offset)/scale
    const bottom=(f.floor-offset)/scale
    const right=f.width/scale/2
    const pilots=s.players.map((p,n)=>{
      const pose=f.pilots[n]
      const x=pose.x/scale
      const y=(pose.y*lift-pose.z*pitch-offset)/scale
      const local=s.local?n<2:n===seat
      return {x,y,n,local,rank:numbers.length&&!p.captured?numbers[p.priority-1]:null}
    })
    const occupied=pilots.map(({x,y})=>({x,y:y+.48*lift,w:.88,h:.85}))
    for(const m of [...names,...lines,...numbers])m.visible=false
    // Keep the local identity and its tie-break number together.
    for(const {x,y,n,local,rank} of pilots.sort((a,b)=>b.local-a.local)){
      const name=local?names[s.local?n+1:0]:null
      if(!name&&!rank)continue
      const h=Math.max(.54,22/px)
      const text=name?h*(s.local?1.55:1.85):0
      const digit=rank?h:0
      const w=text+digit
      const anchor=y+.48*lift
      const clear=(a,b)=>Math.abs(a)+w/2<=right && b+h/2<=top && b-h/2>=bottom &&
        occupied.every(o=>Math.abs(a-o.x)>=(w+o.w)/2+.055 || Math.abs(b-o.y)>=(h+o.h)/2+.055)
      let best=Infinity,cx=x,cy=anchor
      const gap=(h+.85)/2+.06
      // Search outward from the helmet, preferring a short vertical stem.
      for(let j=0;j<=10;j++)for(const side of sides){
        const a=Math.max(-right+w/2,Math.min(right-w/2,x+side*j*h*.54))
        for(let i=0;i<=8;i++)for(const dir of sides){
          const b=anchor+dir*(gap+i*h*.55)
          const cost=Math.hypot(a-x,b-anchor)+(dir<0?.21:0)
          if(cost<best&&clear(a,b)){
            best=cost
            cx=a
            cy=b
          }
        }
        if(clear(a,anchor)&&Math.abs(a-x)+.32<best){
          best=Math.abs(a-x)+.32
          cx=a
          cy=anchor
        }
      }
      occupied.push({x:cx,y:cy,w,h})
      const place=(m,a,b,depth)=>{
        m.visible=true
        m.position.set(a,b*lift+depth*pitch,-b*pitch+depth*lift)
        m.rotation.x=-Math.asin(pitch)
      }
      if(name){
        place(name,cx-digit/2,cy,7)
        name.scale.set(text,h,1)
      }
      if(rank){
        place(rank,cx+text/2,cy,7)
        rank.scale.setScalar(h/.516)
      }
      const line=lines[n]
      const length=Math.hypot(cx-x,cy-anchor)
      if(length<=.36)continue
      const start=.36/length
      place(line,(cx+x+start*(cx-x))/2,(cy+anchor+start*(cy-anchor))/2,local?6:1)
      line.rotation.z=Math.atan2(cy-anchor,cx-x)
      line.scale.set(length-.36,Math.max(1,1.8/px/.055),1)
    }
  }
}

// Small enamel number plates turn with the priority order, independent
// of portrait, camera or touch layout. One shared mesh per possible rank.
function badges(root,k,seats){
  const {T,build,glow}=k
  const bar=new T.BoxGeometry()
  const segments=['bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc']
  return list(seats-1,i=>build(root,({add,ball})=>{
    ball(i===0?sun:chalk,0,0,-.024,.258,.258,.037)
    ball(ink,0,0,0,.216,.216,.032)
    for(const key of segments[i]){
      const horiz='adg'.includes(key)
      const x=horiz?0:'bc'.includes(key)?.081:-.081
      const y=horiz?(key==='a'?.13:key==='d'?-.13:0):'bf'.includes(key)?.065:-.065
      add(bar,i===0?sun:chalk,i?x:0,y,.039,horiz?.206:.057,horiz?.05:.154,.017)
    }
  },glow))
}

function harvest(root,k,seats){
  const {T,group,build,glow}=k
  const basketX=seedBed(root,k,seats),wind=air(root,k),fan=intake(root,k)
  const numbers=badges(root,k,seats),events=list(seats,()=>glint(root,k))
  const identify=pilotLabels(root,k,seats,numbers)
  const pit=new T.DodecahedronGeometry()
  const grains=[1,2].map(n=>{
    const grain=group(root)
    build(grain,({add})=>{
      add(pit,ink,0,.032,0,.224,.045,.204)
      add(pit,copper,0,.151,0,.174,.166,.169)
      for(let j=0;j<n;j++){
        const d=n===1?0:sides[j]
        add(pit,wood,d*.125,.299,0,.126,.229,.14,.48,0,-d*.72)
        add(pit,n===1?sun:0xff8fa2,d*.147,.325,0,.102,.221,.133,.48,0,-d*.72)
      }
      add(pit,chalk,0,.185,.116,.068,.099,.079)
    },glow)
    return {model:grain,free:[grain]}
  })
  return {
    bounds:(p,l)=>[10.54,5.62*p+1.15*l+.22,3.96*p+.55],
    draw(s,seat,pilot,px,f){
      const e=s.event,tick=e.tick
      fan(e)
      wind(e)
      const counts=[0,0]
      for(const seed of e.seeds){
        if(seed.owner>=0)continue
        const j=seed.value-1,{model,free}=grains[j],slot=counts[j]++
        if(!free[slot]){
          free[slot]=model.clone()
          root.add(free[slot])
        }
        const g=free[slot]
        g.position.set(seed.x,draftHeight(seed.z),seed.z)
        const w=draftWind(e,seed)
        g.rotation.z=2.52*w.x
        g.rotation.x=-2.52*w.z
      }
      grains.forEach(({free},j)=>free.forEach((g,n)=>g.visible=n<counts[j]))
      s.players.forEach((p,n)=>{
        const operator=n===e.solo
        const {x,z}=p
        const y=operator?.065:draftHeight(z)
        events[n](x,y+.17,z,pulse(tick,p.strike,10))
        if(p.captured){
          const slide=1-pulse(tick,p.captured,19),lift=.9*Math.sin(Math.PI*slide)
          const bx=basketX(n-(n>e.solo?1:0))
          pilot(n,x+(bx-x)*slide,y+(.221-y)*slide+lift,z+(-5.09-z)*slide,.45-.07*slide,
            {yaw:0,noMarker:true,stroke:1-slide,run:0})
          return
        }
        pilot(n,x,y,z,operator?.509:.451,{
          run:operator?0:unit(Math.hypot(p.vx,p.vz)/.079)})
      })
      identify(s,seat,px,f)
    }
  }
}
