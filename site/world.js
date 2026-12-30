// Toy astronauts and the orbital party stage. One world per canvas.
import * as T from './vendor/three.js'
import { packs } from './catalog.js'
import { laneWidth } from './events.js'

const worlds = new WeakMap()
const viewport = new T.Vector3()
const tau = Math.PI * 2
const hue = [0x37e1f5, 0xff635b, 0xffbd21, 0xb78aff, 0x65e058, 0xff83bf, 0x6186ff, 0xff9944]
const dark = 0x162448, white = 0xfffdfa
const satin = new T.MeshStandardMaterial({vertexColors:true,roughness:.48})
const glow = new T.MeshBasicMaterial({vertexColors:true})
const sphere = new T.SphereGeometry(1,14,10)
const pill = new T.RoundedBoxGeometry(1,1,1,1,.21)
const disc = new T.CylinderGeometry(1,1,1,72)
const group = (root,x=0,y=0,z=0) => {
  const g=new T.Group()
  root.add(g)
  g.position.set(x,y,z)
  return g
}

// Merge the pieces of each rigid part into one draw call, preserving color.
function build(root,fn,material=satin) {
  const pieces=[]
  function add(geometry,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry.clone()
    g.scale(w,h,d)
    g.rotateX(rx)
    g.rotateY(ry)
    g.rotateZ(rz)
    g.translate(x,y,z)
    const c=new T.Color(color), n=g.attributes.position.count
    const colors=new Float32Array(n*3)
    for(let i=0;i<n;i++) c.toArray(colors,i*3)
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    pieces.push(g)
  }
  const ball=(c,x,y,z,r,h=r,d=r,rz=0)=>add(sphere,c,x,y,z,r,h,d,0,0,rz)
  const box=(...args)=>add(pill,...args)
  const disk=(c,x,y,z,r,h)=>add(disc,c,x,y,z,r,h,r)
  const ring=(c,x,y,z,r,tube)=>add(new T.TorusGeometry(r,tube,7,80),c,x,y,z,1,1,1,Math.PI/2)
  fn({add,ball,box,disk,ring})
  const mesh=new T.Mesh(T.mergeGeometries(pieces),material)
  root.add(mesh)
  return mesh
}

