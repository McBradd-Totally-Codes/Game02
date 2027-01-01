// Each machine is viewed square-on so a quarter turn or a reflected star
// means the same thing at any aspect ratio. Only the maze sits on the floor.
const mint=0x61ffb3, rose=0xff597c, gold=0xffd02d, ice=0x56eaff
const navy=0x0e1b40, quarter=Math.PI/2

export function props(root,id,seats,kit){
  if(id==='maze')return maze(root,kit)
  const panel=kit.group(root,0,2.34,-1.31)
  const animate={conduit,orbitals,mirror}[id](panel,kit)
  const clock=deadline(panel,kit)
  const vote=ballots(root,seats,id,kit)
  return (s,t,seat,frame)=>{
    panel.rotation.x=-Math.asin(frame.pitch)
    animate(s.event,t)
    clock(s.event)
    vote(s,seat,panel.rotation.x)
  }
}

function shape(T,points){
  const path=new T.Shape()
  points.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x,y))
  path.closePath()
  return new T.ExtrudeGeometry(path,{depth:.11,bevelThickness:.025,bevelSize:.024,bevelSegments:2})
}

function star(T){
  return shape(T,Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5,r=i%2?.23:.46
    return [Math.sin(a)*r,Math.cos(a)*r]
  }))
}

function copies(parent,n,first){
  return Array.from({length:n},(_,i)=>{
    if(!i)return first
    const m=first.clone()
    parent.add(m)
    return m
  })
}

function deadline(panel,{T,build,glow,white}){
  const track=new T.RoundedBoxGeometry(7.48,.261,.12,2,.055)
  build(panel,({add})=>add(track,navy,0,-2.09,.44,1,1,1),glow)
  const bar=build(panel,({add})=>add(track,white,.5,0,0,1/7.48,.55,.6),glow.clone())
  bar.position.set(-3.61,-2.09,.54)
  return e=>{
    bar.visible=e.timeLeft>0
    bar.scale.x=e.timeLeft*7.22
    bar.material.color.setHex(e.timeLeft<.22?rose:gold)
  }
}

// Keep opponents' locks private until scoring. The marks below both pilots
// on a shared keyboard remain independent, even if they vote differently.
function ballots(root,seats,id,{group,build,glow,hue,white}){
  const cards=hue.slice(0,seats).map(color=>build(root,({box})=>{
    box(navy,0,0,0,1.049,.838,.122)
    box(color,0,0,.067,.973,.769,.103)
    box(navy,0,0,.125,.806,.614,.078)
  },glow))
  const locks=copies(root,seats,build(root,({box,ball})=>{
    ball(white,0,.06,.204,.148,.173,.05)
    ball(navy,0,.06,.231,.077,.104,.037)
    box(white,0,-.075,.254,.403,.26,.073)
    ball(navy,0,-.077,.293,.036,.062,.026)
  },glow))
  const fusion=id==='orbitals'
  const points=group(root)
  if(fusion){
    copies(points,3,build(points,({ball})=>ball(mint,0,0,.222,.094),glow))
  }else build(points,({box})=>{
    box(mint,-.129,-.058,.22,.144,.31,.089,0,0,.79)
    box(mint,.078,.014,.22,.144,.508,.089,0,0,-.71)
  },glow)
  const yes=copies(root,seats,points)
  const no=copies(root,seats,build(root,({box})=>{
    for(const a of [-.79,.79])box(rose,0,0,.22,.146,.548,.089,0,0,a)
  },glow))
  return ({event:e,players,local},seat,tilt)=>{
    const reveal=e.phase==='reveal'
    players.forEach(({x,choice,value},i)=>{
      cards[i].visible=reveal||(local?i<2:i===seat)
      locks[i].visible=cards[i].visible&&!reveal&&choice!==-1
      // Either stack can earn points. Show every merge, even on the shorter side.
      yes[i].visible=reveal&&value>0
      no[i].visible=reveal&&!value
      if(fusion&&yes[i].visible)yes[i].children.forEach((pip,j)=>{
        pip.visible=j<value
        pip.position.x=(j-(value-1)/2)*.245
      })
      for(const m of [cards[i],locks[i],yes[i],no[i]]){
        m.position.set(x,.31,4.59)
        m.rotation.x=tilt
      }
    })
  }
}

