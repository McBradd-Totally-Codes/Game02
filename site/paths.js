import * as T from './vendor/three.js'
import {nodes} from './planet.js'
import {gates} from './circuit.js'

const colors={
  switch:0x4efae7,battle:0xe73d4c,theft:0x7133bc,cache:0x018057,
  plain:0x3eb4ff,start:0xf5fcff,fork:0xfaf5ba,game:0xf849b0,
  energy:0xffbd18,boost:0x28ec72,setback:0xfd4747
}
const routes=[0x25def4,0xff5942]
const ink=0x20274d, pearl=0xfffbed, gold=0xffbf42

// Turn each part of the button profile separately so the glazed lip,
// recessed seam and substrate can have independent colors.
function rings(profile) {
  const segments=36
  const positions=[], normals=[], indices=[]
  for (let i=0;i<profile.length;i++) {
    const [radius,y,nx,ny]=profile[i]
    for (let j=0;j<segments;j++) {
      const a=j*Math.PI*2/segments, x=Math.cos(a), z=Math.sin(a)
      positions.push(x*radius,y,z*radius)
      normals.push(x*nx,ny,z*nx)
      if(i) {
        const p=(i-1)*segments+j, q=(i-1)*segments+(j+1)%segments
        indices.push(p,p+segments,q, q,p+segments,q+segments)
      }
    }
  }
  const g=new T.Mesh().geometry
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setIndex(indices)
  return g
}

function buttonParts() {
  const base=rings([
    [.793,-.91,1,0],[.793,-.096,1,0],[.84,-.06,.78,-.63],
    [.879,-.017,1,0],[.879,.048,1,0],[.855,.083,.71,.71],[.796,.084,0,1]
  ])
  const enamel=rings([
    [.795,.083,1,0],[.803,.098,1,0],[.796,.129,.94,.34],
    [.769,.153,.58,.81],[.729,.162,0,1],[.693,.162,0,1]
  ])
  const face=rings([
    [.699,.152,1,0],[.699,.178,1,0],[.687,.205,.84,.54],
    [.661,.222,.46,.89],[.623,.229,0,1]
  ])
  const center=new T.CircleGeometry(.623,36)
  center.rotateX(-Math.PI/2)
  center.translate(0,.229,0)
  const stripe=rings([[.801,-.19,1,0],[.801,-.145,1,0]])
  const foot=rings([[.795,-.42,1,0],[.817,-.39,.77,.63],[.817,-.35,1,0],[.795,-.328,.67,.74]])
  return {base,enamel,face,center,stripe,foot}
}

function stamp(points,bevel=.021) {
  const shape=new T.Shape()
  points.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x,y))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{
    depth:.036,bevelThickness:.012,bevelSize:bevel,bevelSegments:1
  })
}

function symbols(starGeometry) {
  const star=starGeometry()
  const bolt=stamp([[.19,.51],[-.087,.09],[.286,.09],[-.186,-.476],[-.03,-.072],[-.312,-.072]])
  const fork=stamp([[-.073,-.45],[.073,-.45],[.073,-.04],[.34,.27],[.24,.36],[0,.101],[-.24,.36],[-.34,.27],[-.073,-.04]])
  const cross=stamp([[-.33,.21],[-.21,.33],[0,.12],[.21,.33],[.33,.21],[.12,0],[.33,-.21],[.21,-.33],[0,-.12],[-.21,-.33],[-.33,-.21],[-.12,0]])
  const chevron=stamp([[-.35,-.077],[0,.126],[.35,-.077],[.35,-.21],[0,-.023],[-.35,-.21]])
  const dot=new T.SphereGeometry(1,12,8)
  const bar=new T.RoundedBoxGeometry(1,1,1,1,.21)
  const gift=new T.RoundedBoxGeometry(.79,.078,.664,1,.036)
  return {star,bolt,fork,cross,chevron,dot,bar,gift}
}

