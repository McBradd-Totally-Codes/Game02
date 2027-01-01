const gold=0xffd338, mint=0x5cffa6, coral=0xff4962
const local=(s,i,seat)=>s.local?i<2:i===seat
const sides=[-1,1]

export function props(root,id,seats,kit){
  if(id==='putt')return green(root,seats,kit)
  if(id==='discus')return range(root,seats,kit)
  return court(root,id==='keeper',kit)
}

// A striped football pitch with a low net behind the pilots. Only the
// goalposts stand above the players' hands, keeping the save line in view.
function goal(root,{T,build,white,dark,glow}){
  build(root,({add,ring,box})=>{
    const strip=new T.BoxGeometry(1,1,1)
    for(let i=-4;i<=4;i++)add(strip,i%2?0x107864:0x148d71,i*1.04,.018,0,1.04,.022,6.48)
    for(const sign of sides){
      box(white,sign*4.64,.045,0,.064,.025,6.48)
      box(white,0,.045,sign*3.2,9.32,.025,.083)
      box(white,sign*2.76,.045,2.38,.057,.024,1.69)
    }
    box(white,0,.045,1.57,5.52,.024,.055)
    box(white,0,.043,0,9.32,.024,.054)
    ring(white,0,.048,0,1.06,.033)
    for(let j=-11;j<=11;j++)box(0x92d5e3,.4*j,.24,3.79,.026,.48,.032)
    for(let j=0;j<=2;j++)box(0x92d5e3,0,.21*j,3.79,9.4,.022,.035)
  },glow)
  build(root,({disk,ball})=>{
    for(const sign of sides){
      const x=4.74*sign
      disk(dark,x,.13,3.52,.31,.26)
      disk(white,x,.93,3.52,.125,1.65)
      for(let j=0;j<3;j++)disk(coral,x,.41+.5*j,3.52,.134,.23)
      ball(gold,x,1.79,3.52,.19)
    }
  })
  const launcher=build(root,({disk,box})=>{
    disk(dark,0,-.61,0,.77,.32)
    disk(gold,0,-.41,0,.59,.114)
    for(const sign of sides)box(dark,.53*sign,-.18,0,.27,.41,.67)
  })
  build(launcher,({add,ball})=>{
    const barrel=new T.CylinderGeometry(1,1,1,10)
    ball(coral,0,0,-.33,.54)
    add(barrel,coral,0,0,0,.45,.79,.45,Math.PI/2)
    add(barrel,white,0,0,.32,.52,.26,.52,Math.PI/2)
    add(barrel,dark,0,0,.458,.414,.037,.414,Math.PI/2)
  })
  return launcher
}

function skyCourt(root,{build,dark,white,glow,tau}){
  build(root,({disk,ring,box})=>{
    disk(0x354988,0,.015,0,5.75,.022)
    disk(0x4d65bb,0,.029,0,4.47,.017)
    ring(0x94b5ff,0,.04,0,4.48,.033)
    ring(0x728ae5,0,.046,0,2.4,.043)
    ring(white,0,.039,0,5.55,.053)
    for(let i=0;i<32;i++){
      const a=tau*i/32
      box(i%2?0x859eff:0xc39afa,5.14*Math.sin(a),.044,5.14*Math.cos(a),.29,.033,.55,0,a-.45)
    }
  },glow)
  build(root,({ball,box})=>{
    for(const sign of sides)for(const side of sides){
      const x=sign*5.46,z=side*3.1
      for(let i=-1;i<=1;i++)ball(white,x+i*.38,.07,z,.46,i?.33:.59,.41)
      for(const i of sides)box(dark,x+i*.16,.257,z+.396,.063,.164,.045,-.43)
    }
  })
}

// Keep the ball spin separate from its world-space center and footprint.
// For the beach ball, colored spherical panels meet at the two poles.
function matchBall(root,keeper,{T,build,dark,white,tau}){
  return build(root,({add,ball})=>{
    if(keeper){
      ball(white,0,0,0,.39)
      const patch=new T.CylinderGeometry(.142,.142,.071,5)
      for(const sign of sides){
        add(patch,dark,0,.372*sign,0,1,1,1)
        for(let j=0;j<5;j++){
          const a=j*tau/5+sign*tau/20,b=Math.acos(.447*sign)
          add(patch,dark,.335*Math.sin(a),.167*sign,.335*Math.cos(a),1,1,1,b,a)
        }
      }
    }else{
      const panel=new T.SphereGeometry(.451,6,14,0,tau/6)
      const colors=[coral,white,gold,white,0x17dcea,white]
      colors.forEach((c,i)=>add(panel,c,0,0,0,1,1,1,0,i*tau/6))
      for(const sign of sides)ball(white,0,.426*sign,0,.146,.054,.146)
    }
  })
}

