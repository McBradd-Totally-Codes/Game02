// The repair docks. All hit cues use public host state, even for the
// off-duty pilot. Render time only drives the waves and the little skiff.
import { controlsFor, role, reach, seamIndex, deflectable, sparkAt } from './shipyard.js'

const ink=0x102444, slate=0x314c71, wood=0x92503c, cedar=0xc67746, honey=0xe39a53
const brass=0xfc9729, lemon=0xffd83b, cream=0xfff8dc, mint=0x60ffae, coral=0xff4554
const aqua=0x49e4ff, jade=0x137575, white=0xffffff, sides=[-1,1], tau=2*Math.PI
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(x,min))
const list=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
const mine=(s,seat,i)=>s.local?i<2:seat===i
const team=(s,i)=>s.event.teams[s.players[i].crew]

function piling({add},post,x,z,y=0,r=.19){
  add(post,ink,x,y-.38,z,r*1.09,1.14,r*1.09)
  add(post,wood,x,y-.25,z,r,1.06,r)
  add(post,honey,x,y+.284,z,r*.93,.055,r*.93)
  add(post,wood,x,y+.311,z,r*.41,.022,r*.41)
  for(const a of [0,.094])add(post,0xe5b278,x,y+a,z,1.12*r,.068,1.12*r)
}

// Each neighborhood has its own water, pier trim and reflections. The
// cranes live well below the play plane, even in a portrait letterbox.
export function harbor(root,id,{T,group,build,glow}){
  const pursuit=['wake','glimmer','reefway','sluice'].includes(id)
  const rescue=['seedling','relayreef','mothrun','chorus'].includes(id)
  const [deep,shallow,wake,glint,trim]=pursuit?
    [0x113959,0x13596a,0x277c83,0x64acac,0xd87a31]:rescue?
    [0x384679,0x465996,0x576ca4,0x9fa8df,0x599967]:
    [0x125579,0x197999,0x2e96a9,0x65c8cb,0xcd5044]
  const sea=group(root),post=new T.CylinderGeometry(1,1,1,10)
  const horizon=build(sea,({add})=>add(new T.BoxGeometry(),deep,0,-.1,0,1,.2,1),glow)
  const tide=build(sea,({add})=>{
    const bar=new T.BoxGeometry()
    for(let j=0;j<156;j++){
      const a=j*2.4,r=Math.sqrt(j)*1.34
      const x=r*Math.sin(a),z=r*Math.cos(a)
      add(bar,j%7?wake:glint,x,.06,z,.21+.11*(j%6),.013,.067)
      if(j%3===1)add(bar,wake,x+.32,.06,z+.17,.32,.012,.06)
    }
  },glow)
  const corners=sides.map(d=>{
    const pier=group(sea)
    build(pier,({disk,ring})=>{
      disk(shallow,0,.01,0,3.67,.012)
      disk(wake,0,.023,0,2.94,.012)
      ring(glint,0,.03,0,2.75,.033)
      disk(deep,0,.037,0,2.49,.015)
    },glow)
    build(pier,b=>{
      const {box,ball,add}=b
      box(ink,0,.23,0,4.34,.34,2.13)
      for(let j=-5;j<=5;j++)box(j%2?wood:0x804737,j*.389,.432,0,.38,.12,2.07)
      for(const a of sides)for(const v of sides)piling(b,post,1.95*a,v*.96,.46)
      for(const a of sides){
        const x=1.25*d,z=.45*a
        box(trim,x,.88,z,.83,.8,.79)
        for(const sign of sides)box(wood,x+sign*.29,1.266,z,.08,.054,.78)
      }
      // Braced davit, cable and a yellow pulley at the tip.
      add(post,ink,-.57*d,.63,0,.61,.31,.61)
      box(trim,-.57*d,1.56,0,.48,1.88,.48)
      box(wood,-1.38*d,2.25,0,2.64,.3,.36,0,0,-d*.24)
      box(honey,-1.08*d,1.78,0,.15,1.57,.14,0,0,.89*d)
      box(ink,-2.53*d,1.73,0,.055,1.52,.055)
      for(const a of sides)ball(brass,-2.53*d,2.51,a*.18,.21,.21,.093)
      ball(trim,-2.53*d,.953,0,.164,.237,.164)
    })
    return pier
  })
  const skiff=group(corners[1],-.76,.16,1.62)
  build(skiff,({ball,box})=>{
    ball(ink,0,0,0,1.17,.31,.494)
    ball(0xe0ceb1,0,.105,0,1.11,.274,.464)
    ball(trim,0,.18,0,.921,.216,.393)
    for(const d of sides)box(wood,.36*d,.399,0,.18,.087,.788)
  })
  return (s,t,f)=>{
    const height=f.ceiling-f.floor,mid=(f.ceiling+f.floor)/2
    const tall=height>f.width,small=clamp(Math.min(f.width,height)/12,.45,1)
    sea.position.set(0,-12,(-12*f.lift-mid)/f.pitch)
    horizon.scale.set(Math.max(60,2*f.width),1,Math.max(60,4*(f.view??height)/f.pitch))
    corners.forEach((pier,j)=>{
      const d=sides[j]
      pier.scale.setScalar(small)
      pier.position.set(d*f.width*(tall?.385:.45),0,-d*height*(tall?.466:.364)/f.pitch)
    })
    tide.position.x=.218*Math.sin(.89*t)
    skiff.position.y=.185+.067*Math.sin(t*2)
    skiff.rotation.z=.082*Math.sin(t*2.4)
  }
}