function mark(add,{type,x,y,z},icons) {
  const {star,bolt,fork,cross,chevron,dot,bar,gift}=icons
  const top=y+.25
  const badge=(g,c,size=1,depth=1)=>add(g,c,x,top,z,size,size,depth,-Math.PI/2)
  if(type==='game')badge(star,0xffdf42,1.21,.52)
  if(type==='energy')badge(bolt,0x64260f)
  if(type==='fork')badge(fork,ink)
  if(type==='setback')badge(cross,pearl)
  if(type==='plain')add(dot,pearl,x,top,z,.171,.057,.171)
  if(type==='switch') {
    add(bar,ink,x,top,z-.115,.175,.09,.562)
    add(dot,ink,x,top,z+.319,.105,.07,.105)
  }
  if(type==='battle')for(const side of [-1,1]) {
    add(bar,pearl,x+.194*side,top,z,.174,.09,.795,0,-.3)
  }
  if(type==='cache') {
    add(gift,pearl,x,top,z,1,1,1)
    add(bar,0xf13364,x,top+.044,z,.134,.055,.682)
    add(bar,0xf13364,x,top+.044,z,.81,.055,.112)
  }
  if(type==='theft')for(const side of [-1,1]) {
    add(dot,pearl,x+side*.206,top,z,.151,.073,.234,0,-side*.48)
    add(dot,ink,x+side*.191,top+.055,z+.039,.063,.034,.093)
  }
  if(type==='boost')for(const offset of [-.177,.177]) {
    add(chevron,0x104951,x,top,z+offset,1,1,1,-Math.PI/2)
  }
}

// An extruded rail section keeps the bevels continuous along each slope.
function rail(points) {
  const position=[]
  for(let i=1;i<points.length;i++) {
    const [ax,ay]=points[i-1], [bx,by]=points[i]
    position.push(ax,ay,-.5,ax,ay,.5,bx,by,-.5, bx,by,-.5,ax,ay,.5,bx,by,.5)
  }
  const g=new T.Mesh().geometry
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.computeVertexNormals()
  return g
}