function astronaut(scene,i) {
  const root=group(scene), body=group(root), head=group(body,0,1.08,0)
  const color=hue[i]
  const fur=[0xf7b168,0xffe4d7,0xe67424,0x994f37,0x92eb5f,0xfbf7e7,0x91b7ef,0xadc1d0][i]
  const suit=[0xff8527,0xfb574f,0xffc728,0xb78aff,0x65e058,0xff83bf,0x6186ff,0xff9944][i]
  const shell=[0x14283f,0xd94447,0xe4831f,0x664ba6,0x16663d,0xb5366c,0x1d4096,0xa9471f][i]
  const muzzle=[0xffebcd,0xffffff,0xffefe1,0xeab585,0xd7ff87,0xfffefe,0xe6f4ff,0xf2f6fb][i]
  build(head,({ball,box,add})=>{
    ball(shell,0,0,0,.61,.57,.55)
    ball(color,0,0,.13,.6,.54,.49)
    ball(0x122039,0,-.02,.23,.539,.478,.433)
    ball(fur,0,-.045,.355,.475,.398,.38)
    box(color,0,.464,.303,.269,.064,.124)
    for(const s of [-1,1]){
      // Ears emerge through the shell. Each silhouette reads from overhead.
      if(i===0 || i===2){
        const tall=i===2?.64:.51
        add(new T.ConeGeometry(1,1,8),i===2?dark:fur,.436*s,.521,.021,.226,tall,.184,0,0,-s*.42)
        add(new T.ConeGeometry(1,1,8),i===2?fur:0xff8a86,.44*s,.54,.116,.146,tall*.76,.118,0,0,-s*.42)
      }else if(i===1){
        ball(fur,.297*s,.659,.026,.147,.384,.147,-.22*s)
        ball(0xfa8287,.304*s,.696,.117,.093,.291,.085,-.22*s)
      }else if(i===4){
        ball(fur,.319*s,.496,.122,.211)
        ball(white,.319*s,.524,.189,.171)
        ball(dark,.319*s,.548,.294,.094)
      }else if(i===5){
        ball(dark,.409*s,.433,.048,.217)
        ball(dark,.194*s,-.037,.636,.176,.163,.083,-.37*s)
      }else if(i===6){
        add(new T.ConeGeometry(1,1,7),dark,.37*s,.55,.032,.212,.621,.206,0,0,-s*.22)
        add(new T.ConeGeometry(1,1,7),fur,.37*s,.535,.149,.147,.43,.122,0,0,-s*.22)
        ball(white,.249*s,.115,.663,.111,.042,.037,s*.341)
      }else if(i===7){
        ball(fur,.506*s,.347,.027,.268)
        ball(0xffb2b1,.513*s,.368,.135,.165)
      }else{
        ball(fur,.396*s,.448,.028,.204)
        ball(0xeab585,.403*s,.471,.128,.127)
      }
      ball(0x101930,.518*s,0,0,.153,.221,.228)
      ball(color,.582*s,0,0,.126,.176,.184)
      ball(shell,.635*s,0,0,.087,.111,.119)
      ball(0xf27568,.28*s,-.144,.65,.071,.048,.032)
      ball(white,.178*s,-.035,.691,.102,.119,.045)
      ball(0x111d38,.178*s,-.035,.713,.079,.112,.056)
      ball(white,.178*s-.022,.012,.762,.029)
      ball(muzzle,.076*s,-.183,.7,.122,.103,.081)
      if(i===0 || i===2){
        for(const y of [-.108,-.189]) box(0x623623,.344*s,y,.651,.163,.027,.034,0,0,s*(y>-.15?.28:-.28))
      }
      if(i===0) ball(0xb05624,.141*s,.234,.601,.04,.091,.035,s*.15)
    }
    if(i===7)ball(dark,0,-.119,.76,.094,.141,.094)
    else if(i!==4)ball(0x361d2f,0,-.133,.781,.065,.047,.038)
    ball(0x602235,0,-.265,.732,.061,.047,.025)
  })
  head.rotation.x=-.49
  build(body,({box,ball})=>{
    box(dark,0,.548,-.239,.626,.54,.38)
    box(color,0,.558,-.27,.55,.45,.36)
    ball(suit,0,.475,0,.348,.353,.293)
    ball(color,0,.627,0,.377,.123,.325)
    for(const s of [-1,1]) box(dark,.181*s,.51,.234,.057,.34,.055)
    box(dark,0,.324,.246,.516,.116,.091)
    box(color,0,.325,.294,.178,.084,.038)
  })
  const badge=build(body,({add})=>add(starGeometry(),0xffdf22,0,.456,.378,.57,.57,.57,-.65),glow)
  const limbs=[-1,1].map(s=>{
    const arm=group(body,s*.325,.56,0)
    build(arm,({ball})=>{
      ball(suit,s*.07,-.10,0,.127,.181,.135,-s*.3)
      ball(color,s*.098,-.179,0,.142,.085,.14)
      ball(dark,s*.125,-.256,.025,.144,.145,.149)
    })
    const leg=group(body,s*.158,.27,0)
    build(leg,({ball,box})=>{
      ball(dark,0,-.044,0,.137,.151,.14)
      box(dark,0,-.178,.046,.265,.18,.364)
      box(color,0,-.155,.05,.251,.063,.372)
    })
    return {arm,leg,s}
  })
  const shadow=new T.Mesh(new T.CircleGeometry(.55,24),new T.MeshBasicMaterial({color:0x101634,transparent:true,opacity:.35,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  scene.add(shadow)
  return {root,body,head,limbs,badge,shadow,fx:playerFX(scene,i)}
}

function arena(scene) {
  const stage=group(scene)
  build(stage,({disk,ring,box})=>{
    disk(dark,0,-.53,0,5.93,.79)
    disk(0x3265bc,0,-.305,0,6.045,.39)
    disk(0xa2dded,0,-.11,0,6,.2)
    disk(0x659fe0,0,-.05,0,5.73,.09)
    disk(0x5b8cd3,0,-.025,0,5.17,.044)
    disk(0x5481c5,0,-.013,0,3.4,.025)
    ring(0x88c5fb,0,-.013,0,3.4,.028)
    ring(0x88c5fb,0,-.012,0,1.44,.035)
    ring(0x1d3663,0,-.067,0,6,.091)
    for(let i=0;i<40;i++){
      const a=tau*i/40
      box(i%5===0?0xffc931:white,5.444*Math.sin(a),.005,5.444*Math.cos(a),.16,.035,.32,0,a)
    }
  })
  build(stage,({ring})=>ring(0x46f8ff,0,-.297,0,6.05,.047),glow)
  return stage
}

function starGeometry() {
  const shape=new T.Shape()
  for(let j=0;j<10;j++){
    const r=j%2?.182:.337, a=j*Math.PI/5
    shape[j===0?'moveTo':'lineTo'](Math.sin(a)*r,Math.cos(a)*r)
  }
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:.084,bevelThickness:.045,bevelSize:.04,bevelSegments:2})
}

function marker(scene,text='YOU',background='#142043') {
  const canvas=document.createElement('canvas')
  canvas.width=256
  canvas.height=145
  const c=canvas.getContext('2d')
  c.fillStyle=background
  c.beginPath()
  c.roundRect(5,4,246,108,47)
  c.moveTo(96,106)
  c.lineTo(128,145)
  c.lineTo(160,106)
  c.fill()
  c.fillStyle='white'
  c.font='1000 82px system-ui'
  c.textAlign='center'
  c.fillText(text,128,87)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const m=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  m.renderOrder=20
  scene.add(m)
  return m
}

function initialize(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  renderer.setSize(canvas.width,canvas.height,false)
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-10,10,8,-8,.1,160)
  scene.background=new T.Color(0x192452)
  camera.position.set(0,22,20)
  camera.lookAt(0,0,0)
  scene.add(new T.HemisphereLight(0xfffaff,0xafbafb,1.86))
  const key=new T.DirectionalLight(0xfff4cd,2.08)
  key.position.set(-5,10,4)
  scene.add(key)
  const rim=new T.DirectionalLight(0x98e4ff,1.95)
  rim.position.set(2,5,-6)
  scene.add(rim)
  const field=group(scene)
  const stage=arena(field)
  stage.children[0].material=satin.clone()
  const players=[]
  const geo=starGeometry()
  const star=build(field,({add,ball})=>{
    add(geo,0xffb400,0,0,0,1,1,1)
    for(const s of [-1,1]) ball(0x612c27,.077*s,.02,.138,.022,.048,.018)
  })
  const stars=[star,...Array.from({length:11},()=>{const m=star.clone();field.add(m);return m})]
  const pointers=['YOU','P1','P2'].map((text,i)=>({
    marker:marker(field,text,['#142043','#125774','#ad361f'][i]),
    beacon:build(field,({ring})=>ring(i?hue[i-1]:white,0,.065,0,.56,.038),glow)
  }))
  const beam=group(field)
  build(beam,({disk,box,ball})=>{
    disk(dark,0,.244,0,.468,.486)
    disk(0xff4a6b,0,.503,0,.405,.194)
    ball(white,0,.64,0,.183)
    box(0xff305b,3,.255,0,6,.364,.364)
    ball(dark,6,.25,0,.28)
  })
  build(beam,({box})=>box(0xffb6ba,3,.404,0,5.4,.124,.118),glow)
  return {renderer,scene,field,camera,players,stage,beam,stars,pointers,backdrop:space(scene,camera)}
}