function court(root,keeper,kit){
  const {build,group,glow,dark,hue,white,tau}=kit
  const cannon=keeper?goal(root,kit):skyCourt(root,kit)
  const ball=matchBall(root,keeper,kit)
  const shadow=build(root,({disk})=>disk(dark,0,.089,0,.34,.027),glow)
  const target=group(root)
  build(target,({ring,disk})=>{
    disk(dark,0,.069,0,1.06,.022)
    disk(keeper?0x16516a:0x983e78,0,.083,0,.906,.018)
    ring(dark,0,.097,0,1,.13)
  },glow)
  const edge=build(target,({ring})=>ring(white,0,.159,0,1,.077),glow.clone())
  const pointers=build(target,({box})=>{
    for(let i=0;i<4;i++){
      const a=tau*i/4
      for(const side of sides){
        const b=a+side*.096
        box(white,1.28*Math.sin(b),.168,1.28*Math.cos(b),.117,.094,.359,0,a+side*.87)
      }
    }
  },edge.material)
  const timer=build(target,({ring})=>ring(white,0,.117,0,1,.048),glow)
  const feedback=[0,1].map(()=>{
    const bounce=keeper&&ball.clone()
    if(bounce)root.add(bounce)
    const shock=build(root,({ring})=>ring(white,0,.197,0,1,.086),glow.clone())
    const guard=keeper&&build(root,({box,ball})=>{
      for(const sign of sides){
        ball(white,.61*sign,.69,0,.21,.26,.17)
        box(white,.49*sign,.59,.068,.193,.245,.165,0,0,.65*sign)
      }
    },glow.clone())
    return {bounce,shock,guard}
  })
  return (s,t,seat)=>{
    const e=s.event,b=e.ball,{x,z}=e.target
    if(cannon){
      cannon.position.set(e.previous.x,.77,-3.83)
      cannon.rotation.y=Math.atan2(x-e.previous.x,z+3.83)
    }
    ball.visible=shadow.visible=target.visible=!e.done
    ball.position.set(b.x,b.y,b.z)
    ball.rotation.set(keeper?b.z*2.4:e.age*6,1.7*e.age,.57)
    shadow.position.set(b.x,0,b.z)
    shadow.scale.setScalar(1.11-.17*b.y)
    target.position.set(x,0,z)
    target.scale.set(e.radius,1,e.radius)
    edge.material.color.setHex(e.eta<=(keeper?e.window:.4)?mint:gold)
    pointers.scale.setScalar(1+.053*Math.sin(t*10))
    timer.scale.setScalar(Math.max(.024,1-.62*e.eta))
    feedback.forEach(({bounce,shock,guard},i)=>{
      const p=s.players[i||seat],mine=!i||s.local
      if(guard){
        guard.visible=mine&&p.deflectTime>0
        guard.position.set(p.x+kit.courtOffset(s,i||seat),p.y,3.64)
        guard.material.color.setHex(s.local?hue[i]:mint)
      }
      const f=e.age/.39,side=s.local?(i?1:-1):0
      shock.visible=mine&&e.shot>0&&f<1
      if(bounce)bounce.visible=shock.visible&&p.last
      if(!shock.visible)return
      const hit=e.previous
      shock.material.color.setHex(p.last?mint:coral)
      shock.position.set(hit.x+side*.4,0,hit.z)
      shock.scale.setScalar(.29+f)
      if(!bounce||!p.last)return
      bounce.position.set(hit.x+side*f,.68+3*f,hit.z-2.8*f)
      bounce.rotation.set(12*f,1,side*f)
      bounce.scale.setScalar(1-f)
    })
  }
}