// A badge sits in screen space. Reuse its canvas and update the ink only
// on changes of status, so motion and guest snapshots do not allocate maps.
function badge(root,{T}){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=96
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  root.add(tag)
  tag.renderOrder=21
  let last
  return (text,x,y,h,color=cream,occupied)=>{
    tag.visible=!!text
    if(!text)return
    const width=Math.min(512,52+44*text.length)
    if(occupied){
      const w=width*h/96
      for(const step of [0,-1,1,-2,2]){
        const cx=x+step*w
        if(Math.abs(cx)+w/2>occupied.edge)continue
        if(occupied.items.every(q=>Math.abs(cx-q.x)>=(w+q.w)/2||Math.abs(y-q.y)>=(h+q.h)/2)){
          x=cx
          break
        }
      }
      occupied.items.push({x,y,w,h})
    }
    tag.position.set(x,y,6)
    tag.scale.set(h*width/96,h,1)
    const key=text+color
    if(last===key)return
    last=key
    ctx.clearRect(0,0,512,96)
    ctx.beginPath()
    ctx.roundRect(5,5,width-10,86,36)
    ctx.fillStyle='#101e37'
    ctx.fill()
    ctx.lineWidth=8
    ctx.strokeStyle='#'+color.toString(16).padStart(6,'0')
    ctx.stroke()
    ctx.fillStyle='#fff9e2'
    ctx.font='68px Lilita,system-ui'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(text,width/2,52,width-36)
    map.repeat.x=width/512
    map.needsUpdate=true
  }
}

export function props(root,id,seats,k){
  const water=harbor(root,id,k),views=[]
  const game={chime,bore,parcelwing,rebound}[id]
  return (s,time,seat,f)=>{
    water(s,time,f)
    const height=f.ceiling-f.floor
    const split=id!=='rebound'&&s.local&&team(s,0)!==team(s,1)
    const stack=split&&height>.86*f.width
    const w=f.width/(split&&!stack?2:1),h=height/(stack?2:1)
    for(const view of views)view.screen.visible=false
    for(let i=0;i<seats;i++)f.pilots[i]={hidden:true}
    for(const [j,i] of (split?[0,1]:[seat]).entries()){
      if(!views[j]){
        const screen=k.group(root),deck=k.group(screen)
        views[j]={screen,deck,...game(deck,screen,k,seats)}
      }
      const {screen,deck,width,top,bottom,pitch,draw}=views[j]
      const t=team(s,i),trio=t.seats.length===3
      const up=top+(trio&&t.owner!=null?1.04:0),rise=up+bottom
      const scale=Math.min(w/width,h/rise)
      const span=clamp(w/(width*scale),1,id==='rebound'?1.28:1.46)
      const cx=split&&!stack?sides[j]*w/2:0
      const cy=(f.ceiling+f.floor+scale*(bottom-up)-(stack?sides[j]*h:0))/2
      screen.visible=true
      screen.position.set(cx,cy*f.lift,-cy*f.pitch)
      screen.rotation.x=-Math.asin(f.pitch)
      screen.scale.setScalar(scale)
      deck.rotation.x=Math.asin(pitch)
      deck.scale.x=span
      const lift=Math.sqrt(1-pitch*pitch)
      const px=scale*f.unit
      const labelSize=clamp(19/px,.34,Math.min(.758,.59*span))
      const occupied={edge:w/(2*scale),items:[]}
      // Apply the same pair of rigid rotations to the astronauts as the
      // deck. This keeps shoes, floor shadows and click coordinates aligned.
      const pose=(n,x,y,z,size,depth=0)=>{
        const p=s.players[n],level=cy+scale*(lift*y-pitch*z)
        const d=scale*(pitch*y+lift*z),ground=level*f.lift+d*f.pitch
        const stroke=1-clamp(((s.event.ended??s.event.tick)-p.strike)/16)
        f.pilots[n]={x:cx+x*span*scale,y:ground,z:d*f.lift-level*f.pitch,ground,
          scale:scale*size,noMarker:true,stroke,depth:depth*scale,lean:p.vx*.109}
        if(n===seat)f.pointer={sx:1/(scale*span),sz:f.pitch/(scale*pitch),
          x:-cx/(scale*span),z:(cy/scale+lift*y)/pitch}
      }
      draw(s,t,i,{pose,span,labelSize,pitch,lift,up,occupied})
    }
  }
}