export function drawWorld(canvas,state,localIndex=0) {
  const w=canvas.width,h=canvas.height
  if (!w||!h) return
  if (!worlds.has(canvas)) worlds.set(canvas,initialize(canvas))
  const world=worlds.get(canvas)
  const {scene,field,camera,renderer,stage,players,stars,beam,pointers,backdrop}=world
  const onBoard=state.phase==="board"
  if (onBoard && !world.map) world.map=boardScene(scene)
  if (world.map) world.map.root.visible=onBoard
  field.visible=!onBoard
  const t=performance.now()/1000
  const view=onBoard?Math.max(19.4,17.6*h/w):Math.max(16.4,13.34*h/w)*(.45+.55*state.radius/6)
  const width=view*w/h
  renderer.getSize(viewport)
  if (viewport.x!==w || viewport.y!==h) renderer.setSize(w,h,false)
  if(camera.right!==width/2||camera.top!==view*.45) {
    camera.left=-width/2
    camera.right=width/2
    camera.top=view*.45
    camera.bottom=-view*.55
    camera.updateProjectionMatrix()
  }
  backdrop(width,view,t)
  if(onBoard){
    world.map.animate(state,t)
    renderer.render(scene,camera)
    return
  }
  const id=state.id||packs[state.pack||0].games[state.round].id
  const count=state.players.length
  // Keep a whole pilot, including their FX and shadow, in one visibility group.
  while(players.length<count){
    const rig=group(field)
    players.push({rig,...astronaut(rig,players.length)})
  }
  if(!world.events)world.events=new Map()
  const key=id+':'+count
  if(!world.events.has(key)){
    const container=group(field)
    world.events.set(key,{container,animate:missionProps(container,id,count)})
  }
  for(const [name,event] of world.events)event.container.visible=name===key
  world.events.get(key).animate(state,t,localIndex)
  stage.scale.set(state.radius/6,1,state.radius/6)
  const tint={fishing:0x7fffe7,tag:0xffacfc,signals:state.green?0x9affbc:0xff7391,runner:0xffb498,dance:0x9036c4,draw:0x574d96}
  stage.children[0].material.color.setHex(tint[id]||[0xffffff,0xffc3ff,0xff9bb4][state.round])
  stars.forEach((m,i)=>{
    const star=state.stars?.[i]
    m.visible=!!star && id==='stars'
    if(!m.visible) return
    m.position.set(star.x,.5+.095*Math.sin(t*4+i),star.z)
    m.rotation.set(-.73,Math.sin(t*3+i)*.5,Math.sin(t*2+i)*.1)
  })
  beam.visible=id==='laser'
  beam.rotation.y=-state.beam
  for(const {marker,beacon} of pointers) marker.visible=beacon.visible=false
  const inLane=['signals','runner','balloon','dance'].includes(id)
  const scale=inLane?Math.min(1,laneWidth(count)*.69):count>6?.89:1
  players.forEach(({rig,root,body,head,limbs,badge,shadow,fx},i)=>{
    rig.visible=i<count
    if(!rig.visible)return
    root.scale.setScalar(scale)
    const p=state.players[i]
    badge.visible=!!p.badge
    fx(p,t,id==='bumper'||id==='tag'?2:0)
    const run=Math.min(1,Math.hypot(p.vx,p.vz)/3)
    const wave=Math.sin(t*16+i)*run
    root.position.set(p.x,p.y,p.z)
    root.rotation.y=Math.sin(p.angle)*.84
    body.position.y=.025*Math.sin(t*5+i)+Math.abs(wave)*.111
    body.rotation.z=p.out?t*12:p.stun?.22*Math.sin(t*47):wave*.056
    body.rotation.x=p.dash?.38:0
    head.rotation.z=Math.sin(t*3+i)*.065
    for(const {arm,leg,s} of limbs) {
      arm.rotation.x=s*wave*1.32
      arm.rotation.z=s*(p.y>.1||p.out?2.45:p.stun?1.55:.2)
      leg.rotation.x=-s*(p.y>.2?.805:wave*.95)
    }
    if(id==='motor'||id==='draw'){
      body.position.y=id==='motor'?.287:.074
      body.rotation.x=-.188
    }
    if(id==='balloon'||id==='dance'){
      const swing=p.next?1:-1
      body.rotation.z=swing*(id==='dance'?.258:.121)
      body.position.y=.09+(id==='dance'?.181*(1+Math.cos(state.beat*tau)):p.cooldown)
      for(const {arm,leg,s} of limbs){
        arm.rotation.z=s*(s===swing?2.48:.7)
        leg.rotation.x=s*swing*.44
      }
    }
    if(id==='signals'||id==='runner'){
      const stride=Math.sin(t*17)*(id==='runner'||p.cooldown?.826:0)
      for(const {leg,arm,s} of limbs){
        if(!p.y)leg.rotation.x=s*stride
        arm.rotation.x=-s*stride
      }
    }
    shadow.visible=!p.out
    shadow.position.set(p.x,.024,p.z)
    shadow.scale.setScalar(Math.max(.47,1-p.y*.22))
    if (state.local ? i<2 : i===localIndex) {
      const {marker,beacon}=pointers[state.local?i+1:0]
      beacon.visible=!p.out
      beacon.position.set(p.x,0,p.z)
      marker.visible=!p.out
      const size=Math.min(1.19,Math.max(.91,view*.069))
      marker.scale.set(1.36*size,.77*size,1)
      marker.position.set(p.x,p.y+2.16*scale,p.z-.56*size)
      if(id==='balloon'){
        marker.position.z=p.z-1.19
        marker.position.y=3.42+1.97*(1-Math.exp(-p.score*.056))+.866
      }
      if(id==='motor')marker.position.y+=.262
      if(id==='tag'&&state.it===i)marker.position.x-=.747
      const north=.673*marker.position.y-.74*marker.position.z
      if(north>view*.307) {
        marker.position.z+=(north-view*.307)/.74
        marker.position.x+=Math.min(1.17,(north-view*.307)*2.4)*(p.x>0?-1:1)
      }
    }
  })
  renderer.render(scene,camera)
}
// Distant bodies live in camera space so the playfield can zoom independently.
function space(scene,camera) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  const sky=c.createRadialGradient(233,215,20,233,215,367)
  sky.addColorStop(0,'#795cbc')
  sky.addColorStop(.48,'#353778')
  sky.addColorStop(1,'#0c1538')
  c.fillStyle=sky
  c.fillRect(0,0,512,512)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  scene.background=map
  scene.add(camera)

  const dust=build(camera,({add})=>{
    const pebble=new T.DodecahedronGeometry(.003)
    let seed=4361
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    for (let i=0;i<215;i++) {
      const x=random()-.5,y=random()-.5
      const r=random()*.57+.17
      const tint=[0xaccbff,0xffe5bf,0x8c93e0,0xf3eaff][i%4]
      if(i%13===1) {
        add(pebble,tint,x,y,0,r*5,r*.67,1)
        add(pebble,tint,x,y,0,r*.61,r*5,1)
      } else add(pebble,tint,x,y,0,r,r,1)
    }
  },glow)
  dust.position.z=-94

  const planet=build(camera,({ball,ring})=>{
    ball(0xff745a,0,0,0,1)
    ball(0xffb45b,0,.2,0,1.005,.163,1.005)
    ball(0xffc47a,0,-.36,0,.941,.083,.941)
    ball(0xffd889,0,.61,0,.804,.065,.804)
    ring(0xffcf81,0,0,0,1.48,.11)
    ring(0xffe3a2,0,0,0,1.74,.032)
    ball(0xffcd96,1.7,0,.55,.165)
  })
  const moon=build(camera,({ball})=>{
    ball(0x89beff,0,0,0,1)
    for (const [x,y,r] of [[.31,.4,.25],[-.47,.12,.26],[.13,-.46,.17],[.69,-.13,.12],[-.26,-.38,.08]]) {
      ball(0x5c81cf,x,y,Math.sqrt(1-x*x-y*y)-r*.49,r,r,r*.73)
    }
  })
  const rocket=build(camera,({box,ball})=>{
    ball(0xf1fcff,0,0,0,.442,.91,.442)
    ball(0xff6858,0,.555,0,.367,.52,.367)
    ball(0x18325b,0,.048,.353,.235,.235,.14)
    ball(0x5bdffa,0,.048,.395,.191,.191,.14)
    box(0x17315e,0,-.77,0,.61,.24,.59)
    for(const side of [-1,1])ball(0xff584d,side*.396,-.505,0,.14,.422,.149,.317*side)
    ball(0xffaa31,0,-1.176,0,.226,.499,.226)
    ball(0xffea8a,0,-1,.164,.153,.261,.153)
  })
  const rocks=build(camera,({add})=>{
    const gem=new T.DodecahedronGeometry(.32)
    for(const [x,y,s] of [[0,0,2],[.85,1,.7],[1.28,.32,1.2],[-.9,-.8,.53]])
      add(gem,0x988dd4,x,y,0,s,s,s,x,y,s)
  })
  return (w,h,t)=>{
    const portrait=w<h
    dust.scale.set(w,h,1)
    const u=Math.min(w,h)
    planet.scale.setScalar(.102*u)
    planet.rotation.set(.29,.05,.45)
    planet.position.set(-.405*w,(portrait?.276:.218)*h+.14*Math.sin(t),-82)
    moon.scale.setScalar(.133*u)
    moon.position.set(.499*w,(portrait?-.26:-.171)*h,-75)
    moon.rotation.z=.16*t
    rocket.position.set(.398*w,.31*h+.23*Math.cos(t*1.76),-64)
    rocket.scale.setScalar(.054*u)
    rocket.rotation.z=.55+.12*Math.sin(t*1.64)
    rocks.position.set(-.399*w,-.18*h+.28*Math.cos(t*.53),-71)
    rocks.rotation.y=.16*t
    rocks.scale.setScalar(.068*u)
  }
}

