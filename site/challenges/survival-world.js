import { guardRadius, nearby } from './survival.js'

// Positions, contact windows and outcomes follow the host snapshot.
// Only the small idle motions use the device clock.
const gold=0xffdc34, mint=0x4dffbe, red=0xff385e, ice=0x97edff
const sides=[-1,1]
const mine=(s,i,seat)=>s.local?i<2:i===seat

export function props(root,id,seats,kit){
  if(id==='tempest')return tide(root,seats,kit)
  if(id==='lifeline')return tow(root,seats,kit)
  const animate=id==='glacier'?glacier(root,seats,kit):sentry(root,seats,kit)
  const {build,glow,tau}=kit
  const impacts=copies(root,seats,build(root,({box})=>{
    for(let i=0;i<8;i++){
      const a=i*tau/8+.16
      box(i%2?gold:red,-.724*Math.sin(a),.724*Math.cos(a),0,.128,.345,.133,0,0,a)
    }
  },glow))
  return (s,t,seat,frame)=>{
    animate(s,t,seat,frame)
    s.players.forEach((p,i)=>{
      const flash=impacts[i]
      flash.visible=p.stun>0
      if(!flash.visible)return
      flash.position.set(p.x,.711+3*frame.pitch,p.z+3*frame.lift)
      flash.rotation.x=-Math.asin(frame.pitch)
      flash.scale.setScalar(1.22-p.stun)
    })
  }
}

function copies(root,count,mesh){
  return Array.from({length:count},(_,i)=>{
    if(!i)return mesh
    const copy=mesh.clone()
    root.add(copy)
    return copy
  })
}

function tide(root,seats,{build,dark,white,hue,glow,tau,T}){
  build(root,({disk,ring,box})=>{
    disk(0x3c2868,0,.001,0,5.19,.018)
    ring(0xa45598,0,.013,0,5.14,.031)
    ring(0x754383,0,.013,0,2.27,.022)
    for(let i=0;i<36;i++){
      const a=i*tau/36
      box(0x77417c,4.928*Math.sin(a),.019,4.928*Math.cos(a),.058,.026,.192,0,a)
    }
  },glow)
  // A little solar drummer marks the origin of the newest ripple.
  const face=build(root,({ball,add})=>{
    const ray=new T.ConeGeometry(.16,.48,6)
    for(let j=0;j<12;j++){
      const a=j*tau/12
      add(ray,j%2?gold:0xff7343,-.72*Math.sin(a),.72*Math.cos(a),0,1,1,1,0,0,a)
    }
    ball(0xff732d,0,0,0,.68)
    ball(gold,0,.043,.056,.636)
    for(const s of sides){
      ball(dark,s*.224,.037,.649,.074,.111,.052)
      ball(white,s*.215,.086,.692,.025)
      ball(0xff7961,s*.38,-.091,.564,.095,.059,.042)
    }
    ball(dark,0,-.153,.66,.098,.116,.052)
    ball(white,-.154,.38,.546,.135,.059,.046,.29)
  })
  const waves=copies(root,4,build(root,({ring})=>{
    ring(0xf63d68,0,.088,0,1,.052)
    ring(gold,0,.138,0,1,.036)
    ring(white,0,.166,0,1,.013)
    ring(0xff913e,0,.06,0,.88,.012)
  },glow))
  const pads=hue.slice(0,seats).map(color=>build(root,({disk,ring})=>{
    disk(dark,0,.012,0,.823,.023)
    ring(color,0,.039,0,.746,.056)
  },glow))
  const x=copies(root,seats,build(root,({box})=>{
    for(const s of sides)box(red,0,0,0,.207,1.042,.11,0,0,s*.785)
  },glow))
  const jump=copies(root,seats,build(root,({ring,box})=>{
    ring(mint,0,.098,0,.877,.078)
    for(const s of sides)box(mint,s*.197,.19,.889,.535,.108,.153,0,-s*.572)
  },glow))
  return (s,t,seat,frame)=>{
    const {rings}=s.event
    let source=rings[0]
    waves.forEach((wave,i)=>{
      const r=rings[i]
      wave.visible=!!r&&r.r>0&&r.r<6.15
      if(r?.r>0)source=r
      if(!wave.visible)return
      wave.position.set(r.x,0,r.z)
      wave.scale.set(r.r,1,r.r)
    })
    face.position.set(source.x,.822,source.z)
    face.rotation.set(-Math.asin(frame.pitch),0,.17*Math.sin(t*4))
    face.scale.setScalar(.92+.33*Math.max(0,1-source.r)+.045*Math.cos(t*6))
    s.players.forEach((p,i)=>{
      pads[i].position.set(p.x,0,p.z)
      x[i].visible=!!p.out
      x[i].position.set(p.x,.247,p.z)
      x[i].rotation.x=-Math.asin(frame.pitch)
      jump[i].visible=mine(s,i,seat)&&!p.out&&!p.cooldown&&p.eta<=.52
      jump[i].position.copy(pads[i].position)
      jump[i].scale.setScalar(1+.056*Math.sin(17*t))
    })
  }
}