// Two staggered loading rails. The far walkway only opens for a trio.
function rails(root,screen,k){
  const {T,build,glow}=k,post=new T.CylinderGeometry(1,1,1,10)
  const piers=[1.55,-1.55,-2.5].map((z,j)=>build(root,b=>{
    const {box}=b
    box(ink,0,-.32,z,7.92,.5,.974)
    for(let i=-7;i<=7;i++)box(i%2?cedar:honey,.5*i,-.095,z,.485,.19,.93)
    box(j===2?slate:jade,0,.012,z,7.12,.047,.59)
    for(const d of sides){
      piling(b,post,d*3.74,z)
      box(ink,d*3.22,.05,z,.118,.09,.53)
      for(let n=0;n<3;n++)box(cream,d*(3.22+.128*n),.106,z,.054,.023,.32)
    }
  }))
  const names=list(3,()=>badge(screen,k)),result=badge(screen,k),score=badge(screen,k)
  const track=build(screen,({box})=>box(ink,1.51,0,0,3.22,.295,.069),glow)
  const timer=build(screen,({box})=>box(lemon,1.51,0,.05,3.02,.122,.086),glow)
  return (s,t,i,v,verbs,flags,call,color,fraction)=>{
    const {pose,up,labelSize:h,span}=v
    piers[2].visible=t.seats.length===3
    const order=[t.seats[0],t.owner,t.seats.find(n=>n!==t.seats[0]&&n!==t.owner)]
    names.forEach((tag,j)=>{
      const n=order[j]
      if(n==null)return tag('')
      const p=s.players[n],local=mine(s,i,n)
      const prefix=local&&!s.local?'You':'P'+(n+1)
      const x=(j-(t.seats.length-1)/2)*span*(t.seats.length===2?3.85:2.73)
      tag(prefix+' '+(verbs[j]??role(s,n)),x,-2.41,Math.min(h,.545*span),flags[j]?mint:k.hue[n])
      pose(n,p.x,.05,p.z,j===2?.45:local?.62:.554)
    })
    score('Total '+t.total,-2.88*span,up-.404,h,lemon)
    result(call,2.53*span,up-.404,h,color)
    track.position.set(-1.55*span,up-.405,0)
    timer.position.copy(track.position)
    timer.scale.x=Math.max(.001,fraction*span*.82)
    track.scale.x=span*.82
    timer.visible=track.visible=!t.result
  }
}

function bracket(root,{build,glow},r){
  const shape=build(root,({box})=>{
    box(white,0,0,0,2*r,.047,.073)
    for(const d of sides)box(white,d*r,0,0,.076,.062,.308)
  },glow.clone())
  return (x,z,active,visible=true)=>{
    shape.visible=visible
    shape.position.set(x,.106,z)
    shape.material.color.setHex(active?mint:lemon)
  }
}

function chime(root,screen,k){
  const {T,group,build,glow}=k,bench=rails(root,screen,k)
  const bed=group(root)
  build(bed,({box,ball,disk,ring})=>{
    box(wood,0,-.296,0,7.04,.46,1.856)
    box(0xf0ba75,0,-.098,0,7,.216,1.831)
    for(let j=-1;j<=1;j++){
      const x=2.3*j
      disk(0xad6135,x,.016,0,.847,.048)
      disk(ink,x,.042,0,.736,.038)
      disk(0x216382,x,.063,0,.598,.011)
      ring(0xffe7a5,x,.075,0,.775,.049)
      for(const d of sides)ball(honey,x+.96*d,.043,.39*d,.097,.063,.096)
    }
  })
  const target=build(root,({ring,box})=>{
    ring(white,0,.123,0,reach.chime,.06)
    for(const d of sides)box(white,d*.93,.11,0,.192,.083,.18,0,tau/8)
  },glow.clone())
  const casting=bracket(root,k,reach.chime),tuning=bracket(root,k,reach.chime)
  const shell=group(root)
  build(shell,({ball,add,disk,ring})=>{
    ball(brass,0,.19,0,.44,.45,.44)
    add(new T.CylinderGeometry(.34,.53,.45,16),0xc96722,0,.209,0,1,1,1)
    ring(lemon,0,.047,0,.537,.08)
    disk(lemon,0,.492,0,.362,.1)
    ball(ink,0,.675,0,.136)
    add(new T.TorusGeometry(.137,.049,7,18),lemon,0,.794,0,1,1,1)
    for(const d of sides)ball(cream,d*.183,.393,.345,.054)
  })
  const ripples=build(root,({ring})=>{
    ring(mint,0,.16,0,.799,.047)
    ring(cream,0,.152,0,.976,.021)
  },glow)
  const split=build(root,({box,ball})=>{
    for(const d of sides){
      box(coral,0,.245,0,1.15,.158,.188,0,d*.79)
      ball(brass,d*.482,.125,d*.311,.149,.108,.116)
    }
  },glow)
  // The brass scoop drops toward the hollow. The twin prongs point back
  // at it from the far rail so the two alignments can be read separately.
  const scoop=group(root),fork=group(root)
  build(scoop,({box,ball,ring})=>{
    box(ink,0,0,.464,.162,.178,.922)
    box(lemon,0,.087,.44,.08,.044,.665)
    ball(0xa74920,0,0,0,.288,.212,.29)
    ring(lemon,0,.115,0,.257,.063)
  })
  build(fork,({box,ball})=>{
    box(ink,0,0,-.413,.172,.146,.694)
    box(ink,0,0,-.137,.572,.123,.142)
    for(const d of sides){
      box(aqua,.223*d,.052,.136,.143,.131,.682)
      ball(cream,.223*d,.067,.449,.09)
    }
  })
  return {width:9.64,top:3.46,bottom:2.86,pitch:.86,
    draw(s,t,i,v){
      const tick=s.event.tick,x=s.players[t.seats[0]].x,y=s.players[t.owner].x
      const spot=t.hollows[t.shell??t.focus],tuned=t.result==='tuned',broken=t.result==='broken'
      const canCast=t.cast==null&&!t.result&&s.players[t.seats[0]].moved&&Math.abs(x-spot)<=reach.chime
      const canTune=t.shell!=null&&!t.result&&s.players[t.owner].moved&&Math.abs(y-spot)<=reach.chime
      bed.position.x=t.hollows[1]
      bed.rotation.z=.042*Math.cos(t.tilt+t.age/36)
      target.position.x=spot
      target.visible=!t.result
      target.material.color.setHex(canCast||canTune?mint:t.shell!=null?aqua:lemon)
      casting(spot,1.129,canCast,t.cast==null&&!t.result)
      tuning(spot,-1.124,canTune,!t.result)
      const rise=tuned?clamp((tick-t.tune)/22):0
      shell.visible=t.shell!=null&&!broken
      shell.position.set(spot,.135+.49*rise,0)
      shell.rotation.z=.24*rise*Math.sin((tick-t.tune)*.22)
      ripples.visible=tuned
      ripples.position.x=spot
      ripples.scale.setScalar(1+.21*rise)
      split.visible=broken
      split.position.x=spot
      const drop=t.cast==null?0:1-clamp((tick-t.cast)/13)
      scoop.visible=!t.result&&(t.cast==null||drop>0)
      scoop.position.set(x,.36-.158*drop,.654-.49*drop)
      fork.position.set(y,.294,-.917+(t.tune==null?0:.46*(1-clamp((tick-t.tune)/13))))
      const call=broken?'Cracked':tuned?'+1 Buoy':t.shell!=null?canTune?'Tune!':'Aim fork':canCast?'Cast!':'Aim scoop'
      bench(s,t,i,v,['Cast','Tune'],[canCast,canTune],call,broken?coral:tuned||canCast||canTune?mint:lemon,1-t.age/204)
    }}
}