function playerFX(scene,i) {
  const trail=build(scene,({ball})=>{
    for (let j=0;j<3;j++) ball(hue[i],(j-1)*.225,.46,-.76,.068,.077,j===1?.86:.57)
  },glow)
  const burst=build(scene,({add})=>{
    const shape=new T.DodecahedronGeometry(.097)
    for(let j=0;j<11;j++){
      const a=tau*j/11
      add(shape,j%2?0xffee64:white,Math.cos(a),.387*Math.sin(a*3),Math.sin(a),1.31,.85,.73,0,-a)
    }
  },glow)
  const shield=build(scene,({ring})=>ring(hue[i],0,.07,0,.61,.052),glow)
  let last=0,start=-1
  return (p,t,round)=>{
    trail.visible=!!p.dash
    trail.position.set(p.x,p.y,p.z)
    trail.rotation.y=p.angle
    shield.visible=!!p.shield && round===2 && !p.out
    shield.position.set(p.x,0,p.z)
    if(p.score>last) {
      start=t
      burst.position.set(p.x,p.y+.7,p.z)
    }
    last=p.score
    burst.visible=t-start<.36
    if(burst.visible){
      burst.scale.setScalar(.55+2.62*(t-start))
      burst.rotation.y=t*2
      burst.position.y=p.y+.72+2*(t-start)
    }
  }
}

