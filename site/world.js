// Toy astronauts and the orbital party stage. One world per canvas.
import * as T from './vendor/three.js'
import { games } from './catalog.js'
import { landmarks } from './landmarks.js'
import { exit, gates, forecast, gateOpen } from './circuit.js'
import { nodes, drops } from './planet.js'
import { laneWidth, goalRadius } from './events.js'
import { extraProps } from './extra-world.js'
import { challengeGames, familyFor } from './challenges/index.js'
import { props as brain } from './challenges/brain-world.js'
import { props as flight } from './challenges/flight-world.js'
import { props as crew } from './challenges/crew-world.js'
import { props as clash } from './challenges/clash-world.js'
import { props as survival } from './challenges/survival-world.js'
import { props as sport } from './challenges/sport-world.js'
import { props as puzzle } from './challenges/puzzle-world.js'
import { props as rescue } from './challenges/rescue-world.js'
import { props as tactics } from './challenges/tactics-world.js'
import { props as racing } from './challenges/racing-world.js'
import { props as partners } from './challenges/partners-world.js'
import { props as showdown } from './challenges/showdown-world.js'
import { props as instinct } from './challenges/instinct-world.js'
import { props as fieldwork } from './challenges/fieldwork-world.js'
import { props as finals } from './challenges/finals-world.js'
import { props as squads } from './challenges/squads-world.js'

const challengeProps = {
  brain, flight, crew, clash, survival, sport, puzzle, rescue, tactics, racing,
  partners, showdown, instinct, fieldwork, finals, squads
}
const worlds = new WeakMap()
const viewport = new T.Vector3()
const tau = Math.PI * 2
const hue = [0x37e1f5, 0xff635b, 0xffbd21, 0xb78aff, 0x65e058, 0xff83bf, 0x6186ff, 0xff9944]
const dark = 0x162448, white = 0xfffdfa
const laneGames=new Set(['signals','runner','balloon','dance','precision','echo'])
// These events share a target. Smaller rivals leave the local pilot visible.
const sharedTargets=new Set([
  'keeper','volley','putt','glacier','sentry','lifeline','maze',
  'crater','spark','keel','lasso','sling','quarry','suds',
  'choir','dewdrop','lodestone','molt'
])
const customStages=new Set(['racing','partners','showdown','instinct','fieldwork','finals','squads'])
const labelsBelow=new Set(['keeper','discus'])
const arenaColors={
  fishing:0x7fffe7, tag:0xffacfc, runner:0xffb498, dance:0x9036c4, draw:0x574d96,
  laser:0xffc3ff, bumper:0xff9bb4, shelter:0xff9089, meteors:0x664aa0,
  precision:0x9973f8, echo:0x4c8fc4, relay:0x83f6eb, turf:0x8782b1
}
for (const game of challengeGames) {
  if (game.lane) laneGames.add(game.id)
  if (game.color !== undefined) arenaColors[game.id] = game.color
}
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