function parcelwing(root,screen,k){
  const {group,build,glow,T}=k,bench=rails(root,screen,k)
  const wind=group(root)
  build(wind,({box,ball,add})=>{
    const dowel=new T.CylinderGeometry(1,1,1,12)
    add(dowel,ink,0,-1.047,0,.063,2.65,.063)
    ball(brass,0,.373,0,.123)
    for(let j=0;j<5;j++)box(j%2?coral:cream,.137+j*.178,-.037*j,0,.192,.52-.049*j,.142,0,0,-.19)
  })
  build(root,({box,ball})=>{
    for(const d of sides){
      // Green fronds at the base of the mail hoist.
      box(ink,3.87*d,-.373,0,.19,.64,2.928)
      for(let i=0;i<4;i++)ball(i%2?jade:0x39b984,3.91*d,-.231,.34*i-.55,.136,.45,.113,d*(i-.7)*.34)
    }
  })
  const launch=bracket(root,k,reach.pod),catcher=bracket(root,k,reach.landing)
  const chute=group(root)
  build(chute,({disk,ring,box})=>{
    disk(ink,0,.028,0,.348,.187)
    for(let i=1;i<=3;i++)ring(i===3?brass:cream,0,.125*i,0,.225,.061)
    box(jade,0,.464,0,.849,.163,.518)
    for(const d of sides)box(brass,d*.374,.583,0,.128,.221,.449)
  })
  const tray=build(root,({disk,ring})=>{
    disk(ink,0,.071,0,reach.landing,.105)
    ring(white,0,.139,0,reach.landing,.051)
  })
  const mark=build(root,({ring})=>ring(white,0,.167,0,reach.landing,.068),glow.clone())
  const ghost=build(root,({disk})=>disk(ink,0,.132,0,.327,.039),glow)
  const arcs=list(13,()=>build(root,({ball})=>ball(cream,0,0,0,.067),glow))
  const letter=group(root)
  build(letter,({box,ball})=>{
    box(ink,0,0,0,.933,.657,.244)
    box(cream,0,.012,.052,.857,.578,.213)
    for(const d of sides){
      box(cedar,d*.201,.145,.16,.453,.046,.044,0,0,d*.49)
      ball(mint,d*.493,.137,0,.223,.097,.071,d*.56)
      ball(jade,d*.469,.016,0,.184,.078,.058,d*.197)
    }
    ball(coral,0,.059,.177,.119,.119,.038)
  })
  const heavy=build(letter,({box})=>{
    for(const d of sides)box(brass,.287*d,0,.183,.106,.631,.089)
  })
  const seal=build(root,({disk,ball})=>{
    disk(ink,0,.066,0,.279,.123)
    disk(coral,0,.162,0,.245,.106)
    ball(brass,0,.319,0,.14,.213,.14)
  })
  const stamp=build(letter,({box})=>{
    box(jade,-.107,-.131,.268,.284,.114,.045,0,0,-.74)
    box(jade,.122,-.022,.268,.53,.122,.045,0,0,.82)
  },glow)
  const value=badge(screen,k)
  return {width:9.24,top:4.06,bottom:2.86,pitch:.694,
    draw(s,t,i,v){
      const x=s.players[t.seats[0]].x,y=s.players[t.owner].x
      const tick=s.event.tick,sent=t.sent!=null,left=sent?t.sent+t.flight-tick:Infinity
      const missed=t.result==='lost',scored=t.result==='stamped'
      const aligned=Math.abs(t.landing-y)<=reach.landing
      const canSend=!t.result&&!sent&&Math.abs(x-t.pod)<=reach.pod
      const canStamp=!t.result&&t.stamp==null&&(t.caught||left<=30&&aligned)
      const dir=Math.sign(t.wind),u=sent?clamp(1-left/t.flight):0
      const zStart=.654,zEnd=-.635
      const arc=(part,p)=>p.position.set(t.pod+(t.landing-t.pod)*part,
        1.037-.61*part+(t.value===2?2.25:2.75)*4*part*(1-part),zStart+(zEnd-zStart)*part)
      launch(t.pod,1.078,canSend,!sent&&!t.result)
      catcher(t.landing,-1.065,canStamp||aligned,!t.result&&!t.caught)
      tray.position.set(t.landing,0,zEnd)
      mark.position.copy(tray.position)
      tray.scale.z=mark.scale.z=.394
      mark.material.color.setHex(aligned?mint:lemon)
      wind.position.set(-3.86*dir,2.387,-1.56)
      wind.rotation.y=dir<0?Math.PI:0
      chute.position.set(x,0,zStart)
      chute.rotation.z=-dir*.213
      chute.scale.y=sent?.4+.6*clamp((tick-t.sent)/17):1
      ghost.position.set(t.pod+u*(t.landing-t.pod),0,zStart+u*(zEnd-zStart))
      ghost.scale.set(1-.45*Math.sin(u*Math.PI),1,.514)
      ghost.visible=sent&&!t.result&&!t.caught
      arc(u,letter)
      if(t.caught)letter.position.x=y
      if(missed)letter.position.y-=.21
      letter.rotation.set(-.693,0,missed?-.73:.146*dir*Math.sin(Math.PI*u))
      heavy.visible=t.value===2
      stamp.visible=scored
      seal.position.set(y+.491,t.stamp==null?.45:.189,zEnd)
      seal.visible=!missed
      arcs.forEach((dot,j)=>{
        const part=(j+1)/14
        dot.visible=!t.result&&part>u+.081
        arc(part,dot)
      })
      const call=scored?'Posted!':missed?'Lost':canSend?'Send!':!sent?'Line up':
        canStamp?'Stamp!':!aligned?'Catch':t.stamp!=null?'Stay!':'Wait'
      value('×'+t.value,3.77*v.span*dir,1.95,v.labelSize,lemon)
      bench(s,t,i,v,['Send','Stamp'],[canSend,canStamp],call,
        missed?coral:scored||canStamp||canSend?mint:lemon,sent?clamp(left/t.flight):1-t.age/90)
    }}
}