// Three stops from the launch pad to each mission. Coordinates are shared by
// the stepping stones, their painted route and the ship's hop animation.
const routes=[
  [[0,1],[-1.97,1.92],[-3.87,1.18],[-6.08,2.08]],
  [[0,1],[-.54,-.92],[.45,-2.42],[0,-4.44]],
  [[0,1],[1.97,1.92],[3.87,1.18],[6.08,2.08]]
]

function islandLabel(root,i) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const c=canvas.getContext('2d')
  c.beginPath()
  c.arc(64,64,60,0,tau)
  c.fillStyle='#142042'
  c.fill()
  c.beginPath()
  c.arc(64,64,49,0,tau)
  c.fillStyle='#'+hue[i].toString(16)
  c.fill()
  c.textAlign='center'
  c.font='1000 86px system-ui'
  c.fillStyle='#142042'
  c.fillText(String(i+1),64,94)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const label=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  label.renderOrder=9
  label.position.set(i===0?-1.27:1.27,.76,1.53)
  label.scale.setScalar(1.21)
  root.add(label)
}

function island(root,i){
  const [x,z]=routes[i][3], land=group(root,x,0,z)
  const tint=hue[i], turf=[0x56d882,0xed667f,0xffc456][i]
  const cone=new T.ConeGeometry(1,1,7)
  const stone=new T.DodecahedronGeometry(1)
  build(land,({disk,ring,ball,box,add})=>{
    disk(0x342554,0,-.55,0,1.91,.75)
    disk(0x815078,0,-.27,0,2.01,.43)
    disk(turf,0,-.077,0,2.031,.243)
    ring(tint,0,-.196,0,2.026,.063)
    disk(dark,0,.077,0,1.098,.12)
    disk(tint,0,.147,0,.989,.046)
    ring(white,0,.185,0,.804,.041)
    // Basalt clusters, shrubs, and a signal tower over each landing spot.
    for(let k=0;k<15;k++){
      const a=tau*k/15
      add(stone,k%2?0x734868:0x563868,1.66*Math.cos(a),-.606,1.66*Math.sin(a),
        .405,.367+.232*Math.cos(k*7),.417,k,a)
      if(k%4===0) ball(white,1.351*Math.cos(a),.054,1.351*Math.sin(a),.109,.127,.105)
    }
    disk(dark,.91,.486,-1.08,.136,.906)
    disk(white,.91,.955,-1.08,.256,.216)
    disk(dark,.91,1.074,-1.08,.283,.094)
    if(i===0){
      for(const [u,v,h] of [[-1.23,-.87,1.22],[-1.6,.11,.74],[1.42,.494,.53]]){
        box(0x804d5e,u,h*.5,v,.202,h,.181)
        for(let k=0;k<2;k++) add(cone,k?0x86f790:0x149970,u,h*(.622+k*.37),v,.486-k*.103,h*.855,.53)
      }
    }else if(i===1){
      for(let j=0;j<8;j++){
        const a=3.2+.353*j
        add(stone,j%2?0x443361:0x772f60,1.56*Math.cos(a),.33,1.56*Math.sin(a),.34,.57+Math.sin(j)*.25,.33,0,a)
        add(cone,0xff693f,1.49*Math.cos(a),.65,1.49*Math.sin(a),.174,.946,.176)
      }
    }else{
      for(const [u,v,h] of [[1.48,.35,.78],[-1.25,-.734,1.25],[.18,-1.57,.91]]){
        add(stone,0x9e53dc,u,.152,v,.52,h,.395,0,0,.35)
        add(stone,0xe792ff,u+.234,.382,v,.216,h*.79,.208,0,0,-.25)
      }
    }
  })
  const light=build(land,({ball})=>ball(white,.91,1.313,-1.08,.287),glow.clone())
  const classic=group(land,0,.881,0)
  build(classic,({add,ball,box,disk})=>{
    if(i===0) {
      add(starGeometry(),0xffc518,0,0,0,2.08,2.08,2.08,-.77)
      for(const s of [-1,1]) ball(dark,.161*s,.226,.182,.056,.115,.074)
    }else if(i===1){
      disk(dark,0,-.18,0,.297,.504)
      ball(white,0,.084,0,.235)
      box(0xe90042,0,-.11,0,2.42,.308,.32)
      box(0xffb09f,0,.012,0,2.156,.152,.135)
      for(const s of [-1,1]) ball(dark,1.136*s,-.116,0,.215)
    }else{
      for(const s of [-1,1]){
        const glove=s===1?0xff453e:0x3795fc
        ball(glove,.436*s,0,0,.452,.493,.429)
        ball(glove,.306*s,-.147,.301,.231)
        box(dark,.87*s,-.137,0,.279,.556,.604)
        box(white,.83*s,-.121,.265,.184,.266,.143)
      }
    }
  })
  const mist=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.45,depthWrite:false})
  const fog=build(land,({ball})=>{
    for(let j=0;j<7;j++) ball(j%2?0x6175aa:0x788bb5,(j-3)*.511,.194+Math.sin(j*4)*.24,.775+Math.cos(j),
      .87,.62+.315*Math.sin(j*2),.85)
  },mist)
  islandLabel(land,i)
  const models=new Map()
  return (s,t)=>{
    const chosen=s.board.target===i
    const id=packs[s.pack||0].games[i].id
    const original=['stars','laser','bumper'].includes(id)
    if(!original&&!models.has(id))models.set(id,toy(land,id))
    for(const model of models.values())model.visible=false
    classic.visible=false
    const game=original?classic:models.get(id)
    if(!original)game.rotation.x=-.567
    fog.visible=!chosen&&!s.done[i]
    fog.position.x=.158*Math.sin(t+i)
    fog.position.y=.236+.072*Math.sin(2*t+i)
    game.visible=!s.done[i] && !(chosen&&s.board.steps>2.62)
    game.position.y=.867+.145*Math.sin(t*3+i)
    game.rotation.y=id==='laser'?t*2.58:.23*Math.sin(t*2)
    light.material.color.setHex(s.lit[i]?0x92ff63:s.done[i]?0x421b47:chosen?white:tint)
    light.scale.setScalar(1+.056*Math.sin(t*6+i))
  }
}