function deck(root,{T,build,dark,glow},color,rim){
  build(root,({add})=>{
    const base=new T.RoundedBoxGeometry(11.55,.541,10.94,2,.26)
    add(base,dark,0,-.321,0,1,1,1)
    add(base,rim,0,-.165,0,.992,.56,.99)
  })
  build(root,({add})=>add(new T.RoundedBoxGeometry(11.1,.146,10.54,1,.07),color,0,-.063,0,1,1,1),glow)
}

function glacier(root,seats,kit){
  const {T,build,group,dark,white,hue,glow}=kit
  deck(root,kit,0x389acf,ice)
  build(root,({add,box,ball})=>{
    const fir=new T.ConeGeometry(1,1,7)
    for(const s of sides){
      box(ice,s*5.475,.021,0,.38,.277,10.38)
      for(let i=0;i<6;i++){
        const z=i*1.75-4.63
        ball(0xd8f6ff,s*5.537,.073,z,.458,.233,.856)
        if(i%2)continue
        add(fir,0x087687,s*5.55,.65,z,.541,1.152,.541)
        add(fir,0x14aaaa,s*5.55,.935,z,.394,.827,.394)
        add(fir,white,s*5.55,1.228,z,.286,.646,.286)
      }
    }
  })
  const snow=copies(root,6,build(root,({box})=>{
    for(let j=-4;j<=4;j++)box(0x55b1d5,j*1.151,.022,j%3*.1,.067,.021,j%2?.83:.414)
    for(const s of sides)box(white,s*5.147,.029,0,.143,.023,.816)
  },glow))
  const gates=Array.from({length:2},()=>{
    const gate=group(root)
    const walls=sides.map(side=>{
      const wall=build(gate,({box})=>{
        box(dark,0,.165,0,1,.346,.377)
        box(0xff3860,0,.264,0,.997,.296,.32)
        box(white,0,.401,0,.966,.053,.052)
      })
      const post=build(gate,({box,ball})=>{
        box(dark,0,.355,0,.336,.742,.398)
        box(mint,0,.399,0,.252,.701,.423)
        ball(white,0,.802,0,.217)
      })
      return {wall,post,side}
    })
    const gap=build(gate,({box})=>{
      box(0x00656c,0,.051,0,2,.049,.532)
      box(mint,0,.089,0,2,.035,.271)
      for(const s of sides)box(white,s*.155,.126,-.057,.41,.076,.197,0,-s*.854)
    },glow)
    return {gate,walls,gap}
  })
  const finish=build(root,({add})=>{
    const tile=new T.BoxGeometry(1,1,1)
    for(let i=0;i<26;i++)for(let j=0;j<2;j++)
      add(tile,(i+j)%2?dark:white,(i-12.5)*.402,.06,j*.402,.402,.059,.402)
  },glow)
  const sleds=hue.slice(0,seats).map(color=>build(root,({box})=>{
    box(dark,0,.062,0,1,.116,.694)
    box(color,0,.1,0,.971,.107,.58)
    for(const s of sides)box(white,s*.342,.086,.553,.074,.067,.662)
  }))
  return (s,t,seat,frame)=>{
    const e=s.event
    snow.forEach((part,i)=>part.position.z=(i*1.58+e.scroll)%9.48-4.74)
    finish.position.z=e.finishZ
    finish.visible=Math.abs(e.finishZ)<5
    let next=0
    for(const g of e.gates){
      if(Math.abs(g.z)>5)continue
      const {gate,walls,gap}=gates[next++]
      gate.visible=true
      gate.position.z=g.z
      gap.scale.x=g.r
      gap.position.x=g.x
      for(const {wall,post,side} of walls){
        const edge=g.x+side*g.r, end=side*5.31
        wall.position.x=(edge+end)*.5
        wall.scale.x=Math.abs(end-edge)
        post.position.x=edge+side*.162
      }
      frame.labels.push({center:g.x,level:-frame.pitch*g.z,w:.84,h:.45})
    }
    for(;next<gates.length;next++)gates[next].gate.visible=false
    s.players.forEach((p,i)=>{
      const sled=sleds[i]
      sled.position.set(p.x,0,p.z)
      sled.scale.setScalar(seats>6?.691:.868)
      sled.rotation.y=-p.vx*.038
    })
  }
}