// An idle handle is charcoal. A handoff leaves the first pilot empty
// and the rising white battery travels with its new owner.
function equipment(root,screen,k,paddle){
  const {group,build,glow}=k
  const handle=group(root)
  build(handle,({box})=>box(ink,0,0,.233,.105,.121,.495))
  const blade=build(handle,({box,ball})=>{
    if(paddle){
      box(white,0,.088,.526,.612,.126,.208)
      for(const d of sides)ball(white,.305*d,.09,.487,.106,.092,.128)
    }else{
      box(white,0,.078,.523,.479,.162,.226)
      for(const d of sides)box(white,.201*d,.073,.585,.091,.148,.174,0,-d*.28)
    }
  },glow.clone())
  const bolt=build(root,({box})=>box(white,0,0,0,1,.071,.112),glow.clone())
  const arrow=build(root,({box})=>{
    for(const d of sides)box(white,d*.119,.091,0,.115,.053,.386,0,-d*.783)
  },glow.clone())
  const number=badge(screen,k)
  return (s,n,i,v,dx)=>{
    if(n==null){
      handle.visible=bolt.visible=arrow.visible=false
      return number('')
    }
    const p=s.players[n],t=team(s,n),tick=s.event.ended??s.event.tick
    const target=paddle?deflectable(s,n):seamIndex(t,p)
    const spot=paddle?s.event.balls[target]:t.seams[target]
    const charged=!!controlsFor(s,n).action,owned=t.tools.some(a=>a.seat===n)
    const hot=charged&&!!spot&&(!paddle||p.moved)
    const own=mine(s,i,n),d=p.crew?1:-1
    const strike=1-clamp((tick-p.strike)/15)
    const readyColor=hot?mint:lemon
    const color=paddle?(p.crew?0xff7562:aqua):k.hue[n]
    const angle=spot?Math.atan2(spot.x-p.x,spot.z-p.z):paddle?-d*Math.PI/2:Math.atan2(p.x>0?-1:1,1)
    handle.visible=owned||strike>0
    handle.position.set(p.x,.205+.179*strike,p.z)
    handle.rotation.y=angle
    handle.scale.z=(spot?clamp(Math.hypot(spot.x-p.x,spot.z-p.z)/.54,.8,1.85):1)+.27*strike
    blade.material.color.setHex(charged?readyColor:strike>0?cream:slate)
    bolt.visible=owned
    bolt.position.set(p.x,.128,p.z+.289)
    bolt.scale.x=.579*clamp(1-p.cooldown/(paddle?1:.65),.088,1)
    bolt.material.color.setHex(charged?readyColor:cream)
    arrow.visible=paddle
    if(paddle){
      arrow.position.set(p.x,.094,p.z+.473*p.lane)
      arrow.rotation.y=p.lane<0?Math.PI:0
      arrow.material.color.setHex(charged?readyColor:color)
    }
    const size=(own?.59:.47)*(paddle?.918:1)
    v.pose(n,p.x+dx,.104,p.z,size,own?.519:.281)
    const h=Math.min(v.labelSize,paddle?.639:.613)
    number(''+(n+1),(p.x+dx)*v.span,.104*v.lift-v.pitch*p.z-.347,h,own?cream:color,v.occupied)
    if(!paddle){
      // Reserve the projected helmet, including the overlap offset. Its
      // tool and the coral socket remain at their true contact point.
      v.helmets.push({x:(p.x+dx)*v.span,y:.104*v.lift-v.pitch*p.z+.8*size,
        w:1.79*size,h:2.23*size})
    }
  }
}