function boardScene(scene){
  const root=group(scene,0,0,.76)
  const destinations=routes.map((_,i)=>island(root,i))
  build(root,({disk,ring,box,ball})=>{
    disk(dark,0,-.322,1,1.28,.634)
    disk(0x3274b6,0,-.131,1,1.32,.253)
    ring(0x87ffff,0,.033,1,1.211,.056)
    ring(white,0,.032,1,.732,.034)
    routes.forEach((route,i)=>{
      for(let j=1;j<4;j++) {
        const [x,z]=route[j], [px,pz]=route[j-1]
        const a=Math.atan2(x-px,z-pz)
        box(0x36366d,(x+px)*.5,-.353,(z+pz)*.5,.43,.214,Math.hypot(x-px,z-pz),0,a)
        for(let k=1;k<6;k++) ball(hue[i],px+(x-px)*k/6,-.209,pz+(z-pz)*k/6,.075)
        if(j===3) continue
        disk(dark,x,-.206,z,.616,.361)
        disk(hue[i],x,.021,z,.561,.152)
        ring(white,x,.105,z,.429,.035)
      }
    })
  })
  const ship=group(root)
  build(ship,({ball,box,disk,ring})=>{
    disk(dark,0,-.182,0,.699,.285)
    ball(white,0,0,0,.916,.287,.916)
    ring(0x1d3461,0,.037,0,.913,.085)
    ball(0x16416e,0,.159,0,.627,.525,.627)
    ball(0x40cbee,0,.196,0,.577,.514,.577)
    ball(white,-.194,.588,.199,.119,.123,.135)
    box(0xff5044,0,-.017,.818,.212,.17,.327)
    for(let j=0;j<12;j++) ball(hue[j%4],Math.cos(tau*j/12)*.965,.047,Math.sin(tau*j/12)*.965,.092)
  })
  return {root,animate(s,t){
    destinations.forEach(update=>update(s,t))
    const b=s.board, route=routes[b.target]||routes[0]
    const step=b.target<0?0:Math.max(0,Math.min(3,b.steps))
    const j=Math.min(2,Math.floor(step)), f=step-j
    const [x,z]=route[j], [nx,nz]=route[j+1]
    ship.position.set(x+(nx-x)*f,.616+Math.sin(f*Math.PI)*.82+.11*Math.sin(t*4),z+(nz-z)*f)
    ship.rotation.z=.119*Math.sin(t*3)
    ship.rotation.y=.366*t
  }}
}

