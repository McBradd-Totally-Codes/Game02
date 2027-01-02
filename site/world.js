// Toy astronauts and the orbital party stage. One world per canvas.
import * as T from './vendor/three.js'
import { games } from './catalog.js'
import { boardCamera } from './board-view.js'
import { astronaut } from './pilots.js'
import { friends } from './friends.js'
import { biomes } from './biomes.js'
import { islands } from './islands.js'
import { roads, trailLights } from './paths.js'
import { landmarks } from './landmarks.js'
import { exit, forecast, gateOpen } from './circuit.js'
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
import { props as tremors } from './challenges/tremors-world.js'
import { props as trials } from './challenges/trials-world.js'
import { props as outposts } from './challenges/outposts-world.js'
import { props as shipyard } from './challenges/shipyard-world.js'
import { props as pursuit } from './challenges/pursuit-world.js'
import { props as lifelines } from './challenges/lifelines-world.js'
import { props as rimworks } from './challenges/rimworks-world.js'
import { props as prospectors } from './challenges/prospectors-world.js'
import { props as hollows } from './challenges/hollows-world.js'
import { props as runways } from './challenges/runways-world.js'
import { props as forage } from './challenges/forage-world.js'
import { props as squalls } from './challenges/squalls-world.js'
import { props as loomhouse } from './challenges/loomhouse-world.js'
import { props as fairground } from './challenges/fairground-world.js'
import { props as masque } from './challenges/masque-world.js'

const challengeProps = {
  brain, flight, crew, clash, survival, sport, puzzle, rescue, tactics, racing,
  partners, showdown, instinct, fieldwork, finals, squads, tremors, trials, outposts,
  shipyard, pursuit, lifelines, rimworks, prospectors, hollows, runways, forage, squalls, loomhouse, fairground, masque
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
  'choir','dewdrop','lodestone','molt','faultline','knuckle','gimbal'
])
const customStages=new Set([
  'racing','partners','showdown','instinct','fieldwork','finals','squads',
  'tremors','trials','outposts','shipyard','pursuit','lifelines',
  'rimworks','prospectors','hollows','runways','forage','squalls','loomhouse','fairground','masque'
])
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
  return {
    x:x*world.pointerSX+world.pointerX,
    z:y/camera.matrixWorld.elements[6]*world.pointerSZ+world.pointerZ
  }
}

// Fit the playable bounds between the actual controls, including the second
// row of scores on phones. Distances here are CSS pixels, independent of DPR.
function framePlayfield(canvas,camera,state,id,boardView,seat,t) {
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
  if(board){
    const focus=boardView.frame(state,seat,{w,h,top,bottom,pitch,lift},t)
    const width=w/focus.unit,view=h/focus.unit
    camera.left=focus.left
    camera.right=focus.left+width
    camera.top=focus.top
    camera.bottom=focus.top-view
    camera.updateProjectionMatrix()
    return {...focus,width,view,pitch,lift,sx:1,sz:1,labels:[]}
  }
  let span,north,south
  if(id==='maze'){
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
    let rx=r,rz=r
    if(id==='faultline'){
      const time=state.event.finishedAt??state.event.time
      const shrink=(start,duration)=>Math.max(0,Math.min(1,(time-start)/duration))
      const zoom=5.5-2*shrink(3,.86)-shrink(6,.9)
      // One axis stays six units across until the last seam closes.
      // Allow for helmets overhanging that edge, even on narrow screens.
      const longSide=Math.max(zoom,3.15-shrink(9,.9))
      rx=state.event.columnFirst?zoom:longSide
      rz=state.event.columnFirst?longSide:zoom
    }
    span=rx*2+1.14
    north=(rz-.44)*pitch+lift*(id==='laser'?3.65:2.22)
    south=rz*pitch+.62
  }
  const headroom=lanes?6:17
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
  return {width,view,unit,ceiling,floor:ceiling-height/unit,pitch,lift,sx:1,sz:1,singleColumn,singleRow,labels:[],pilots:[]}
}