// Leave the pointer and the working ends of the tools on their exact
// coordinates. Spread only the other helmets when pilots crowd a target.
function separate(s,i,crew){
  const sorted=[i,...crew.filter(n=>n!==i)]
  const offsets={}
  for(const [j,n] of sorted.entries()){
    const p=s.players[n],extent=s.id==='rebound'?4.96:3.57
    let dx=0
    for(const step of [0,1,-1,2,-2,3,-3]){
      const candidate=p.x+step*.618
      if(Math.abs(candidate)>extent||s.id==='rebound'&&candidate*p.x<=0)continue
      if(sorted.slice(0,j).every(m=>{
        const q=s.players[m]
        return Math.hypot(candidate-q.x-offsets[m],p.z-q.z)>.601
      })){
        dx=step*.618
        break
      }
    }
    offsets[n]=dx
  }
  return offsets
}

function bore(root,screen,k,seats){
  const {T,build,group,glow}=k
  const cylinder=new T.CylinderGeometry(1,1,1,18)
  build(root,b=>{
    const {box,add}=b
    box(ink,0,-.397,0,7.934,.47,5.863)
    box(0x145377,0,-.176,0,7.286,.195,5.494)
    for(const d of sides){
      box(wood,3.65*d,-.127,0,.528,.251,5.744)
      for(const z of sides)piling(b,cylinder,d*3.648,z*2.43,-.016,.236)
      for(let j=-5;j<=5;j++)box(cedar,d*3.65,.004,j*.392,.28,.08,.281)
      for(let j=-4;j<=4;j++)box(0x5ba8b8,.71*j,-.052,d*2.255,.267,.052,.056)
      box(ink,0,-.086,d*2.67,1.82,.307,.428)
      add(cylinder,brass,0,-.195,2.521*d,.792,.261,.792,tau/4)
      add(cylinder,ink,0,-.195,2.384*d,.724,.077,.724,tau/4)
    }
    // Brass half-ring extends through the four coral sockets.
    for(let j=-6;j<=6;j++){
      const a=j*.206
      box(0x215673,2.6*Math.sin(a),-.056,1.41-2.25*Math.cos(a),.623,.117,.568,0,-a)
      box(0xb6773f,2.6*Math.sin(a),.014,1.41-2.25*Math.cos(a),.609,.047,.181,0,-a)
    }
  })
  const glass=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.244,depthWrite:false,roughness:.181})
  build(root,({add})=>add(cylinder,aqua,0,-.313,0,.65,4.8,.65,tau/4),glass)
  build(root,({box})=>{
    for(const d of sides)box(0x82d6ee,d*.59,.042,0,.045,.039,4.56)
  })
  const pod=group(root)
  build(pod,({ball,box})=>{
    ball(ink,0,0,0,.472,.377,.595)
    ball(lemon,0,.064,0,.437,.36,.544)
    ball(ink,0,.297,-.106,.338,.163,.281)
    for(const d of sides){
      ball(aqua,.144*d,.427,-.111,.07,.064,.117)
      box(brass,.391*d,.076,.266,.188,.212,.241)
    }
  })
  const seams=list(4,()=>{
    const cluster=group(root)
    build(cluster,({disk,ring})=>{
      disk(ink,0,.049,0,.533,.092)
      ring(brass,0,.108,0,.496,.044)
    })
    const coralHead=list(3,j=>build(cluster,({add,ball})=>{
      const bud=new T.CylinderGeometry(.96,.667,1,7)
      const x=(j===0?0:j===1?-1:1)*.253
      add(bud,j?0xff734c:coral,x,.255+.046*j,0,.193,.327+.061*j,.177,0,0,-x*.866)
      ball(0xffaf85,x*1.188,.416+.073*j,0,.16,.071,.158)
      ball(0x9e3045,x*1.188,.46+.072*j,.008,.085,.041,.081)
    }))
    const rim=build(cluster,({ring})=>ring(white,0,.077,0,reach.bore,.031),glow.clone())
    const hp=badge(screen,k)
    return (seam,selected,charged,{span,pitch,labelSize:h,occupied})=>{
      const {x,z}=seam
      cluster.position.set(x,0,z)
      coralHead.forEach((m,j)=>m.visible=j<seam.hp)
      rim.visible=!!seam.hp
      rim.material.color.setHex(selected?charged?mint:lemon:0x4599ac)
      if(!seam.hp||seam.max!==3)return hp('')
      // Keep the count aligned with its own socket. Lift it clear of
      // helmets first, then try the lower rim if the far side is busy.
      const height=Math.min(h,.61),cx=x*span,cy=-z*pitch
      const offsets=[.596,1.02,1.39,1.73,-.84,-1.23,-1.61]
      const offset=offsets.find(d=>occupied.items.every(q=>
        Math.abs(cx-q.x)>(1.46*height+q.w)/2||Math.abs(cy+d-q.y)>(height+q.h)/2))
      hp('×'+seam.hp,cx,cy+(offset??1.39),height,charged?mint:coral,occupied)
    }
  })
  const crew=list(seats%2?3:2,()=>equipment(root,screen,k,false))
  const progress=badge(screen,k),tools=crew.map(()=>badge(screen,k))
  return {width:8.29,top:3.71,bottom:3.43,pitch:.906,
    draw(s,t,i,v){
      const tick=s.event.tick,remaining=t.release==null?30:clamp(t.release-tick,0,30)
      const phase=1-remaining/30
      pod.position.set(0,.018,1.317-3.543*phase)
      pod.rotation.z=.099*Math.sin(tick/11)
      const offsets=separate(s,i,t.seats)
      v.helmets=[]
      crew.forEach((draw,j)=>{
        const n=t.seats[j]
        draw(s,n,i,v,offsets[n])
        if(n==null)return tools[j]('')
        const active=!!controlsFor(s,n).action
        const state=t.done?'Free':t.release!=null?'Clear':active?'Chip':t.waiting.includes(n)?'Next':'Cool'
        tools[j]('P'+(n+1)+' '+state,(j-(t.seats.length-1)/2)*2.671*v.span,-3.045,
          Math.min(v.labelSize,.534*v.span),active?mint:k.hue[n])
      })
      v.occupied.items.push(...v.helmets)
      seams.forEach((draw,j)=>{
        const aimed=t.seats.filter(n=>mine(s,i,n)&&seamIndex(t,s.players[n])===j)
        draw(t.seams[j],aimed.length,aimed.some(n=>controlsFor(s,n).action),v)
      })
      progress(t.finish?'Pod free':t.chips+' / 18',0,3.27,v.labelSize,t.done?mint:lemon)
    }}
}