export function roads(root,{build,glow,satin,starGeometry}) {
  const parts=buttonParts(), icons=symbols(starGeometry)
  const gateArrows=[]
  const plinth=rail([[-.492,-.342],[-.541,-.257],[-.541,-.052],[-.499,-.012],[.499,-.012],[.541,-.052],[.541,-.257],[.492,-.342]])
  const edging=rail([[-.51,-.066],[-.51,-.024],[-.476,.008],[.476,.008],[.51,-.024],[.51,-.066]])
  const track=rail([[-.43,.004],[-.405,.021],[.405,.021],[.43,.004]])
  const tread=new T.RoundedBoxGeometry(1,.056,.15,1,.025)
  const arrow=stamp([[-.245,-.096],[0,.059],[.245,-.096],[.245,-.002],[0,.153],[-.245,-.002]],.012)
  arrow.rotateZ(Math.PI)
  for(const geo of [...Object.values(parts),plinth,edging,track]) {
    if(!geo.attributes.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
  }
  const shine=new T.Shape()
  shine.moveTo(-.49,-.21)
  shine.quadraticCurveTo(-.473,.298,-.03,.53)
  shine.quadraticCurveTo(-.521,.427,-.49,-.21)
  const glint=new T.ExtrudeGeometry(shine,{depth:.001,bevelEnabled:false,curveSegments:7})
  const material=satin.clone()
  material.roughness=.425
  build(root,({add})=>{
    for(const [index,n] of nodes.entries()) {
      const {x,y,z,type}=n
      n.next.forEach((j,k)=>{
        const end=nodes[j],dx=end.x-x,dz=end.z-z,dy=end.y-y
        const length=Math.hypot(dx,dz,dy), angle=Math.atan2(dx,dz)
        const pitch=-Math.asin(dy/length)
        const paint=type==='fork'?routes[k]:0xffcf7e
        const bridge=type!=='fork'&&(Math.abs(dx)>2.28||Math.abs(x)<1.66||Math.abs(z)<.91)
        const section=(g,c)=>add(g,c,x+dx/2,y+dy/2,z+dz/2,1,1,length,pitch,angle)
        section(plinth,0x553051)
        section(edging,bridge?0xfdb45b:pearl)
        section(track,bridge?0xc1784b:paint)
        if(bridge)for(let m=-2;m<=2;m++){
          const f=.5+m*.088
          add(tread,0xf8aa5b,x+dx*f,y+dy*f+.022,z+dz*f,1,1,1,pitch,angle)
        }
        const direction=add=>add(arrow,0x522c55,x+dx*.5,y+dy*.5+.075,z+dz*.5,1,1,.65,-Math.PI/2+pitch,angle)
        const gate=gates.indexOf(index)
        if(gate<0)direction(add)
        else gateArrows[gate]=build(root,({add})=>direction(add),glow)
      })
      const layer=(geo,color)=>add(geo,color,x,y,z,1,1,1)
      layer(parts.base,ink)
      layer(parts.stripe,gold)
      layer(parts.foot,0x5364a1)
      layer(parts.enamel,pearl)
      layer(parts.face,colors[type])
      layer(parts.center,colors[type])
      const tint=new T.Color(colors[type]).lerp(new T.Color(pearl),.41)
      add(glint,tint,x,y+.231,z,1,1,1,-Math.PI/2)
      mark(add,n,icons)
    }
  },material)
  return s=>gateArrows.forEach((arrow,i)=>{arrow.visible=i!==s.circuit.sun})
}

// A thin chasing light and a step badge keep the pad symbol readable.
// When two branches converge, label the earliest step and still light the
// true final space when an exact roll takes the longer branch.
export function trailLights(root) {
  const rim=new T.TorusGeometry(.86,.043,6,40)
  rim.rotateX(-Math.PI/2)
  const colors=[0x62faff,0xff8a66,0xfff5c4]
  const inks=colors.map(color=>new T.MeshBasicMaterial({color}))
  const badges=new Map()
  function label(step) {
    if(!badges.has(step)){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=96
      const c=canvas.getContext('2d')
      c.beginPath()
      c.arc(48,48,44,0,Math.PI*2)
      c.fillStyle='#101938'
      c.fill()
      c.strokeStyle='white'
      c.lineWidth=8
      c.stroke()
      c.fillStyle='white'
      c.font='bold '+(step>9?54:65)+'px system-ui'
      c.textAlign='center'
      c.fillText(step,48,step>9?67:71)
      const map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace
      badges.set(step,map)
    }
    return badges.get(step)
  }
  const pads=nodes.map(({x,y,z})=>{
    const ring=new T.Mesh(rim,inks[0])
    const pip=new T.Sprite(new T.SpriteMaterial({depthTest:false,depthWrite:false}))
    ring.position.set(x,y+.19,z)
    pip.position.set(x+.59,y+.25,z+.59)
    pip.renderOrder=5
    root.add(ring,pip)
    return {ring,pip}
  })
  return (s,t,{routes,unit})=>{
    const b=s.board
    pads.forEach(({ring,pip},id)=>{
      const first=routes[0].get(id),second=routes[1]?.get(id)
      const step=first||second
      ring.visible=!!step
      pip.visible=!!step && b.stage==='roll' && !s.local && unit>=22
      if(!step)return
      const end=first?.end||second?.end
      const index=first?(second?2:0):1
      ring.material=inks[index]
      const wave=Math.max(0,Math.sin(4*t-step.step*.92))**6
      ring.scale.setScalar(1+.061*wave+(end?.055:0))
      if(pip.visible){
        pip.material.map=label(step.step)
        pip.material.color.setHex(end?0xffde68:colors[index])
        pip.scale.setScalar(Math.min(30,Math.max(18,unit*.47))/unit)
      }
    })
  }
}