function labelTexture(text,background,below=false) {
  const canvas=document.createElement('canvas')
  canvas.width=256
  canvas.height=145
  const c=canvas.getContext('2d')
  if(below)c.setTransform(1,0,0,-1,0,145)
  c.fillStyle=background
  c.beginPath()
  c.roundRect(5,4,246,108,47)
  c.moveTo(96,106)
  c.lineTo(128,145)
  c.lineTo(160,106)
  c.fill()
  c.resetTransform()
  c.fillStyle='white'
  c.font='1000 89px system-ui'
  c.textAlign='center'
  c.fillText(text,128,below?119:90,225)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

function marker(scene,text='YOU',background='#142043') {
  const map=labelTexture(text,background)
  const m=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  m.userData.above=map
  m.userData.below=labelTexture(text,background,true)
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

// Map a CSS pointer to the floor using the same orthographic view as the last frame.
export function groundPoint(canvas,clientX,clientY) {
  const world=worlds.get(canvas)
  if(!world) return null
  const rect=canvas.getBoundingClientRect()
  if(!rect.width||!rect.height)return null
  const {camera}=world
  const x=camera.left+(clientX-rect.left)/rect.width*(camera.right-camera.left)
  const y=camera.top-(clientY-rect.top)/rect.height*(camera.top-camera.bottom)
  // Our camera always looks at the origin and pitches only around X.
  return {x:x+world.pointerX,z:y/camera.matrixWorld.elements[6]+world.pointerZ}
}

// Fit the playable bounds between the actual controls, including the second
// row of scores on phones. Distances here are CSS pixels, independent of DPR.
function framePlayfield(canvas,camera,state,id) {
  const w=canvas.clientWidth,h=canvas.clientHeight
  const board=state.phase==='board'
  const rect=selector=>document.querySelector(selector)?.getBoundingClientRect()
  const header=rect('#party header')
  const top=Math.max(header?.bottom||0,rect(board?'#path':'#team')?.bottom||0)+6
  let bottom=h
  for(const selector of board?['#routes']:['#scores','#duo','#action','#alt','#moveHint']){
    const box=rect(selector)
    if(box?.height)bottom=Math.min(bottom,box.top-8)
  }
  const height=Math.max(100,bottom-top)
  const lanes=laneGames.has(id)
  const family=familyFor(id)
  const partners=!board&&family==='partners'
  const squads=!board&&family==='squads'
  const teams=partners?state.event.teams.length:0
  const singleColumn=teams===2&&height>w
  const singleRow=teams>=3&&w/height>(teams===3?2.3:2.55)
  // A steeper view separates distant players in portrait. Lanes are mostly
  // viewed face-on so balloons, lights and jump height are easy to read.
  const minPitch=(partners||squads) ? .76 : .65
  const pitch=board?.74:id==='maze'?.95:lanes?.71:Math.max(minPitch,Math.min(.88,.55+.31*height/w))
  const lift=Math.sqrt(1-pitch*pitch)
  if(camera.position.y!==30*pitch){
    camera.position.set(0,30*pitch,30*lift)
    camera.lookAt(0,0,0)
  }
  let sx=1,sz=1
  let span,north,south
  if(board){
    sx=Math.min(1.45,Math.max(1,.64*w/height))
    sz=Math.min(1.78,Math.max(1,1.42*height/w))
    span=24.45*sx
    north=5.12*sz+1.68
    south=6.11*sz+.94
  }else if(id==='maze'){
    // A square overhead view keeps all nine rows of corridors in reach.
    span=10
    north=south=5
  }else if(partners){
    // Fit the workbenches to the free space between HUD and controls.
    const extent=singleRow||teams===2&&!singleColumn?2.62:5.25
    span=singleColumn?5.75:singleRow?5.3*teams+.4:11
    north=extent*pitch+lift*1.1
    south=extent*pitch+.5
  }else if(squads){
    // Both local pilots share one vehicle. Keep their action area full size
    // even when the other squads would otherwise need a second row.
    span=7.5
    north=3.4*pitch+1.4*lift
    south=3.4*pitch+.4
  }else if(lanes){
    // Only the decorative rim may extend under the HUD on the lane stages.
    span=id==='signals'?12.45:id==='balloon'||id==='runner'?10.7:11.9
    north=id==='signals'?4.16:4.72
    south=id==='runner'?4.15:id==='balloon'?2.85:3.54
    if(id==='latch'&&state.local)south=3.99
    if(labelsBelow.has(id))south=4.27
  }else{
    const shrinking=id==='suds'||id==='lodestone'
    const r=shrinking?Math.max(3.4,state.radius):id==='molt'?5.6:
      family==='instinct'||family==='finals'?5.5:state.radius
    span=r*2+1.14
    north=(r-.44)*pitch+lift*(id==='laser'?3.65:2.22)
    south=r*pitch+.62
  }
  const headroom=board||lanes?6:17
  const unit=Math.min(w/span,(height-headroom)/(north+south))
  const view=h/unit,width=w/unit
  const ceiling=(north-south+(height+headroom)/unit)/2
  const cameraTop=top/unit+ceiling
  if(camera.right!==width/2||camera.top!==cameraTop||camera.bottom!==cameraTop-view){
    camera.left=-width/2
    camera.right=width/2
    camera.top=cameraTop
    camera.bottom=cameraTop-view
    camera.updateProjectionMatrix()
  }
  return {width,view,unit,ceiling,floor:ceiling-height/unit,pitch,lift,sx,sz,singleColumn,singleRow,labels:[],pilots:[]}
}

// The point of each label starts just above its pilot or destination. Keep
// text readable at phone sizes and separate P1/P2 when they share a tile.
function placeLabel(frame,m,x,y,z,w,h,feet,players=[],preferBelow=false) {
  const {width,sx,sz,ceiling,pitch,lift,labels}=frame
  const limit=(width-w)/2
  const anchor=Math.max(-limit,Math.min(limit,x*sx))
  const above=y*lift-z*sz*pitch+h/2
  const below=feet===undefined?-Infinity:feet*lift-z*sz*pitch-.63-h/2
  // When two rows overlap, put the pointer below the front pilot so the
  // other face stays visible. Check the HUD and any existing route signs.
  const blocked=level=>labels.some(o=>Math.abs(level-o.level)<(h+o.h)/2 && Math.abs(anchor-o.center)<(w+o.w)/2)
    ||players.some(p=>!p.out&&!p.hidden&&Math.abs(anchor-p.x)<w/2+.38&&Math.abs(level-((p.y+1)*lift-p.z*pitch))<.51+h/2)
  const flip=below-h/2>=frame.floor && (preferBelow || above-h/2>ceiling || blocked(above)&&!blocked(below))
  m.material.map=flip?m.userData.below:m.userData.above
  const level=flip?below:Math.min(ceiling-h/2,above)
  const neighbors=labels.filter(o=>Math.abs(level-o.level)<(h+o.h)/2)
  const candidates=[anchor]
  for(const o of neighbors)candidates.push(o.center-(w+o.w)/2,o.center+(w+o.w)/2)
  const center=candidates.sort((a,b)=>Math.abs(a-anchor)-Math.abs(b-anchor))
    .find(v=>Math.abs(v)<=limit && neighbors.every(o=>Math.abs(v-o.center)>=(w+o.w)/2-.001))??anchor
  labels.push({center,level,w,h})
  m.position.set(center/sx,(level+z*sz*pitch)/lift,z)
  m.scale.set(w/sx,h,1)
}

// Only one event is active per canvas. Clones share pieces within an event,
// while the pilot rigs, sprite geometry and kit materials outlive every round.
function releaseEvent(container) {
  container.removeFromParent()
  const resources=new Set()
  container.traverse(node=>{
    if(node.isMesh)resources.add(node.geometry)
    const m=node.material
    if(!m||m===satin||m===glow)return
    resources.add(m)
    if(m.map)resources.add(m.map)
    if(node.userData.above)resources.add(node.userData.above)
    if(node.userData.below)resources.add(node.userData.below)
  })
  for(const resource of resources)resource.dispose()
}

// Two keepers can cover the same spot. Separate their models and gloves
// without moving either hit test or changing anyone else's view.
function courtOffset(state,i) {
  if(!state.local||i>1)return 0
  const [a,b]=state.players
  const overlap=Math.max(0,.84-Math.abs(a.x-b.x))*Math.max(0,1-Math.abs(a.z-b.z))
  return overlap*(a.x>b.x?.5:-.5)*(i?-1:1)
}

// Stand beside the ball and catch up as it slows. Label collision checks
// use these same positions, so the labels follow the golfers, not the shots.
function golfer(p,right) {
  let x=p.x+(right?.81:-.81),z=p.z+.52
  if(p.shot){
    const lag=.6*(1-p.shot.t)
    x+=(p.shot.x-p.x)*lag
    z+=(p.shot.z-p.z)*lag
  }
  return {x,y:p.y,z}
}

export function drawWorld(canvas,state,localIndex=0) {
  const w=canvas.width,h=canvas.height
  if (!w||!h||!canvas.clientWidth||!canvas.clientHeight) return
  if (!worlds.has(canvas)) worlds.set(canvas,initialize(canvas))
  const world=worlds.get(canvas)
  const {scene,field,camera,renderer,stage,players,stars,beam,pointers,backdrop}=world
  const count=state.players.length
  // Keep a whole pilot, including their FX and shadow, in one visibility group.
  while(players.length<count){
    const rig=group(field)
    players.push({rig,...astronaut(rig,players.length)})
  }
  const onBoard=state.phase==="board"
  if (onBoard && !world.map) world.map=boardScene(scene)
  if (world.map) world.map.root.visible=onBoard
  field.visible=!onBoard
  const id=state.id||games[state.round].id
  const counting=!onBoard&&id==='nap'&&state.event.phase==='play'
  const t=counting?0:performance.now()/1000
  const frame=framePlayfield(canvas,camera,state,id)
  world.pointerX=world.pointerZ=0
  const {width,view,unit}=frame
  renderer.getSize(viewport)
  if (viewport.x!==w || viewport.y!==h) renderer.setSize(w,h,false)
  backdrop(width,view,t,counting)
  if(onBoard){
    if(world.event){
      releaseEvent(world.event.container)
      world.event=null
    }
    world.map.animate(state,t,localIndex,players,frame)
    renderer.render(scene,camera)
    return
  }
  for(const {rig,shadow} of players){
    if(rig.parent!==field)field.add(rig)
    shadow.material.color.setHex(0x101634)
    shadow.material.opacity=.35
  }
  const key=id+':'+count
  if(world.event?.key!==key){
    if(world.event)releaseEvent(world.event.container)
    const container=group(field)
    world.event={key,container,animate:missionProps(container,id,count)}
  }
  world.event.animate(state,t,localIndex,frame)
  // Map a rearranged workbench back to the pilot's simulation coordinates.
  world.pointerX=frame.pointer?.x??0
  world.pointerZ=frame.pointer?.z??0
  // Point at the current terrace instead of the plane through the quarry's center.
  if(id==='quarry')world.pointerZ=(frame.pilots[localIndex]?.y??0)*frame.lift/frame.pitch
  const track=id==='glacier'||id==='sentry'
  stage.visible=!track&&id!=='lifeline'&&id!=='keel'&&!customStages.has(familyFor(id))
  stage.scale.set(state.radius/6,1,state.radius/6)
  const tint=id==='signals'?(state.green?0x9affbc:0xff7391):arenaColors[id]
  stage.children[0].material.color.setHex(tint||0xffffff)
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
  const inLane=laneGames.has(id)
  // Keep the sleds inside their lanes and their markers above the raised track.
  const sleds=id==='boost'
  const crowded=sharedTargets.has(id)
  // Moving platforms and vehicles can pose a pilot without changing hit tests.
  const positions=id==='putt'?state.players.map((p,i)=>golfer(p,state.local&&i===1)):
    frame.pilots.length?state.players.map((p,i)=>frame.pilots[i]??p):state.players
  // Keep close partners in depth order. A label between their rows can
  // otherwise look as if it belongs to the other pilot.
  const [first,second]=positions
  const pair=(track||id==='putt')&&state.local&&Math.abs(first.x-second.x)<1.5
  const baseScale=sleds?(count>6?.52:count>4?.62:.78):inLane?Math.min(1,laneWidth(count)*.69):count>6?.89:1
  const floor=sleds?.09:id==='maze'?.035:0
  const tilt=id==='keel'?state.event.tilt:0
  players.forEach(({rig,root,body,head,limbs,badge,shadow,fx},i)=>{
    const p=state.players[i]
    const pose=frame.pilots[i]
    rig.visible=!!p && !counting && !pose?.hidden && !(id==='tempest'&&p.out || id==='maze'&&p.found)
    if(!rig.visible)return
    const local=state.local?i<2:i===localIndex
    let scale=baseScale
    if(pose?.scale!==undefined)scale=pose.scale
    else if(id==='maze')scale=local?.55:.43
    else if(track)scale=(count>6?.64:.8)*(local?1:.85)
    else if(crowded)scale=local?.75:.55
    const footprint=sleds||crowded||pose?scale:1
    root.scale.setScalar(scale)
    badge.visible=!!p.badge
    fx(p,t,id,pose)
    const rolling=id==='putt'&&p.shot
    const run=rolling?Math.min(1,p.shot.length):Math.min(1,Math.hypot(p.vx,p.vz)/3)
    const wave=Math.sin(t*16+i)*run
    let {x:feetX,y:feetY,z:feetZ}=positions[i]
    const ground=pose?.ground??(pose||id==='keel'?feetY:floor)
    const jump=Math.max(0,feetY-ground)
    if(id==='keeper'||id==='volley')feetX+=courtOffset(state,i)
    // Prioritize local pilots in a crowd by moving the model toward the
    // orthographic camera. Its screen position stays anchored to its feet.
    const depth=crowded&&local?2:0
    root.position.set(feetX,feetY+depth*frame.pitch,feetZ+depth*frame.lift)
    root.rotation.y=Math.sin(p.angle)*.84
    body.position.y=.025*Math.sin(t*5+i)+Math.abs(wave)*.111
    body.rotation.z=p.out?t*12:p.stun?.22*Math.sin(t*47):wave*.056
    body.rotation.x=p.dash?.38:0
    head.rotation.x=id==='maze'?-.92:-.49
    head.rotation.z=Math.sin(t*3+i)*.065
    for(const {arm,leg,s} of limbs) {
      arm.rotation.x=s*wave*1.32
      arm.rotation.z=s*(jump>.1||p.out?2.45:p.stun?1.55:.2)
      leg.rotation.x=-s*(jump>.2?.805:wave*.95)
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
    shadow.position.set(feetX,ground+.024,feetZ)
    shadow.rotation.set(-Math.PI/2,0,tilt,'ZXY')
    shadow.scale.setScalar(footprint*Math.max(.47,1-jump*.22))
    if (local) {
      const {marker,beacon}=pointers[state.local?i+1:0]
      beacon.visible=!p.out
      beacon.position.set(feetX,ground,feetZ)
      beacon.rotation.z=tilt
      beacon.scale.set(footprint,1,footprint)
      marker.visible=!p.out && !pose?.noMarker && !(id==='maze'&&state.phase==='play')
      const size=Math.max(21/unit,Math.min(.87,46/unit))
      let y=feetY+2.12*scale, z=feetZ-.18
      if(id==='balloon'){
        z=p.z-1.19*laneWidth(count)/2
        y=3.61+1.94*(1-Math.exp(-p.score*.056))
      }
      if(id==='motor')y+=.262
      const below=labelsBelow.has(id)||pair&&i===(first.z>second.z?0:1)
      const feet=below||!inLane&&!pair?feetY:undefined
      if(marker.visible)placeLabel(frame,marker,feetX,y,z,size*(state.local?1.52:1.86),size,
        feet,positions,below)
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

  const skyObjects=group(camera)
  const dust=build(skyObjects,({add})=>{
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

  const planet=build(skyObjects,({ball,ring})=>{
    ball(0xff745a,0,0,0,1)
    ball(0xffb45b,0,.2,0,1.005,.163,1.005)
    ball(0xffc47a,0,-.36,0,.941,.083,.941)
    ball(0xffd889,0,.61,0,.804,.065,.804)
    ring(0xffcf81,0,0,0,1.48,.11)
    ring(0xffe3a2,0,0,0,1.74,.032)
    ball(0xffcd96,1.7,0,.55,.165)
  })
  const moon=build(skyObjects,({ball})=>{
    ball(0x89beff,0,0,0,1)
    for (const [x,y,r] of [[.31,.4,.25],[-.47,.12,.26],[.13,-.46,.17],[.69,-.13,.12],[-.26,-.38,.08]]) {
      ball(0x5c81cf,x,y,Math.sqrt(1-x*x-y*y)-r*.49,r,r,r*.73)
    }
  })
  const rocket=build(skyObjects,({box,ball})=>{
    ball(0xf1fcff,0,0,0,.442,.91,.442)
    ball(0xff6858,0,.555,0,.367,.52,.367)
    ball(0x18325b,0,.048,.353,.235,.235,.14)
    ball(0x5bdffa,0,.048,.395,.191,.191,.14)
    box(0x17315e,0,-.77,0,.61,.24,.59)
    for(const side of [-1,1])ball(0xff584d,side*.396,-.505,0,.14,.422,.149,.317*side)
    ball(0xffaa31,0,-1.176,0,.226,.499,.226)
    ball(0xffea8a,0,-1,.164,.153,.261,.153)
  })
  const rocks=build(skyObjects,({add})=>{
    const gem=new T.DodecahedronGeometry(.32)
    for(const [x,y,s] of [[0,0,2],[.85,1,.7],[1.28,.32,1.2],[-.9,-.8,.53]])
      add(gem,0x988dd4,x,y,0,s,s,s,x,y,s)
  })
  return (w,h,t,counting)=>{
    // During the silent count even a drifting moon would give the time away.
    skyObjects.visible=!counting
    if(counting)return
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
  let last=0,start=-1,game
  return (p,t,id,{x,y,z}=p)=>{
    if(game!==id||!p.score){
      game=id
      last=0
      start=-1
    }
    trail.visible=!!p.dash
    trail.position.set(x,y,z)
    trail.rotation.y=p.angle
    shield.visible=!!p.shield && (id==='bumper'||id==='tag') && !p.out
    shield.position.set(x,0,z)
    // Raceway scores every meter. Its thrusters already signal each boost.
    if(id!=='boost' && p.score>last) {
      start=t
      burst.position.set(x,y+.7,z)
    }
    last=p.score
    burst.visible=t-start<.36
    if(burst.visible){
      burst.scale.setScalar(.55+2.62*(t-start))
      burst.rotation.y=t*2
      burst.position.y=y+.72+2*(t-start)
    }
  }
}

// Four raised land masses sit on a shared ocean. Coastlines use the same
// coordinates as the party route, leaving water for the bridges to cross.
function landscape(root) {
  const sea=0x2584c7
  const rock=new T.DodecahedronGeometry(1)
  const cone=new T.ConeGeometry(1,1,7)
  build(root,({ball,add,box,disk,ring})=>{
    ball(0x193569,0,-2.03,0,11.75,1.69,8.2)
    ball(0x2ca8f3,0,-1.22,0,11.82,.821,8.23)
    add(new T.SphereGeometry(1,56,24),sea,0,-1.02,0,11.91,.84,8.27)
    disk(0x1a437c,0,-.214,.814,1.854,.486)
    disk(0x29729a,0,.016,.814,1.83,.076)
    ring(0x73fffb,0,.078,.814,1.667,.062)
    ring(0x94b8e6,0,.082,.814,1.177,.036)
    function island(points,height,wall,lip,turf) {
      const outline=new T.Shape()
      points.forEach(([x,z],i)=>outline[i?'lineTo':'moveTo'](x,-z))
      outline.closePath()
      function slab(y,h,tone,bevel) {
        const geometry=new T.ExtrudeGeometry(outline,{depth:h,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2})
        add(geometry,tone,0,y,0,1,1,1,-Math.PI/2)
      }
      slab(-1.68,1.26+height,wall,.182)
      slab(height-.435,.139,lip,.187)
      slab(height-.302,.133,turf,.112)
    }
    island([[-10.28,2.86],[-9.93,.1],[-8.38,-.97],[-6.76,-.31],[-5.5,1.11],[-3.33,1.67],[-1.67,3.08],[-1.97,6.14],[-4.46,7.04],[-7.11,6.27],[-9.33,5]],-.084,0x6c4065,0xd5ae62,0x44b476)
    island([[-10.36,-2.27],[-9,-5.27],[-6.5,-6.73],[-3.68,-6.56],[-1.36,-5.61],[-1.71,-2.63],[-4.53,-1.19],[-7.01,-.76]],.24,0x403992,0x519fd8,0x9deaf0)
    island([[.34,-5.28],[3.13,-6.9],[6.6,-6.49],[9.54,-4.66],[10.49,-1.42],[8.69,-.53],[4.56,-.64],[2.55,-.72],[.34,-2.19]],.235,0x753555,0xde5636,0xff9d4e)
    island([[2.32,1.95],[5.63,1.51],[8.35,.056],[10.28,1.29],[10.23,3.49],[7.71,6.11],[5.48,7.11],[2.4,6.53],[1.06,4.03]],.03,0x582768,0x8853ce,0xdc8adc)
    for(let j=0;j<48;j++){
      const a=j*tau/48, r=.24+.3*(1+Math.sin(107*j))*.5
      add(rock,j%2?0x526599:0x6b71b5,11.3*Math.cos(a),-1.21,7.7*Math.sin(a),r,.9*r,r,a,j)
    }
    // Surf, palm grove and flowers.
    for(const [x,z,size] of [[-10.09,1.2,1],[-7.47,3.55,.94],[-6.63,4.04,.74],[-4.64,4.52,.62],[-3.04,5.92,.73],[-7.53,.56,.77]]){
      box(0x814352,x,.47*size,z,.194,1.35*size,.201)
      for(let j=0;j<6;j++){
        const a=j*tau/6
        add(sphere,j%2?0x4ed45b:0xaeea42,x+.34*size*Math.sin(a),1.12*size,z+.34*size*Math.cos(a),.195*size,.134,.561*size,.27,a)
      }
      ball(0xfb7043,x,1.14*size,z,.215)
    }
    // Ice peaks and evergreens.
    for(const [x,z,h] of [[-8.89,-3.82,.97],[-6.66,-3.9,2.25],[-5.36,-3.93,1.53],[-4.77,-6.16,1.12],[-2.41,-5.87,1.8]]){
      add(cone,0x5769bc,x,h*.48,z,h*.425,h,h*.425)
      add(cone,white,x,h*.879,z,h*.206,h*.487,h*.206)
    }
    for(const [x,z] of [[-9.87,-1.38],[-8,-2.5],[-3.62,-3.57],[-3.24,-2.78],[-5.54,-1.42]]){
      for(let k=0;k<3;k++)add(cone,k===2?white:0x157d93,x,.45+k*.326,z,.44-k*.088,.955,.44-k*.088)
    }
    // A hot crater with a yellow inner lip.
    add(new T.CylinderGeometry(.63,1.5,1.87,9),0x863849,5.48,1.03,-3.62,1,1,1)
    disk(0xff301d,5.48,1.96,-3.62,.663,.1)
    ring(0xffce22,5.48,2.062,-3.62,.563,.102)
    for(const [x,z] of [[1.49,-3],[2.37,-5.78],[8.87,-3.58],[7.36,-2.28],[4.33,-6.17],[3.29,-3.96]]){
      add(rock,0xf95228,x,.395,z,.367,.594,.497)
      add(rock,0xf9d64d,x+.24,.516,z,.161,.567,.224,0,0,-.31)
    }
    // Giant candy mushrooms and violet geodes.
    for(const [x,z,r] of [[8.25,3.46,.74],[7.51,3.04,.427],[5.13,4.153,.66],[2.68,4.17,.461],[6.01,5.08,.35],[9.44,1.56,.385]]){
      disk(0xffefd5,x,r*.57,z,r*.31,r*1.31)
      ball(0xd92997,x,r*1.25,z,r,.62*r,r)
      ball(white,x-.17*r,r*1.761,z+.26*r,.199*r)
      ball(white,x+.388*r,r*1.647,z-.293*r,.174*r)
    }
    for(let j=0;j<16;j++){
      const a=j*127.773
      const x=1.51*Math.cos(a), z=2.27*Math.sin(a)+.576
      box(0x89e3f6,x,-.437,z,.251+.17*Math.sin(a),.073,.087)
    }
  })
}

const tileColors={switch:0x4efae7,battle:0xe73d4c,theft:0x7133bc,cache:0x018057,plain:0x3eb4ff, start:0xf5fcff, fork:0xfaf5ba, game:0xf849b0, energy:0xffbd18, boost:0x28ec72, setback:0xfd4747}
const routeColors=[0x25def4,0xff5942]

function roads(root){
  const gateArrows=[]
  const star=starGeometry()
  const bolt=new T.Shape()
  bolt.moveTo(.19,.51)
  for(const [x,y] of [[-.087,.09],[.286,.09],[-.186,-.476],[-.03,-.072],[-.312,-.072]])bolt.lineTo(x,y)
  bolt.closePath()
  const power=new T.ExtrudeGeometry(bolt,{depth:.064,bevelSize:.018,bevelThickness:.017,bevelSegments:1})
  const chip=new T.CylinderGeometry(1,1,1,28)
  const arrow=new T.ConeGeometry(.172,.315,3)
  build(root,({add,box,ball})=>{
    for(const n of nodes){
      const {x,y,z,type}=n
      n.next.forEach((j,k)=>{
        const end=nodes[j],dx=end.x-x,dz=end.z-z,dy=end.y-y
        const len=Math.hypot(dx,dz,dy), angle=Math.atan2(dx,dz)
        const pitch=-Math.asin(dy/len)
        const paint=type==='fork'?routeColors[k]:0xffde92
        const bridge=Math.abs(dx)>2.28||Math.abs(x)<1.66||Math.abs(z)<.91
        box(0x553051,x+dx/2,y+dy/2-.181,z+dz/2,1.083,.231,len,pitch,angle)
        box(bridge?0xc1784b:paint,x+dx/2,y+dy/2-.071,z+dz/2,.895,.122,len,pitch,angle)
        if(bridge)for(let m=-2;m<=2;m++){
          const f=.5+m*.102
          box(0xf8aa5b,x+dx*f,y+dy*f+.014,z+dz*f,1.04,.076,.176,pitch,angle)
        }
        const direction=add=>add(arrow,0x5e3b61,x+dx*.51,y+dy*.51+.088,z+dz*.51,1,1,.32,Math.PI/2,angle)
        const gate=gates.indexOf(nodes.indexOf(n))
        if(gate<0)direction(add)
        else gateArrows[gate]=build(root,({add})=>direction(add))
      })
      const pad=(color,h,r,d)=>add(chip,color,x,y+h,z,r,d,r)
      pad(0x233358,-.148,.879,.467)
      pad(white,.095,.792,.102)
      pad(tileColors[type],.177,.697,.104)
      const top=y+.259
      if(type==='game')add(star,0xffdf42,x,top,z,1.118,1.118,.55,-Math.PI/2)
      if(type==='energy')add(power,0x742f05,x,top,z,1.04,1.04,1,-Math.PI/2)
      if(type==='plain')ball(white,x,top,z,.144,.045,.144)
      if(type==='switch') {
        box(dark,x,top,z-.125,.16,.09,.54)
        ball(dark,x,top,z+.32,.12)
      }
      if(type==='battle')for(const dir of [-1,1]){
        box(white,x+.201*dir,top,z,.184,.09,.884,0,-.3)
      }
      if(type==='cache') {
        box(white,x,top,z,.81,.083,.677)
        box(0xf13364,x,top+.06,z,.124,.056,.701)
        box(0xf13364,x,top+.06,z,.806,.056,.113)
      }
      if(type==='theft')for(const dir of [-1,1]) {
        box(white,x+dir*.196,top,z,.263,.08,.426,0,-dir*.47)
      }
      if(type==='fork')for(const side of [-1,1]) {
        box(0x28395c,x+side*.133,top,z-.097,.125,.077,.404,0,-side*.863)
        box(0x28395c,x,top,z+.151,.146,.077,.373)
      }
      if(type==='setback')for(const a of [-.78,.78])box(white,x,top,z,.188,.076,.864,0,a)
      if(type==='boost')for(const f of [-.186,.186])for(const side of [-1,1]){
        box(0x104951,x+side*.163,top,z+f,.43,.091,.149,0,-side*.524)
      }
    }
  })
  return s=>gateArrows.forEach((arrow,i)=>{arrow.visible=i!==s.circuit.sun})
}

function rocketPad(root){
  const {x,y,z}=nodes[0]
  const launch=group(root,x,y,z)
  build(launch,({disk,ring,box})=>{
    disk(0x202b5e,0,-.484,0,1.41,.915)
    disk(0x92a9d8,0,-.043,0,1.373,.161)
    ring(0xfdf3bf,0,.045,0,1.16,.053)
    for(const s of [-1,1]){
      box(0x274055,s*.838,.74,-.29,.214,1.51,.223)
      box(0xff7332,s*.838,1.5,-.29,.294,.179,.266)
    }
  })
  const rocket=build(launch,({ball,box,disk})=>{
    ball(white,0,0,0,.613,1.31,.613)
    ball(0xff4739,0,.82,0,.512,.86,.512)
    ball(dark,0,.138,.504,.361,.356,.205)
    ball(0x2fd9f6,0,.142,.579,.278,.29,.171)
    ball(white,-.101,.264,.726,.083)
    disk(0x18305d,0,-1,0,.506,.258)
    for(const s of [-1,1])ball(0xf43138,s*.555,-.63,.055,.218,.574,.216,s*.384)
  })
  const flame=build(launch,({ball})=>{
    ball(0xff6a24,0,0,0,.269,.756,.269)
    ball(0xffdf36,0,.04,.195,.169,.562,.134)
  },glow)
  rocket.rotation.x=-.26
  return (s,t)=>{
    rocket.position.y=1.58+.089*Math.sin(t*4)
    flame.position.set(0,.37,.295)
    flame.scale.y=.48+.24*Math.abs(Math.sin(t*14))
  }
}

function dieModel(root){
  const body=group(root)
  const patterns=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
  build(body,({box,ball})=>{
    box(white,0,0,0,1,1,1)
    const faces=[[0,0,1],[1,0,0],[0,1,0],[0,-1,0],[-1,0,0],[0,0,-1]]
    faces.forEach(([x,y,z],j)=>{
      for(const d of patterns[j+1]){
        const u=(d%3-1)*.257,v=(Math.floor(d/3)-1)*.257
        ball(j?dark:0xf93b47,x?x*.496:u,y?y*.496:v,z?z*.496:x?u:v,.078)
      }
    })
  })
  const angles=[[0,0],[0,0],[0,-Math.PI/2],[Math.PI/2,0],[-Math.PI/2,0],[0,Math.PI/2],[0,Math.PI]]
  const dock=group(root)
  const pivot=group(dock,0,1,0)
  pivot.rotation.x=-.83
  pivot.add(body)
  let last=0,began=0
  return (die,t,visible,offset=0)=>{
    if(die!==last){began=t;last=die}
    const age=t-began,spin=die?Math.max(0,1-age/.39):1
    pivot.visible=visible
    const [a,b]=angles[die||1]
    body.rotation.set(a+(die?spin*spin*tau:t*3.6),b+(die?spin*tau:t*5.1),.144)
    dock.scale.set(1/root.scale.x,1,1/root.scale.z)
    body.scale.setScalar((offset?1.403:1.897)+.186*spin)
    pivot.position.set(offset,1.299+.29*spin,1.175*root.scale.z)
  }
}

function mistLayer(root){
  // Soft overlapping wisps feather into a single haze across unknown spaces.
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const c=canvas.getContext('2d')
  function wisp(x,y,r,tone){
    const shade=c.createRadialGradient(x,y,0,x,y,r)
    shade.addColorStop(0,tone)
    shade.addColorStop(.39,tone)
    shade.addColorStop(1,tone.slice(0,7)+'00')
    c.fillStyle=shade
    c.fillRect(0,0,128,128)
  }
  wisp(64,65,64,'#293367f9')
  wisp(61,60,52,'#434984ea')
  wisp(74,53,42,'#5963b1bc')
  wisp(52,50,33,'#8496da81')
  wisp(83,63,31,'#757cd4a4')
  c.strokeStyle='#d3eeff87'
  c.lineWidth=2.6
  c.lineCap='round'
  c.beginPath()
  for(let j=0;j<48;j++){
    const a=j*.149, r=1+j*.233
    c.lineTo(64+r*Math.cos(a),62+r*Math.sin(a))
  }
  c.stroke()
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const clouds=nodes.map(n=>{
    const m=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false}))
    m.position.set(n.x,n.y+.26,n.z)
    m.renderOrder=3
    root.add(m)
    return m
  })
  return (s,t)=>clouds.forEach((m,i)=>{
    const target=s.board.seen[i]?0:.19
    const a=Math.min(.19,m.material.opacity+(target-m.material.opacity)*.23)
    m.visible=a>.021
    m.material.opacity=a
    m.scale.set(4.22,3.54*root.scale.z,1)
    m.position.x=nodes[i].x+.063*Math.sin(t+i*5)
  })
}

function navigation(root,slot=0){
  const labels=['A','B'].map((text,i)=>{
    const bg=i?'#bc351b':'#00667f'
    const tag=marker(root,text,bg)
    const route=slot?marker(root,String(8+i),bg):tag
    const ring=build(root,({ring})=>ring(routeColors[i],0,0,0,.963,.108),glow)
    return {tag,route,ring}
  })
  const arrow=build(root,({box})=>{
    for(const s of [-1,1])box(white,s*.201,0,0,.554,.123,.208,0,s*.616)
  },glow.clone())
  const paths=labels.map(()=>[arrow.clone(),arrow.clone()])
  paths.flat().forEach(m=>{m.material=glow.clone();root.add(m)})
  return (s,seat,t,frame)=>{
    const b=s.board, here=nodes[s.players[seat].node]
    const fork=b.stage==='fork' && here.type==='fork' && b.remaining[seat]>0
    const sharedFork=slot && here===nodes[s.players[0].node] && b.remaining[0]>0
    const show=b.stage==='drop'||fork
    labels.forEach(({tag,route,ring},j)=>{
      const target=nodes[fork?forecast(s,s.players[seat].node,j,b.remaining[seat],seat).path.at(-1):drops[j]]
      tag.visible=show
      if(slot){tag.visible=false;route.visible=fork}
      ring.visible=show && !(sharedFork && b.remaining[0]===b.remaining[seat])
      const sign=fork?route:tag
      const size=Math.max(21/frame.unit,1.15)
      const height=target===nodes[s.circuit.core]?2.97:.45
      if(sign.visible)placeLabel(frame,sign,target.x,target.y+height,target.z-.63,1.36*size,size)
      ring.position.set(target.x,target.y+.29,target.z)
      ring.scale.setScalar(1+.091*Math.sin(t*6))
    })
    function point(m,n,end,f,color){
      const x=end.x-n.x,z=end.z-n.z
      const lift=gateOpen(s,nodes.indexOf(n))?1.72:.39
      m.position.set(n.x+x*f,n.y+(end.y-n.y)*f+lift,n.z+z*f)
      m.rotation.y=Math.atan2(x,z)
      m.material.color.setHex(color)
    }
    arrow.visible=!show && b.stage!=='fork'
    if(arrow.visible)point(arrow,here,nodes[exit(s,s.players[seat].node)],.53+.075*Math.sin(t*7),white)
    paths.forEach((pair,j)=>{
      let n=fork?here:nodes[drops[j]]
      for(const m of pair){
        m.visible=show && !sharedFork && !gateOpen(s,nodes.indexOf(n))
        const end=nodes[exit(s,nodes.indexOf(n),n.type==='fork'?j:0)]
        m.scale.setScalar(1.28+.173*Math.sin(t*7))
        point(m,n,end,.5+.11*Math.sin(t*6),routeColors[j])
        n=end
      }
    })
  }
}

function boardScene(scene){
  const root=group(scene)
  landscape(root)
  const directions=roads(root)
  const rocket=rocketPad(root)
  const mist=mistLayer(root)
  const beacons=landmarks(root,{build,group,glow})
  const die=dieModel(root)
  const guide=navigation(root)
  const second=group(root)
  const secondGuide=navigation(second,1)
  const secondDie=dieModel(root)
  const label=['YOU','P1','P2'].map((name,i)=>marker(root,name,['#142043','#065c80','#af331c'][i]))
  return {root,animate(s,t,seat,players,frame){
    const b=s.board
    root.scale.set(frame.sx,1,frame.sz)
    rocket(s,t)
    mist(s,t)
    directions(s)
    beacons(s,t)
    const rolling=b.stage==='roll'||b.stage==='move'
    die(b.die[seat],t,rolling,s.local?-.837:0)
    secondDie(b.die[1],t,rolling&&s.local,.837)
    guide(s,seat,t,frame)
    second.visible=!!s.local && b.stage==='fork' && b.remaining[1]>0 && nodes[s.players[1].node].type==='fork'
    if(second.visible)secondGuide(s,1,t,frame)
    for(const m of label)m.visible=false
    const positions=s.players.map(p=>p.node)
    players.forEach(({rig,root:pawn,body,limbs,head,shadow,badge},i)=>{
      const p=s.players[i]
      const local=s.local?i<2:i===seat
      const waiting=b.stage==='drop'&&b.votes[i]<0
      rig.visible=!!p&&(!waiting||local)
      if(!rig.visible)return
      if(rig.parent!==root)root.add(rig)
      for(const child of rig.children)child.visible=child===shadow||child===pawn
      const moving=b.stage==='move'||b.stage==='land'
      const from=moving?b.from[i]:p.node, to=moving?b.to[i]:p.node
      const a=nodes[from],n=nodes[to]
      const f=moving&&to!==from?b.progress[i]:0
      const jump=Math.sin(f*Math.PI)
      // Ease out of a shared space and fan into the new group at landing.
      const spread=(positions,index)=>{
        let rank=0,total=0
        positions.forEach((spot,j)=>{
          if(spot!==index)return
          if(j<i)rank++
          total++
        })
        if(!total)return [0,0,.922]
        const angle=tau*rank/total
        const offset=total===1?0:Math.min(1.18,.374+.11*total)
        return [offset*Math.cos(angle),offset*Math.sin(angle),total>4?.598:total>1?.751:.922]
      }
      const old=spread(moving?b.from:positions,from), next=moving?spread(b.to,to):old
      const dx=(1-f)*old[0]+f*next[0], dz=(1-f)*old[1]+f*next[1]
      const launchOffset=(from===0?1-f:0)+(to===0?f:0)
      const x=waiting?(s.local?(i?.704:-.704):0):a.x+(n.x-a.x)*f+dx
      const z=waiting?.814:a.z+(n.z-a.z)*f+dz+1.223*launchOffset
      const y=waiting?.145:a.y+(n.y-a.y)*f+.339
      const scale=(waiting?1.027:old[2]*(1-f)+next[2]*f)*Math.min(1.24,Math.max(1,18/frame.unit))
      pawn.position.set(x,y+jump*(b.stage==='land'?2.8:.672),z)
      pawn.rotation.y=Math.atan2(n.x-a.x,Math.abs(n.z-a.z)+.6)*.48
      pawn.scale.set(scale/root.scale.x,scale,scale/root.scale.z)
      body.position.y=.05*Math.sin(4*t+i)
      body.rotation.set(0,0,.135*jump)
      head.rotation.x=-.49
      head.rotation.z=.075*Math.cos(4*t+i)
      badge.visible=!!p.badge
      for(const {arm,leg,s} of limbs){
        arm.rotation.set(0,0,s*(.365+1.7*jump))
        leg.rotation.x=s*jump
      }
      shadow.position.set(x,y-.039,z)
      shadow.rotation.z=0
      shadow.material.color.setHex(hue[i])
      shadow.material.opacity=.89
      shadow.scale.setScalar(scale*1.241)
      if(local){
        const m=label[s.local?i+1:0]
        m.visible=true
        const size=Math.max(21/frame.unit,1.15)
        placeLabel(frame,m,x,pawn.position.y+scale*2.15,z-.17,size*(s.local?1.52:1.86),size,pawn.position.y)
      }
    })
  }}
}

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
    const halo=build(root,({ring})=>ring(0xff5233,0,.079,0,1.6,.063),glow)
    return (s,t,seat,frame)=>{
      const p=s.players[s.it]
      halo.position.set(p.x,0,p.z)
      const taggedLocal=s.local?s.it<2:seat===s.it
      const size=Math.max(21/frame.unit,.81)
      const offset=taggedLocal?size*(p.x>0?-1.58:1.58):0
      placeLabel(frame,it,p.x+offset,2.12,p.z-.18,1.31*size,size,p.y,s.players)
    }
  }
  if(id==='motor'||id==='draw')return course(root,id,seats)
  const props=challengeProps[familyFor(id)]??extraProps
  return props(root,id,seats,{T,build,group,marker,placeLabel,courtOffset,hue,dark,white,glow,tau})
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
  // Gates and pencil points can already have a rival on them. Show the
  // scoring radius outside their silhouette, even on an eight-pilot grid.
  const targets=[0,1].map(()=>{
    const target=group(root)
    const radius=goalRadius(id)
    build(target,({ring})=>ring(dark,0,.089,0,radius,.143),glow)
    const edge=build(target,({ring,add})=>{
      ring(white,0,.18,0,radius,.081)
      for(const side of [-1,1]){
        add(new T.ConeGeometry(1,1,4),white,side*(radius+.32),.28,0,.212,.38,.213,0,0,side*Math.PI/2)
      }
    },glow.clone())
    return {target,edge}
  })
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
    const split=s.local&&player.next!==partner.next
    targets.forEach(({target,edge},j)=>{
      target.visible=j===0||!!split
      if(!target.visible)return
      const goal=points[j?partner.next:player.next]
      target.position.set(goal.x,0,goal.z)
      edge.material.color.setHex(split?hue[j]:0xffda15)
      edge.position.y=.04+.04*Math.cos(t*9)
    })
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