function sentry(root,seats,kit){
  const {build,dark,white,glow,T}=kit
  deck(root,kit,0x453e79,0xb78aff)
  build(root,({box,add})=>{
    const line=new T.BoxGeometry()
    for(let i=-5;i<=5;i++){
      add(line,0x594c8f,i,.016,1.263,.033,.018,7.1)
      if(i>=-2)add(line,0x594c8f,0,.016,i,10.21,.018,.035)
    }
    box(dark,0,.078,-4.1,10.72,.223,.605)
    box(0xb598e7,0,.19,-4.1,10.54,.041,.121)
    for(const s of sides){
      box(dark,s*5.361,.121,1.19,.355,.264,7.83)
      for(let j=0;j<8;j++)box(gold,s*5.36,.267,j-2.31,.246,.117,.476)
    }
  },glow)
  // The two shields occlude the strike. A protected strip stays readable
  // even if the cannon is aimed directly at a pilot in cover.
  const covers=copies(root,2,build(root,({box,add})=>{
    add(new T.BoxGeometry(),0x047b72,0,.083,1.713,2,.049,6.423)
    for(const s of sides){
      box(mint,s*.949,.125,1.713,.104,.059,6.436)
    }
    box(dark,0,.176,-1,.124,.062,.526)
    box(dark,0,.176,-1,.565,.062,.132)
    const shield=new T.Shape()
    shield.moveTo(-.51,.512)
    shield.lineTo(.51,.512)
    shield.lineTo(.443,-.16)
    shield.lineTo(0,-.565)
    shield.lineTo(-.443,-.16)
    shield.closePath()
    add(new T.ExtrudeGeometry(shield,{depth:.027,bevelEnabled:false}),mint,0,.114,-.968,1,1,1,-Math.PI/2)
  },glow))
  const platform=build(root,({box,disk,ring})=>{
    disk(dark,0,.098,0,1.045,.184)
    ring(red,0,.224,0,.911,.143)
    for(const s of sides){
      box(dark,s*.54,.369,.844,.485,.583,1.475)
      box(0xe9285a,s*.54,.483,.8,.446,.497,1.118)
      box(gold,s*.54,.458,1.544,.484,.515,.238)
    }
  })
  const warning=build(root,({add})=>{
    add(new T.BoxGeometry(),white,0,.043,1.163,2,.032,7.666)
  },glow.clone())
  const rails=build(root,({box})=>{
    for(const s of sides){
      box(white,.97*s,.06,1.163,.054,.055,7.654)
      for(let j=0;j<7;j++)box(white,s*.121,.078,j*.94-1.493,.277,.048,.079,0,s*.754)
    }
  },glow)
  const shot=build(root,({box,ball})=>{
    box(0xffcd4a,0,.066,1.163,.244,.058,7.732)
    for(const s of sides)ball(white,s*.533,.451,-2.263,.241,.24,.603)
  },glow)
  const countdown=build(root,({box})=>box(gold,0,.234,-2.132,3.661,.123,.223),glow)
  const shielded=copies(root,seats,build(root,({ring})=>ring(mint,0,.163,0,.551,.061),glow))
  return ({players,event:e})=>{
    platform.position.set(e.aim,0,players[e.sentry].z)
    for(const mesh of [warning,rails,shot]){
      mesh.scale.x=e.width
      mesh.position.x=e.aim
    }
    warning.material.color.setHex(e.fired?red:e.locked?0xff2043:0xbb2c55)
    shot.visible=e.fired
    rails.visible=!e.fired
    countdown.scale.x=Math.max(.001,1-e.progress/.83)
    countdown.position.x=e.aim
    covers.forEach((zone,i)=>{
      zone.position.x=e.covers[i].x
      zone.scale.x=e.covers[i].r
    })
    players.forEach((p,i)=>{
      shielded[i].visible=!!p.covered&&i!==e.sentry
      shielded[i].position.set(p.x,0,p.z)
    })
  }
}