function conduit(panel,{T,build,glow,white}){
  const plate=new T.CylinderGeometry(1,1,1,60)
  const arc=new T.TorusGeometry(.926,.272,14,28,quarter)
  build(panel,({box,add,ball})=>{
    box(0x215774,0,0,-.31,8.51,2.69,.48)
    box(0x48c6d6,0,0,-.2,8.36,2.53,.399)
    box(navy,0,0,-.106,8.13,2.32,.33)
    add(plate,0x276990,0,0,-.118,2.1,.422,2.1,quarter)
    add(plate,ice,0,0,.024,2.02,.246,2.02,quarter)
    add(plate,navy,0,0,.117,1.933,.14,1.933,quarter)
    for(let j=0;j<8;j++){
      const a=(j+.5)*quarter/2
      ball(0x53879f,1.72*Math.sin(a),1.72*Math.cos(a),.19,.082)
    }
    for(const sign of [-1,1]){
      for(const y of [-.87,.87])ball(white,sign*3.76,y,.061,.081)
      box(0xff9228,sign*4.21,0,-.123,.35,1.561,.46)
      for(let j=-1;j<2;j++)box(navy,sign*4.21,j*.318,.114,.211,.131,.078)
    }
  })
  const elbow=build(panel,({add})=>{
    add(arc,0xff9821,.926,.926,.497,1,1,1,0,0,Math.PI)
    for(const j of [0,1]){
      add(plate,gold,j*.919,(1-j)*.919,.497,.331,.181,.331,0,0,-j*quarter)
      add(plate,navy,j*1.015,(1-j)*1.015,.497,.232,.035,.232,0,0,-j*quarter)
    }
  })
  const ports=build(panel,({add})=>{
    for(const j of [0,1]){
      for(const [d,r,h,color] of [[1.47,.279,.742,ice],[1.191,.36,.167,white],[1.717,.34,.136,0x29a5bc]]){
        add(plate,color,j*d,(1-j)*d,.497,r,h,r,0,0,-j*quarter)
      }
    }
  })
  // The arrowheads face left and right at the top of their respective arcs.
  const arrow=shape(T,[[-.27,.595],[.24,.99],[.24,.201]])
  const turns=[-1,1].map(sign=>{
    const icon=build(panel,({add})=>{
      add(new T.TorusGeometry(.596,.133,9,38,Math.PI*1.45),white,0,0,0,1,1,1,0,0,quarter+1.19)
      add(arrow,white,0,0,0,1,1,1)
    },glow.clone())
    icon.scale.x=-sign
    icon.position.set(sign*3.079,-.096,.269)
    return icon
  })
  const light=build(elbow,({add})=>{
    add(new T.TorusGeometry(.926,.285,14,28,quarter),mint,.926,.926,.497,1,1,1,0,0,Math.PI)
  },glow)
  return e=>{
    const reveal=e.phase==='reveal'
    const turn=reveal?Math.min(1,2.16*e.reveal):0
    const dir=reveal&&e.answer?1:-1
    ports.rotation.z=-quarter*e.goal
    elbow.rotation.z=-quarter*(e.elbow+dir*turn*turn*(3-2*turn))
    light.visible=turn===1
    turns.forEach((m,i)=>{
      const correct=reveal&&i===e.answer
      m.material.color.setHex(correct?mint:reveal?0x43678d:i?ice:gold)
      m.rotation.z=correct?-dir*.22*Math.sin(Math.PI*turn):0
    })
  }
}