function dock(root,screen,k,j){
  const {T,build,glow,group}=k
  const sign=sides[j],color=j?0xff684e:aqua
  const port=group(root,4.6*sign,0,0)
  const post=new T.CylinderGeometry(1,1,1,10)
  build(port,b=>{
    const {box,disk,ring}=b
    box(ink,sign*.429,-.281,0,1.13,.331,6.36)
    for(let n=-7;n<=7;n++)box(n%2?wood:cedar,sign*.403,-.109,n*.41,1.01,.186,.391)
    box(color,sign*.818,.017,0,.162,.102,5.944)
    for(const d of sides){
      piling(b,post,sign*.69,d*2.94,.032,.279)
      disk(ink,0,.041,1.65*d,.598,.085)
      ring(brass,0,.115,1.65*d,.503,.087)
      ring(color,0,.115,1.65*d,.351,.044)
    }
  })
  const leaks=list(3,n=>build(port,({box})=>{
    const z=(n-1)*.482
    for(const d of sides)box(cream,.421*sign,.179,z,.494,.099,.147,0,d*.774)
  },glow.clone()))
  const text=badge(screen,k)
  return (s,v)=>{
    const t=s.event.teams[j]
    port.position.y=t.leaks>=3?-.277:0
    leaks.forEach((lamp,i)=>lamp.material.color.setHex(i<t.leaks?coral:slate))
    text(t.leaks>=3?'Sunk':t.leaks+' leaks',3.914*sign*v.span,3.887,v.labelSize,t.leaks>=3?coral:color)
  }
}