// The dial sits on the throwing field so its heading stays aligned with
// straight up the range. The arrows on either side follow the wind.
function range(root,seats,{T,build,glow,white,dark,hue,tau}){
  build(root,({add,box,disk,ring})=>{
    const strip=new T.BoxGeometry(1,1,1)
    for(let i=0;i<10;i++){
      const z=3.8-.76*i
      add(strip,i%2?0x713e78:0x643568,0,.02,z-.38,8.73,.023,.76)
      for(const sign of sides)box(white,sign*4.15,.046,z,i%5?.35:.72,.022,.043)
    }
    for(const sign of sides){
      box(white,0,.042,sign*3.8,8.76,.025,.097)
      box(gold,sign*4.36,.042,0,.076,.028,7.66)
    }
    disk(dark,0,.051,0,2.29,.029)
    ring(0xf6a574,0,.097,0,2.15,.076)
    disk(0x293765,0,.079,0,1.79,.023)
    for(let i=0;i<24;i++){
      const a=tau*i/24
      box(i%3?0x8597d5:white,1.921*Math.sin(a),.105,1.921*Math.cos(a),.072,.023,i%3?.163:.31,0,a)
    }
  },glow)
  const needle=build(root,({box,disk})=>{
    box(white,0,.335,-.874,.128,.073,2.14)
    for(const sign of sides)box(white,.211*sign,.335,-1.825,.206,.092,.821,0,sign*.622)
    disk(white,0,.335,0,.262,.125)
  },glow.clone())
  const vanes=sides.map(sign=>{
    const arrows=build(root,({box})=>{
      for(const side of sides)for(let j=-1;j<=1;j++){
        box(white,side*.238,.123,j*.69,.621,.064,.207,0,-side*.543)
      }
    },glow.clone())
    arrows.position.x=sign*3.29
    return arrows
  })
  const throws=hue.slice(0,seats).map(c=>{
    const disc=build(root,({disk,box})=>{
      disk(dark,0,-.061,0,.456,.13)
      disk(white,0,.011,0,.468,.057)
      disk(c,0,.062,0,.401,.071)
      box(white,0,.111,0,.492,.042,.103)
    })
    const shadow=build(root,({disk})=>disk(dark,0,.17,0,.353,.019),glow)
    const trail=build(root,({box})=>{
      box(c,0,.164,.5,.15,.031,1)
      box(white,0,.187,.5,.042,.02,1)
    },glow)
    const best=build(root,({box})=>{
      box(dark,0,.155,0,.987,.053,.267)
      box(c,0,.216,0,.851,.079,.149)
    },glow)
    return {disc,shadow,trail,best}
  })
  let arc
  return (s,t,seat)=>{
    const e=s.event
    if(!arc){
      const limit=Math.acos(2*e.goodAim-1)
      const segment=new T.TorusGeometry(2.15,.169,7,32,2*limit)
      arc=build(root,({add})=>add(segment,mint,0,.128,0,1,1,1,Math.PI/2,Math.PI/2+limit),glow)
    }
    needle.rotation.y=-e.spin
    needle.material.color.setHex(e.alignment>=e.goodAim?gold:white)
    for(const vane of vanes){
      vane.material.color.setHex(e.wind>e.tailwind?mint:e.wind < -e.tailwind?coral:gold)
      vane.rotation.y=e.wind<0?Math.PI:0
      vane.scale.z=.29+.71*Math.abs(e.wind)
      vane.position.z=-.21*Math.sin(6*t)*e.wind
    }
    throws.forEach(({disc,shadow,best,trail},i)=>{
      const p=s.players[i],shot=p.shot,mine=local(s,i,seat)
      best.visible=p.score>0
      best.position.set(p.x,0,3.8-.076*p.score)
      const landed=mine&&!shot&&p.cooldown>0&&p.meters>0
      disc.visible=landed||!!shot
      shadow.visible=!!shot
      trail.visible=mine&&!!shot
      if(landed){
        disc.position.set(p.x,.395,p.z-.076*p.meters)
        disc.rotation.set(0,p.cooldown*3,0)
        disc.scale.setScalar(Math.min(.89,p.cooldown*4))
      }
      if(!shot)return
      disc.position.set(shot.x,shot.y,shot.z)
      disc.scale.setScalar(mine?1:.69)
      disc.rotation.set(-.23,shot.t*tau*3,.22*Math.sin(shot.t*tau))
      shadow.position.set(shot.x,0,shot.z)
      trail.position.set(shot.x,0,shot.z)
      trail.scale.z=Math.max(.001,p.z-shot.z)
    })
  }
}