// Reuse the same silhouette in the stack, the dropper and the recipe strip.
function orbitals(panel,{T,build,glow,white}){
  const diamond=shape(T,[[0,.479],[.397,0],[0,-.479],[-.397,0]])
  const stars=star(T)
  const gems=[ice,rose,gold].map((color,i)=>build(panel,({add,ball})=>{
    if(!i){
      ball(0x1670ce,0,-.038,0,.449,.439,.176)
      ball(color,0,.036,.086,.417,.397,.162)
      ball(white,-.146,.206,.211,.103,.047,.028,.47)
    }else{
      const cut=i===1?diamond:stars
      add(cut,i===1?0xbe2670:0xf0780a,0,-.031,0,1,1,1)
      add(cut,color,0,.032,.102,.93,.93,1)
      ball(white,-.078,.169,.248,.089,.037,.022,.67)
    }
  }))
  gems.forEach((m,i)=>{
    m.position.set((i-1)*1.35,-1.103,.214)
    m.scale.setScalar(.748)
  })
  build(panel,({box,ball})=>{
    box(0x87379f,0,0,-.299,7.451,3.941,.47)
    box(0xf78bfc,0,0,-.201,7.316,3.792,.378)
    box(0x301a58,0,0,-.14,7.111,3.61,.346)
    box(navy,0,-1.069,.045,3.93,1.003,.19)
    ball(0xbd8eff,0,.68,.132,.991,.992,.131)
    ball(navy,0,.68,.145,.9,.901,.159)
    for(const side of [-1,1]){
      box(0x8059b6,side*2.756,.021,.011,1.428,3.402,.206)
      box(navy,side*2.756,.045,.067,1.209,3.134,.195)
      box(0xff9bab,side*2.756,-1.569,.169,1.41,.17,.164)
      for(const a of [-1,1]){
        box(white,side*.685,-1.091+.098*a,.219,.126,.364,.097,0,0,a*.781)
        box(side<0?gold:ice,side*1.658,.747+.19*a,.122,.212,.599,.149,0,0,a*side*.82)
        ball(white,side*3.739,a*.583,.032,.088)
      }
      box(0xaf60cf,side*3.744,0,-.125,.522,1.526,.371)
      for(let j=-1;j<2;j++)box(white,side*3.755,j*.292,.081,.236,.116,.084)
    }
  })
  const chips=copies(panel,8,gems[0]).slice(1)
  const chip=chips.pop()
  const pulse=build(panel,({add})=>add(new T.TorusGeometry(.535,.063,8,36),mint,0,0,0,1,1,1),glow)
  return (e,t)=>{
    const reveal=e.phase==='reveal'
    const drop=reveal?Math.min(e.reveal/.35,1):0
    const count=reveal?e.points[e.answer]:0
    // The moving piece absorbs one matching neighbour per beat, then
    // becomes the next shape. A pair of stars clears the last piece.
    const beat=reveal?Math.max(0,(e.reveal-.35)*count/.65):0
    const eaten=drop===1?Math.min(count,1+Math.floor(beat)):0
    const target=reveal?e.stacks[e.answer].length-1:0
    const merged=Math.min(2,e.piece+eaten)
    chip.visible=e.piece+eaten<3
    chip.geometry=gems[merged].geometry
    chip.scale.setScalar(1+.59*(1-drop)+.11*Math.sin(Math.PI*beat))
    const bob=(1-drop)*.058*Math.sin(6*t)
    const sink=Math.min(beat,Math.max(count-1,0))*1.01
    const x=(e.answer?1:-1)*2.756*(1-(1-drop)**3)
    const y=.68+((target-1)*1.01-.68)*drop**2-sink+bob
    chip.position.set(x,y,.811)
    pulse.visible=drop===1
    pulse.scale.setScalar(1+.335*(beat%1))
    pulse.position.copy(chip.position)
    e.stacks.forEach((stack,i)=>{
      for(let j=0;j<3;j++){
        const m=chips[i*3+j]
        m.visible=j<stack.length-(i===e.answer?eaten:0)
        if(!m.visible)continue
        m.geometry=gems[stack[j]].geometry
        m.scale.setScalar(1)
        m.position.set((i?1:-1)*2.756,(j-1)*1.01,.27)
      }
    })
  }
}