// A matching miniature travels on each board. The same sculpted props are
// reused at play scale in the mission, with motion driven by the host state.
function toy(root,id,color=0xff6251) {
  return build(root,({box,ball,disk,ring,add})=>{
    if(id==='fishing'){
      ball(0xff9b26,0,0,0,.53,.315,.293)
      ball(white,-.088,0,0,.111,.326,.302)
      for(const s of [-1,1]) ball(0xff5529,-.554,s*.098,0,.165,.245,.112,-s*.54)
      ball(white,.254,.128,.183,.132)
      ball(dark,.276,.153,.264,.079)
    }else if(id==='signals'){
      box(dark,0,0,0,.74,1.38,.354)
      ball(0xff274b,0,.312,.167,.257)
      ball(0x43ef7a,0,-.312,.167,.257)
    }else if(id==='balloon'){
      ball(color,0,0,0,.664,.773,.664)
      ball(white,-.246,.384,.485,.108,.151,.083,-.26)
      ball(color,0,-.8,0,.122,.107,.122)
      for(const s of [-1,1]) ball(dark,s*.2,.04,.63,.049,.116,.032)
      ball(dark,0,-.153,.656,.087,.052,.025)
    }else if(id==='tag'){
      ball(0xff6339,0,0,0,.549)
      for(const s of [-1,1]) ball(dark,s*.155,.03,.518,.069,.117,.06)
      for(let j=0;j<3;j++)ball(0xffaa24,(j-1)*.234,.487,0,.166,.55-Math.abs(j-1)*.23,.135,-.25)
    }else if(id==='runner'){
      box(0xff5c2d,0,0,0,1.86,.378,.244)
      for(let i=-2;i<=2;i++)box(white,i*.341,0,0,.163,.399,.256,0,0,-.401)
      for(const s of [-1,1])box(dark,.773*s,-.371,0,.145,.651,.179)
    }else if(id==='dance'){
      ball(0xff4fa4,0,0,0,.626)
      ring(white,0,0,0,.629,.042)
      for(let i=0;i<14;i++){
        const a=i*tau/14
        ball(i%2?0x53eeff:white,.558*Math.cos(a),i%2?.24:-.24,.558*Math.sin(a),.085)
      }
    }else if(id==='motor'){
      box(color,0,0,0,.926,.324,1.351)
      box(dark,0,.143,-.1,.695,.378,.776)
      box(white,0,.132,.595,.573,.117,.13)
      for(const s of [-1,1])for(const z of [-.413,.423])ball(dark,.456*s,-.031,z,.138,.249,.244)
    }else{
      add(starGeometry(),0xffd230,0,0,0,1.95,1.95,1.95)
      box(color,.127,.023,.38,.25,1.379,.25,0,0,-.654)
      ball(dark,-.3,-.54,.38,.126)
    }
  })
}

function missionProps(root,id,seats){
  if(id==='fishing'){
    const fish=Array.from({length:8},()=>{
      const body=toy(root,id)
      body.scale.setScalar(.72)
      const ripple=build(root,({ring})=>ring(white,0,0,0,.53,.028),glow.clone())
      return {body,ripple}
    })
    const reach=build(root,({ring})=>ring(0x93ffde,0,.06,0,1.55,.037),glow)
    const partner=build(root,({ring})=>ring(hue[1],0,.06,0,1.55,.037),glow)
    return (s,t,seat)=>{
      const p=s.players[seat]
      reach.position.set(p.x,0,p.z)
      partner.visible=!!s.local
      if(s.local)partner.position.set(s.players[1].x,0,s.players[1].z)
      fish.forEach(({body,ripple},j)=>{
        const f=s.fish[j]
        ripple.visible=body.visible=!!f
        if(!f) return
        const close=Math.hypot(f.x-p.x,f.z-p.z)<1.55 ||
          s.local&&Math.hypot(f.x-s.players[1].x,f.z-s.players[1].z)<1.55
        body.position.set(f.x,.23+.093*Math.sin(t*6+j),f.z)
        body.rotation.set(-.65,Math.sin(j*4)*.83,.18*Math.sin(t*5+j))
        ripple.position.set(f.x,.036,f.z)
        ripple.material.color.setHex(close?0xffe817:0xc1faff)
        ripple.scale.setScalar(1+.115*Math.sin(t*4+j))
      })
    }
  }
  if(id==='signals'||id==='runner'){
    build(root,({box})=>{
      for(let j=0;j<=seats;j++){
        const x=(j-seats/2)*laneWidth(seats)
        for(let k=-4;k<=4;k++)box(white,x,.026,k*.796,.065,.038,.521)
      }
      for(let j=0;j<20;j++)box(j%2?dark:white,-3.8+j*.4,.035,-3.61,.391,.037,.306)
    })
    if(id==='runner'){
      const hurdle=build(root,({box})=>{
        box(0xff472c,0,.316,0,8.24,.414,.314)
        for(let j=-8;j<=8;j++)box(white,j*.46,.316,0,.188,.452,.342,0,0,-.4)
        for(const s of [-1,1])box(dark,s*4.08,.32,0,.216,.655,.418)
      })
      hurdle.scale.x=laneWidth(seats)*seats/8
      return s=>{hurdle.position.z=s.hurdle}
    }
    const lamps=build(root,({disk,box})=>{
      for (const side of [-1,1]){
        disk(dark,side*(seats===4?4.68:5.16),.591,-.16,.174,1.187)
        box(dark,side*(seats===4?4.68:5.16),1.137,-.16,1.318,.524,1.318)
      }
    })
    const light=build(lamps,({ball})=>{
      for(const side of [-1,1]) ball(white,side*(seats===4?4.68:5.16),1.457,.01,.52)
    },glow.clone())
    return s=>light.material.color.setHex(s.green?0x31ff62:0xff173e)
  }
  if(id==='dance'||id==='balloon'){
    const dance=id==='dance'
    const slot=laneWidth(seats)/2
    const props=hue.slice(0,seats).map(color=>{
      const pad=build(root,({disk,ring,box})=>{
        disk(dark,0,.047,0,.933,.091)
        ring(color,0,.105,0,.825,.078)
        if(!dance)box(white,0,1,-1.19,.033,2.54,.033)
      })
      pad.scale.set(slot,1,slot)
      const balloon=dance?null:toy(root,id,color)
      return {pad,balloon}
    })
    const disco=dance?toy(root,'dance'):null
    const beat=dance?build(root,({ring})=>ring(white,0,.053,0,1.575,.088),glow.clone()):null
    if(dance){
      build(root,({box})=>{
        for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){
          if(j*j+k*k<24)box(hue[(j+k*3+20)%4],j,.014,k,.91,.024,.91)
        }
      },new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.29}))
      disco.position.set(0,1.53,-2.83)
      beat.position.z=-2.83
    }
    return (s,t)=>{
      if(dance){
        disco.rotation.y=t*2
        disco.scale.setScalar(1.38+.336*Math.cos(tau*s.beat))
        beat.scale.setScalar(.76+s.beat)
        beat.material.color.setHex(s.beat<.24||s.beat>.76?0x87ff99:0xe975f9)
      }
      props.forEach(({pad,balloon},j)=>{
        const p=s.players[j]
        pad.position.set(p.x,0,p.z)
        if(balloon){
          const size=.44+1.02*(1-Math.exp(-p.score*.056))
          balloon.scale.setScalar(Math.min(size,.33+slot*(size-.33)))
          balloon.rotation.set(-.62,0,Math.sin(j+t)*.12)
          balloon.position.set(p.x+.073*Math.sin(t*3+j),2.43+size*.86,p.z-1.19*slot)
        }
      })
    }
  }
  if(id==='tag'){
    const it=marker(root,'IT','#bf290f')
    it.scale.set(1.147,.671,1)
    const halo=build(root,({ring})=>ring(0xff5233,0,.079,0,1.6,.063),glow)
    return (s,t,seat)=>{
      const p=s.players[s.it]
      halo.position.set(p.x,0,p.z)
      const taggedLocal=s.local?s.it<2:seat===s.it
      it.position.set(Math.min(6,p.x+(taggedLocal?.704:0)),2.187,p.z-.59)
    }
  }
  if(id==='motor'||id==='draw')return course(root,id,seats)
  return ()=>{}
}