// Draw only the cup and shot guide for each local pilot. A dotted ray
// shows the line of aim. The solid segment ends where the ball will stop,
// including the case where a long stroke runs into the lip of the green.
function green(root,seats,{T,build,group,glow,dark,white,hue,tau}){
  build(root,({disk,ring,box})=>{
    disk(0x145441,0,.018,0,5.65,.023)
    disk(0x20925f,0,.037,0,4.6,.017)
    ring(0xadf08d,0,.061,0,4.62,.067)
    for(let i=1;i<=4;i++)ring(0x269c66,0,.047,0,i,.034)
    for(let i=0;i<40;i++){
      const a=tau*i/40
      box(i%2?0x48b75e:0x2a9952,5.144*Math.sin(a),.091,5.144*Math.cos(a),.826,.175,.742,0,a)
    }
  },glow)
  const balls=hue.slice(0,seats).map(c=>build(root,({ball})=>{
    ball(white,0,0,0,.233)
    for(const sign of sides)ball(c,sign*.137,0,0,.088,.207,.207)
  }))
  const guides=[0,1].map(()=>{
    const cup=group(root)
    build(cup,({ring,disk})=>{
      disk(dark,0,.091,0,1,.029)
      ring(white,0,.124,0,1,.09)
    },glow)
    const rim=build(cup,({ring})=>{
      ring(white,0,.127,0,.791,.067)
    },glow.clone())
    const pin=group(cup,0,0,-.471)
    build(pin,({disk,ball})=>{
      disk(white,0,.895,0,.066,1.637)
      ball(gold,0,1.74,0,.112)
    })
    const flag=build(pin,({box})=>{
      box(white,.612,1.367,0,1.24,.587,.091)
    },glow.clone())
    const line=group(root)
    const sight=build(line,({add})=>{
      const dash=new T.BoxGeometry(1,1,1)
      for(let j=0;j<16;j++)add(dash,white,0,.16,-(j+.5)/16,.102,.044,.037)
    },glow.clone())
    const power=build(line,({add})=>{
      add(new T.BoxGeometry(1,1,1),white,0,.196,-.5,.157,.05,1)
    },glow.clone())
    const stop=build(line,({ring,box})=>{
      ring(dark,0,.246,0,.321,.113)
      ring(white,0,.316,0,.325,.067)
      for(const sign of sides)box(white,sign*.47,.282,0,.364,.063,.084)
    },glow)
    return {cup,rim,pin,flag,line,sight,power,stop}
  })
  return (s,t,seat)=>{
    balls.forEach((ball,i)=>{
      const p=s.players[i],mine=local(s,i,seat)
      ball.position.set(p.x,.329,p.z)
      ball.rotation.z=p.shot?4*p.shot.t*tau:0
      ball.scale.setScalar((mine?1:.62)*(p.shield>0?p.shield/.36:1))
    })
    guides.forEach(({cup,rim,pin,flag,line,sight,power,stop},i)=>{
      cup.visible=!i||s.local
      if(!cup.visible){line.visible=false;return}
      const p=s.players[i||seat],color=s.local?hue[i]:gold
      const {x,z}=p.cup,r=s.event.radius
      // Different holes can put both cups close together. Point flags
      // away from each other and separate the two surfaces in depth.
      const other=s.players[1-i].cup
      const left=s.local&&(x<other.x||x===other.x&&!i)
      const close=s.local&&Math.hypot(x-other.x,z-other.z)<2*r
      pin.position.x=close?(left?-.54:.54):0
      cup.position.set(x,i*.018,z)
      cup.scale.set(r,1,r)
      rim.material.color.setHex(color)
      flag.material.color.setHex(s.local?color:coral)
      flag.rotation.y=(left?Math.PI:0)+.17*Math.sin(t*6+i)
      line.visible=!p.cooldown
      if(!line.visible)return
      stop.visible=sight.visible=!p.shot
      if(p.shot){
        line.position.set(p.shot.x,i*.012,p.shot.z)
        line.rotation.y=-p.aim
        power.visible=true
        power.material.color.setHex(color)
        power.scale.z=Math.max(.001,Math.hypot(p.x-p.shot.x,p.z-p.shot.z))
        return
      }
      line.position.set(p.x,i*.012,p.z)
      line.rotation.y=-p.aim
      const reach=Math.min(p.edge,p.range)
      const distance=p.locked?Math.min(p.edge,p.power*p.range):Math.min(reach,Math.hypot(x-p.x,z-p.z))
      const inside=p.locked?p.onTarget:Math.abs(p.error)<=s.event.goodAim
      sight.scale.z=Math.max(.001,reach)
      sight.material.color.setHex(s.local?color:inside?mint:white)
      power.visible=p.locked
      power.scale.z=Math.max(.001,distance)
      power.material.color.setHex(inside&&!s.local?mint:color)
      stop.position.z=-distance
    })
  }
}