// The point of each label starts just above its pilot or destination. Keep
// text readable at phone sizes and separate P1/P2 when they share a tile.
function placeLabel(frame,m,x,y,z,w,h,feet,players=[],preferBelow=false) {
  const {width,sx,sz,ceiling,pitch,lift,labels}=frame
  const left=frame.left??-width/2
  const right=left+width
  const anchor=Math.max(left+w/2,Math.min(right-w/2,x*sx))
  if(frame.routes && (x<left || x>right || y*lift-z*pitch<frame.floor || (feet??y)*lift-z*pitch>ceiling+.2)){
    m.visible=false
    return
  }
  const above=y*lift-z*sz*pitch+h/2
  const below=feet===undefined?-Infinity:feet*lift-z*sz*pitch-(frame.routes?.32:.63)-h/2
  // When two rows overlap, put the pointer below the front pilot so the
  // other face stays visible. Check the HUD and any existing route signs.
  const blocked=level=>labels.some(o=>Math.abs(level-o.level)<(h+o.h)/2 && Math.abs(anchor-o.center)<(w+o.w)/2)
    ||players.some(p=>!p.out&&!p.hidden&&Math.abs(anchor-p.x)<w/2+.38&&Math.abs(level-((p.y+1)*lift-p.z*pitch))<.51+h/2)
  const flip=below-h/2>=frame.floor && (preferBelow || above-h/2>ceiling || blocked(above)&&!blocked(below))
  m.material.map=flip?m.userData.below:m.userData.above
  const level=flip?below:Math.min(ceiling-h/2,above)
  const neighbors=labels.filter(o=>Math.abs(level-o.level)<(h+o.h)/2)
  // In a tight group both rows can be occupied. Allow a small sideways
  // adjustment that keeps the point over the helmet.
  if(frame.routes&&!neighbors.length)for(const p of players){
    if(Math.abs(level-((p.y+1)*lift-p.z*pitch))<.37+h/2 &&
       Math.abs(anchor-p.x)<w/2+.33 && Math.abs(anchor-p.x)>=w/2-.14){
      neighbors.push({center:p.x,w:.66})
    }
  }
  const candidates=[anchor]
  for(const o of neighbors)candidates.push(o.center-(w+o.w)/2,o.center+(w+o.w)/2)
  const center=candidates.sort((a,b)=>Math.abs(a-anchor)-Math.abs(b-anchor))
    .find(v=>v>=left+w/2 && v<=right-w/2 && neighbors.every(o=>Math.abs(v-o.center)>=(w+o.w)/2-.001))??anchor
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
    players.push({rig,...astronaut(rig,players.length,{group,build,starGeometry,glow,playerFX,hue,dark,white})})
  }
  const onBoard=state.phase==="board"
  if (onBoard && !world.map) {
    world.map=boardScene(scene)
    world.boardView=boardCamera(canvas,world.map.residents)
  }
  if (!onBoard && world.map?.root.visible) world.boardView.cancel()
  if (world.map) world.map.root.visible=onBoard
  field.visible=!onBoard
  const id=state.id||games[state.round].id
  const counting=!onBoard&&id==='nap'&&state.event.phase==='play'
  const t=counting?0:performance.now()/1000
  const frame=framePlayfield(canvas,camera,state,id,world.boardView,localIndex,t)
  world.pointerX=world.pointerZ=0
  world.pointerSX=world.pointerSZ=1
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
  for(const pilot of players){
    const {rig,shadow}=pilot
    if(rig.parent!==field){
      field.add(rig)
      pilot.head.rotation.y=0
      for(const {arm} of pilot.limbs)arm.position.z=0
    }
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
  world.pointerSX=frame.pointer?.sx??1
  world.pointerSZ=frame.pointer?.sz??1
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
    const run=rolling?Math.min(1,p.shot.length):(pose?.run??Math.min(1,Math.hypot(p.vx,p.vz)/3))
    const wave=Math.sin(t*16+i)*run
    let {x:feetX,y:feetY,z:feetZ}=positions[i]
    const ground=pose?.ground??(pose||id==='keel'?feetY:floor)
    const jump=Math.max(0,feetY-ground)
    if(id==='keeper'||id==='volley')feetX+=courtOffset(state,i)
    // Prioritize local pilots in a crowd by moving the model toward the
    // orthographic camera. Its screen position stays anchored to its feet.
    const depth=pose?.depth??(crowded&&local?2:0)
    root.position.set(feetX,feetY+depth*frame.pitch,feetZ+depth*frame.lift)
    root.rotation.y=pose?.yaw??Math.sin(p.angle)*.84
    body.position.y=.025*Math.sin(t*5+i)+Math.abs(wave)*.111
    body.rotation.z=p.out?t*12:p.stun?.22*Math.sin(t*47):wave*.056
    if(pose?.lean!==undefined)body.rotation.z=-pose.lean*.22
    body.rotation.x=p.dash?.38:0
    head.rotation.x=pose?.headPitch??(id==='maze'?-.92:-.49)
    head.rotation.z=Math.sin(t*3+i)*.065
    let spread=jump>.1||p.out?2.45:p.stun?1.55:.2
    if(pose?.lean!==undefined)spread=.35+Math.abs(pose.lean)*.42
    spread+=(pose?.stroke??0)*1.4
    for(const {arm,leg,s} of limbs) {
      arm.rotation.x=s*wave*1.32
      arm.rotation.z=s*spread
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
    skyObjects.position.set((camera.left+camera.right)/2,(camera.top+camera.bottom)/2,0)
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

const routeColors=[0x25def4,0xff5942]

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
  return (die,t,visible,frame,slot=0)=>{
    if(die!==last){began=t;last=die}
    const age=t-began,spin=die?Math.max(0,1-age/.39):1
    pivot.visible=visible
    const [a,b]=angles[die||1]
    body.rotation.set(a+(die?spin*spin*tau:t*3.6),b+(die?spin*tau:t*5.1),.144)
    // Pin each die to the edge of the view, above the board geometry.
    const tall=frame.view*frame.unit>530
    const size=(tall?Math.min(39,frame.width*frame.unit*.091):Math.min(38,frame.view*frame.unit*.087))/frame.unit
    const u=tall?frame.dieX:frame.left+size*1.26
    const v=tall?frame.dieY+size*(slot===-1?2.9:1.13):(frame.ceiling+frame.floor)/2-slot*size*.89
    body.scale.setScalar(size*(1+.1*spin))
    pivot.position.set(u,v*frame.lift+frame.pitch*12,-v*frame.pitch+frame.lift*12)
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
  return (s,t,frame)=>clouds.forEach((m,i)=>{
    const target=s.board.seen[i]||frame.routes.some(path=>path.has(i))?0:.22
    const a=Math.min(.22,m.material.opacity+(target-m.material.opacity)*.23)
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
    const shared=slot?null:marker(root,text+'/'+(8+i),bg)
    const route=slot?marker(root,String(8+i),bg):tag
    const ring=build(root,({ring})=>ring(routeColors[i],0,0,0,.963,.108),glow)
    return {tag,shared,route,ring}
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
    labels.forEach(({tag,shared,route,ring},j)=>{
      const target=nodes[fork?forecast(s,s.players[seat].node,j,b.remaining[seat],seat).path.at(-1):drops[j]]
      // When the same lane ends at the same space for both pilots, use
      // one pointer. Pushing two apart can point at a neighbouring pad.
      const other=slot?0:1
      const together=s.local && show && (!fork || (here===nodes[s.players[other].node] && b.remaining[other]>0 &&
        target===nodes[forecast(s,s.players[other].node,j,b.remaining[other],other).path.at(-1)]))
      tag.visible=!slot && show && !together
      if(slot)route.visible=fork && !together
      else shared.visible=together
      ring.visible=show && !(slot && together)
      const sign=together&&!slot?shared:fork?route:tag
      const size=Math.max(23,Math.min(44,frame.unit*.76))/frame.unit
      const occupied=s.players.some((p,i)=>nodes[p.node]===target&&(b.stage!=='drop'||i<s.humans&&b.votes[i]>=0))
      const height=target===nodes[s.circuit.core]?2.97:occupied?2.08:.39
      if(sign.visible)placeLabel(frame,sign,target.x,target.y+height,target.z-.63,(together?1.85:1.36)*size,size)
      ring.position.set(target.x,target.y+.29,target.z)
      ring.scale.setScalar(1+.045*Math.sin(t*5))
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
        m.scale.setScalar(.94+.11*Math.sin(t*6))
        point(m,n,end,.5+.11*Math.sin(t*6),routeColors[j])
        n=end
      }
    })
  }
}

function boardScene(scene){
  const root=group(scene)
  const kit={build,group,glow,satin,starGeometry}
  const water=islands(root,kit)
  const scenery=biomes(root,kit)
  const locals=friends(root,kit)
  const directions=roads(root,kit)
  const reach=trailLights(root)
  const rocket=rocketPad(root)
  const mist=mistLayer(root)
  const beacons=landmarks(root,{build,group,glow})
  const die=dieModel(root)
  const guide=navigation(root)
  const second=group(root)
  const secondGuide=navigation(second,1)
  const secondDie=dieModel(root)
  let lastStage,stageStart
  const label=['YOU','P1','P2'].map((name,i)=>marker(root,name,['#142043','#065c80','#af331c'][i]))
  return {root,residents:[...locals.residents,...scenery.residents],animate(s,t,seat,players,frame){
    const b=s.board
    if(lastStage!==b.stage){lastStage=b.stage;stageStart=t}
    water(s,t)
    scenery.animate(s,t)
    locals.animate(s,t)
    rocket(s,t)
    mist(s,t,frame)
    directions(s)
    reach(s,t,frame)
    beacons(s,t)
    const rolling=b.stage==='roll'||b.stage==='move'
    die(b.die[seat],t,rolling,frame,s.local?-1:0)
    secondDie(b.die[1],t,rolling&&s.local,frame,1)
    guide(s,seat,t,frame)
    second.visible=!!s.local && b.stage==='fork' && b.remaining[1]>0 && nodes[s.players[1].node].type==='fork'
    if(second.visible)secondGuide(s,1,t,frame)
    for(const m of label)m.visible=false
    const positions=s.players.map(p=>p.node)
    const poses=[]
    players.forEach(({rig,root:pawn,body,limbs,head,shadow,badge,gesture},i)=>{
      const p=s.players[i]
      const local=s.local?i<2:i===seat
      const waiting=b.stage==='drop'&&b.votes[i]<0
      rig.visible=!!p&&(!waiting||local)&&!(b.stage==='drop' && i>=s.humans)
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
        // Put this screen's pilot at the back of the fan so the pointer
        // stays above their helmet. Keep P1 and P2 side by side on shared keys.
        const home=positions[seat]===index?seat:s.local&&positions[1]===index?1:-1
        const paired=s.local && positions[0]===index && positions[1]===index
        const leader=home<0?0:positions.slice(0,home).filter(id=>id===index).length
        const angle=tau*(rank-leader-(paired?.5:0))/total-Math.PI/2
        const offset=total===1?0:Math.min(1.18,.374+.11*total)
        return [offset*Math.cos(angle),offset*Math.sin(angle),total>4?(local?.69:.56):total>1?(local?.825:.725):.922]
      }
      const old=spread(moving?b.from:positions,from), next=moving?spread(b.to,to):old
      const dx=(1-f)*old[0]+f*next[0], dz=(1-f)*old[1]+f*next[1]
      const launchOffset=(from===0?1-f:0)+(to===0?f:0)
      const x=waiting?(s.local?(i?.704:-.704):0):a.x+(n.x-a.x)*f+dx
      const z=waiting?.814:a.z+(n.z-a.z)*f+dz+1.223*launchOffset
      const y=waiting?.145:a.y+(n.y-a.y)*f+.339
      const scale=(waiting?1.027:old[2]*(1-f)+next[2]*f)*Math.min(1.24,Math.max(1,18/frame.unit))
      const feet=y+jump*(b.stage==='land'?2.8:.672)
      // Bring the local rig forward along the viewing ray so a shop,
      // rocket or core never hides the face. The shadow stays on the tile.
      const depth=local?3:0
      pawn.position.set(x,feet+depth*frame.pitch,z+depth*frame.lift)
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
      gesture(t,waiting || b.stage==='land' ? t-stageStart : Infinity)
      shadow.position.set(x,y-.039,z)
      shadow.rotation.z=0
      shadow.material.color.setHex(hue[i])
      shadow.material.opacity=.89
      shadow.scale.setScalar(scale*1.241)
      poses.push({i,local,x,y:feet+scale-1,z,scale,feet})
    })
    // Look at all the occupied spaces before placing signs. A neighbor on
    // the next row can be directly behind a solo pilot at Palm Bay.
    for(const {i,local,x,z,scale,feet} of poses){
      if(!local)continue
      const m=label[s.local?i+1:0]
      m.visible=true
      const size=Math.max(23,Math.min(44,frame.unit*.76))/frame.unit
      placeLabel(frame,m,x,feet+scale*2.15,z-.12,size*(s.local?1.52:1.86),size,feet,poses)
    }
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

export function missionProps(root,id,seats){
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