function mirror(panel,{T,build,glow,white}){
  const stars=star(T)
  const x=i=>(i%3-1)*1.19+(i<9?-2.183:2.183)
  const y=i=>(1-Math.floor(i%9/3))*1.143
  build(panel,({box,ball})=>{
    box(0x4353ad,0,.014,-.274,8.47,4.045,.494)
    box(0x92a6ff,0,.014,-.172,8.283,3.895,.409)
    box(navy,0,.014,-.072,8.072,3.72,.312)
    for(let i=0;i<18;i++){
      box(0x283a76,x(i),y(i),.071,1.108,1.069,.164)
      ball(0x697bd3,x(i),y(i),.166,.122,.122,.058)
    }
    box(ice,0,0,.14,.106,3.545,.114)
    for(const side of [-1,1]){
      box(white,0,side*1.652,.162,.308,.308,.116,0,0,quarter/2)
      box(0x7953c7,4.21*side,0,-.071,.356,1.785,.267)
      for(const j of [-1,0,1])ball(ice,4.219*side,.42*j,.077,.082)
    }
  })
  const lights=copies(panel,18,build(panel,({add,ball})=>{
    add(stars,0xff8c17,0,-.034,0,1.014,1.014,1)
    add(stars,gold,0,.054,.069,.978,.978,1)
    ball(white,-.18,.139,.213,.092,.038,.027)
  },glow))
  const rings=copies(panel,18,build(panel,({add})=>{
    add(new T.TorusGeometry(.489,.057,8,32),white,0,0,0,1,1,1)
  },glow.clone()))
  return (e,t)=>{
    const reveal=e.phase==='reveal'
    rings[0].material.color.setHex(e.answer?rose:mint)
    lights.forEach((m,i)=>{
      m.visible=(i<9?e.left:e.right).includes(i%9)
      m.position.set(x(i),y(i),.262)
      m.rotation.z=.094*Math.sin(4*t)
      // The reflected partner is the same distance from the centre line.
      const other=2-2*(i%3)+i%9
      const different=m.visible!==(i<9?e.right:e.left).includes(other)
      const ring=rings[i]
      ring.visible=reveal&&(e.answer?different:m.visible)
      ring.position.set(x(i),y(i),.28)
      m.scale.setScalar(ring.visible?.833:1)
    })
  }
}

function maze(root,{T,build,glow,white,hue}){
  build(root,({box,add})=>{
    add(new T.BoxGeometry(1,1,1),0x141949,0,-.107,0,9.111,.273,9.111)
    for(let j=-4;j<=4;j++){
      for(let k=-4;k<=4;k++)box(0x28365c,j,.018,k,.951,.029,.951)
    }
  })
  const walls=copies(root,81,build(root,({box})=>{
    box(0x194389,0,.178,0,.991,.354,.991)
    box(0x2c9dd3,0,.341,0,.968,.136,.968)
    box(0x61dcf5,0,.416,0,.738,.037,.738)
  }))
  walls.forEach((m,i)=>m.position.set(i%9-4,0,Math.floor(i/9)-4))
  const portal=build(root,({add,disk,ring})=>{
    disk(0x147148,0,.047,0,.485,.05)
    ring(mint,0,.097,0,.43,.063)
    add(star(T),gold,0,.118,.061,.848,.848,.6,-quarter)
  },glow)
  const rays=build(root,({box})=>{
    for(let i=0;i<8;i++){
      const a=i*quarter/2
      box(gold,.669*Math.sin(a),.553,.669*Math.cos(a),.115,.059,.276,0,a)
    }
  },glow)
  // A normal nameplate could obscure two corridors in landscape. After
  // countdown use a pilot pointer just above the helmet in screen space.
  const tip=shape(T,[[-.236,.113],[0,-.15],[.236,.113]])
  const pointers=[white,hue[0],hue[1]].map(color=>build(root,({add})=>{
    add(tip,navy,0,0,0,1.38,1.51,1)
    add(tip,color,0,0,.145,1,1,1)
  },glow))
  return ({event:e,phase,players,local},t,seat,frame)=>{
    const {x,z}=e.exit
    walls.forEach((m,i)=>m.visible=e.grid[Math.floor(i/9)][i%9]==='#')
    portal.position.set(x,0,z)
    rays.position.set(x,-.065,z+.129)
    const arrival=players.reduce((high,p,i)=>p.found&&(local?i<2:i===seat)?Math.max(high,p.shield):high,0)
    rays.scale.setScalar(1+.105*Math.sin(t*9)+.63*arrival)
    portal.scale.setScalar(1+.37*arrival)
    frame.labels.push({center:x,level:-z*frame.pitch,w:1.075,h:1.075})
    const close=local&&Math.hypot(players[0].x-players[1].x,players[0].z-players[1].z)<.65
    pointers.forEach((m,i)=>{
      const p=players[i?i-1:seat]
      m.visible=phase==='play'&&!p.found&&(local?i>0:i===0)
      if(!m.visible)return
      const side=close?(i===1?-.35:.35):0
      const level=.764+.034*Math.cos(8*t)
      m.position.set(p.x+side,3.5*frame.pitch+level*frame.lift,p.z+3.5*frame.lift-level*frame.pitch)
      m.rotation.x=-Math.asin(frame.pitch)
    })
  }
}