function course(root,id,seats){
  const motor=id==='motor'
  const count=motor?Math.max(6,seats):10
  build(root,({ring})=>{
    if(motor)ring(dark,0,-.704,0,4,.772)
    else ring(0x7190ea,0,-.043,0,4.5,.059)
  })
  const marks=Array.from({length:count},()=>{
    const post=build(root,({ring,disk,box})=>{
      ring(white,0,.067,0,motor?.91:.249,.069)
      if(motor){
        for(const side of [-1,1]){
          box(white,.891*side,.374,0,.128,.737,.161)
          box(white,side*1.03,.716,0,.405,.258,.131)
        }
      }else disk(white,0,.05,0,.227,.064)
    },glow.clone())
    const line=motor?null:build(root,({box})=>box(white,0,.029,0,.11,.044,1),glow.clone())
    return {post,line}
  })
  const heading=build(root,({add})=>{
    add(new T.ConeGeometry(1,1,4),white,0,.368,1.319,.204,.446,.068,Math.PI/2)
  },glow)
  const partnerHeading=heading.clone()
  root.add(partnerHeading)
  const rides=hue.slice(0,seats).map(c=>{
    const cart=motor?toy(root,'motor',c):build(root,({box,ball})=>{
      box(c,0,.192,.22,.278,.203,1.557)
      ball(dark,0,.186,1.049,.11)
    })
    const dot=build(root,({ball})=>ball(c,0,0,0,.138),glow)
    return {cart,dot}
  })
  return (s,t,seat)=>{
    const points=motor?s.gates:s.outline
    const player=s.players[seat]
    heading.position.set(player.x,0,player.z)
    heading.rotation.y=player.angle
    const partner=s.players[1]
    partnerHeading.visible=!!s.local
    partnerHeading.position.set(partner.x,0,partner.z)
    partnerHeading.rotation.y=partner.angle
    marks.forEach(({post,line},j)=>{
      const point=points[j],prev=points[(j+count-1)%count]
      const dx=point.x-prev.x,dz=point.z-prev.z
      const active=player.next===j
      const second=s.local&&partner.next===j
      const highlight=s.local&&active!==!!second?hue[active?0:1]:0xffda15
      post.position.set(point.x,0,point.z)
      post.rotation.y=Math.atan2(point.x,point.z)-Math.PI/2
      post.material.color.setHex(active||second?highlight:0xbcd3ef)
      post.scale.setScalar(active||second?1+.118*Math.cos(t*9):.79)
      if(line){
        line.position.set(point.x-dx/2,0,point.z-dz/2)
        line.scale.z=Math.hypot(dx,dz)
        line.rotation.y=Math.atan2(dx,dz)
        const behind=(player.next-j+count)%count
        const on=player.score>=count||behind>0&&behind<=player.score
        const passed=(partner.next-j+count)%count
        const other=s.local&&(partner.score>=count||passed>0&&passed<=partner.score)
        line.material.color.setHex(active||second?highlight:on&&other?white:on?hue[seat]:other?hue[1]:0x8798d9)
      }
    })
    rides.forEach(({cart,dot},j)=>{
      const p=s.players[j],goal=points[p.next]
      cart.position.set(p.x,motor?.263:0,p.z)
      cart.rotation.y=p.angle
      dot.position.set(goal.x+(j-(seats-1)/2)*Math.min(.307,1.83/seats),.367+.113*Math.sin(t*5),goal.z)
    })
  }
}