function spark(root,{build,glow,group}){
  const body=group(root)
  build(body,({ball,box})=>{
    ball(ink,0,0,0,.375)
    ball(brass,0,.076,0,.356)
    for(let j=0;j<6;j++){
      const a=j*tau/6
      box(lemon,.358*Math.sin(a),.089,.358*Math.cos(a),.102,.11,.245,0,a)
    }
  })
  build(body,({ball})=>{
    ball(lemon,0,.206,.046,.297)
    ball(cream,-.074,.327,.116,.162)
  },glow)
  const range=build(root,({ring})=>ring(white,0,.072,0,reach.rebound,.036),glow.clone())
  const path=list(9,()=>build(root,({ball})=>ball(white,0,.137,0,.085),glow.clone()))
  return (s,b,index,v)=>{
    const tick=s.event.ended??s.event.tick
    const active=tick>=b.start,own=b.target?b.x>=0:b.x<=0
    const hot=active&&s.event.teams[b.target].seats.some(n=>
      s.players[n].moved&&controlsFor(s,n).action&&deflectable(s,n)===index)
    const color=b.target?0xff7a68:aqua
    body.visible=active
    // Move the spark toward the lens so a helmet cannot cover an
    // actionable contact. This preserves the center of the hit circle.
    body.position.set(b.x,v.pitch*1.568,b.z+v.lift*1.568)
    body.rotation.y=tick*.112
    range.visible=active&&own
    range.position.set(b.x,0,b.z)
    range.material.color.setHex(hot?mint:lemon)
    path.forEach((dot,j)=>{
      const time=Math.max(b.start,tick)+8*(j+1)
      dot.visible=time<b.end
      const q=sparkAt(b,time)
      dot.position.set(q.x,0,q.z)
      dot.material.color.setHex(j===0?cream:color)
    })
  }
}

function rebound(root,screen,k,seats){
  const {group,build,glow,T}=k
  build(root,({box,add,ball})=>{
    const block=new T.BoxGeometry()
    box(ink,0,-.476,0,10.53,.695,6.92)
    box(0x105572,0,-.171,0,10.337,.269,6.71)
    for(const d of sides){
      box(0x598b9d,0,-.011,2.925*d,9.15,.035,.052)
      box(0x34859b,0,-.008,1.68*d,.628,.044,3.32)
      box(ink,0,.022,1.65*d,.632,.162,.549,0,Math.PI/4)
      ball(brass,0,.132,1.65*d,.257,.216,.257)
      // The two brass vanes open onto exactly the simulated parabolas.
      for(const target of [0,1]){
        const b={start:0,end:16,lane:d,target,fromX:0,fromZ:-d*1.65}
        for(let n=1;n<=16;n++){
          const p=sparkAt(b,n-1),q=sparkAt(b,n)
          const a=Math.atan2(p.x-q.x,p.z-q.z),length=Math.hypot(p.x-q.x,p.z-q.z)
          add(block,target?0x875365:0x238b9d,(p.x+q.x)/2,.006,(p.z+q.z)/2,
            .279,.027,length+.032,0,a)
        }
      }
      for(let n=-8;n<=8;n++){
        const x=.537*n,z=d*(3.245+.35*Math.cos(x*.666))
        box(n%2?wood:cedar,x,-.123,z,.598,.323,.311,0,d*.221*Math.sin(.666*x))
      }
    }
  })
  const fins=sides.map(d=>{
    const vane=group(root,0,.256,d*1.65)
    build(vane,({box,ball})=>{
      box(lemon,0,0,0,.742,.082,.131)
      ball(ink,0,.058,0,.091)
    })
    return vane
  })
  const ports=list(2,j=>dock(root,screen,k,j)),balls=list(2,()=>spark(root,k))
  const crew=list(seats,()=>equipment(root,screen,k,true))
  const readiness=list(2,()=>badge(screen,k)),outcome=badge(screen,k)
  return {width:11.86,top:4.364,bottom:4.059,pitch:.886,
    draw(s,t,i,v){
      const e=s.event,tick=e.ended??e.tick
      const offsets=separate(s,i,s.players.map((_,n)=>n))
      crew.forEach((draw,n)=>draw(s,n,i,v,offsets[n]))
      ports.forEach((draw,j)=>{
        draw(s,v)
        const side=e.teams[j]
        const ready=side.tools.filter(a=>controlsFor(s,a.seat).action).map(a=>'P'+(a.seat+1))
        const verdict=side.leaks>=3?'Sunk':ready.length?'Ready '+ready.join(' '):'Recharge'
        readiness[j](verdict,sides[j]*3.191*v.span,-3.662,v.labelSize,j?0xff7767:aqua)
        fins[j].rotation.y=(j?1:-1)*tick*.053
      })
      balls.forEach((draw,j)=>draw(s,e.balls[j],j,v))
      const finished=e.ended!=null||e.phase==='reveal'
      const [a,b]=e.teams.map(q=>q.leaks)
      outcome(!finished?'':a===b?'Draw':a<b?'Left wins':'Right wins',0,3.881,v.labelSize,lemon)
    }}
}