function tow(root,seats,kit){
  const {build,white,dark,hue,glow,T,tau}=kit
  deck(root,kit,0x177ca3,0x47ede1)
  build(root,({box,ball})=>{
    box(dark,0,.02,-4.714,10.44,.115,.746)
    box(mint,0,.092,-4.708,10.196,.041,.595)
    for(let j=-4;j<=4;j++){
      box(white,j,.116,-4.72,.131,.051,.45)
      box(white,j,.116,-4.72,.456,.049,.138)
      for(let i=-3;i<=3;i++)if((i+j)%3===0)
        for(const s of sides)box(0x3c9db7,j+s*.14,.027,i,.304,.023,.081,0,-s*.372)
    }
    for(const s of sides)for(let i=-2;i<=2;i++){
      ball(0xff7534,s*5.37,.159,i*2,.33,.351,.336)
      ball(white,s*5.37,.214,i*2,.345,.137,.351)
    }
  })
  // Draw the chicks just above the pilots in the camera direction. Their
  // projected centers stay inside the rescue circle even in a pile-up.
  const chicks=copies(root,3,build(root,({ball,box})=>{
    ball(0xf7811f,0,-.056,0,.465,.413,.322)
    ball(gold,0,.033,.022,.438,.405,.318)
    for(const s of sides){
      ball(dark,s*.151,.054,.334,.047,.076,.033)
      ball(0xff8871,s*.262,-.031,.301,.072,.038,.026)
      ball(gold,s*.411,-.143,0,.156,.096,.087,s*.48)
      ball(gold,s*.06,.409,0,.063,.135,.044,-s*.622)
    }
    ball(0xff6324,0,-.058,.374,.132,.064,.066)
    box(white,0,-.35,.073,.84,.176,.454)
    for(const s of sides)box(red,s*.233,-.348,.074,.127,.188,.467)
  }))
  const shields=copies(root,3,build(root,({ring,ball})=>{
    ring(mint,0,0,0,.708,.055)
    for(const s of sides)ball(white,.706*s,0,0,.097)
  },glow))
  const lost=copies(root,3,build(root,({ball,box})=>{
    ball(dark,0,0,0,.393,.393,.063)
    for(const s of sides)box(red,0,0,.079,.131,.558,.065,0,0,s*.785)
  },glow))
  const targets=[0,1].map(()=>build(root,({box})=>{
    for(const s of sides)box(white,s*.113,0,0,.334,.123,.09,0,0,s*.759)
  },glow.clone()))
  const mines=copies(root,3,build(root,({add,ball,box})=>{
    const spike=new T.ConeGeometry(.154,.381,6)
    for(let j=0;j<8;j++){
      const a=j*tau/8
      add(spike,red,-.784*Math.sin(a),.784*Math.cos(a),0,1,1,1,0,0,a)
    }
    ball(0xb41f4e,0,0,0,.71)
    ball(red,0,.043,.064,.662)
    for(const s of sides)box(white,0,0,.68,.183,.835,.127,0,0,s*.787)
  }))
  const reach=hue.slice(0,seats).map(()=>build(root,({ring})=>{
    ring(white,0,.089,0,1,.028)
  },glow.clone()))
  return (s,t,seat,frame)=>{
    const {babies,dangers}=s.event
    chicks.forEach((chick,i)=>{
      const baby=babies[i], danger=dangers[i]
      const shield=shields[i], rock=mines[i]
      rock.visible=!!danger&&!danger.spent
      if(rock.visible){
        rock.position.set(danger.x,.323,danger.z)
        rock.scale.setScalar(danger.r)
        rock.rotation.set(-Math.asin(frame.pitch),0,.17*Math.sin(8*t))
      }
      chick.visible=!!baby&&!baby.dead
      shield.visible=chick.visible&&baby.guarded
      lost[i].visible=!!baby?.dead
      if(lost[i].visible){
        lost[i].position.set(baby.x,.222,baby.z)
        lost[i].rotation.x=-Math.asin(frame.pitch)
      }
      if(!chick.visible)return
      const {x,z}=baby
      const depth=3.82
      chick.position.set(x,depth*frame.pitch+.046*Math.cos(t*6+i),z+depth*frame.lift+.186)
      chick.rotation.set(-Math.asin(frame.pitch),0,.122*Math.cos(t*5+i))
      chick.scale.setScalar(baby.safe?1.14:baby.guarded?.8:1)
      shield.position.copy(chick.position)
      shield.rotation.x=Math.PI/2-Math.asin(frame.pitch)
      shield.scale.setScalar(baby.safe?1.08:.86)
      frame.labels.push({center:x,level:-z*frame.pitch,w:1.23,h:1.127})
    })
    s.players.forEach((p,i)=>{
      const ring=reach[i]
      ring.visible=mine(s,i,seat)||p.pulse>0
      ring.position.set(p.x,.006*i,p.z)
      ring.scale.set(guardRadius,1,guardRadius)
      ring.material.color.setHex(p.pulse?mint:p.cooldown?0x4a849b:s.local?hue[i]:white)
    })
    targets.forEach((target,j)=>{
      const index=j||seat, p=s.players[index]
      const baby=(!j||s.local)&&!p.cooldown&&nearby(s.event,p,index)
      target.visible=!!baby
      if(!baby)return
      const x=baby.x+(s.local?(j?.335:-.335):0)
      const y=.75+.054*Math.sin(t*9)
      target.position.set(x,4.1*frame.pitch+y*frame.lift,baby.z+4.1*frame.lift-y*frame.pitch)
      target.material.color.setHex(s.local?hue[index]:gold)
      target.rotation.x=-Math.asin(frame.pitch)
      frame.labels.push({center:x,level:y-baby.z*frame.pitch,w:.61,h:.353})
    })
  }
}
