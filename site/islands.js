import * as T from './vendor/three.js'
import { nodes } from './planet.js'

const tau = 2*Math.PI
const sparkleCount = 160
const sea = -.43
const count = 128
const radiusX = 12.16, radiusZ = 10.18
const mix = (a,b,t) => new T.Color(a).lerp(new T.Color(b),t)
const clamp = t => Math.min(1,Math.max(0,t))

// Each coast runs clockwise in x,z. The inner contours converge on a point
// inside the island so that the flat game surface has no seams or overhangs.
const regions = [
  {
    center: [-6,3.5], y: -.264,
    colors: [0x5bdc98,0xb1ed89,0xffdc87,0xdc8868,0x895272],
    coast: [[-10.68,2.9],[-10.78,.47],[-8.68,-.48],[-6.7,-.1],[-5.32,.99],[-3.46,1.42],[-1.54,2.77],[-1.2,5.15],[-2.44,6.76],[-4.87,7.22],[-7.4,6.53],[-9.53,5.1]]
  },{
    center: [-6,-3.85], y: .06,
    colors: [0x89dbf8,0xe1fbff,0xa4e9ff,0x568add,0x5a57a4],
    coast: [[-10.84,-2.47],[-9.6,-5.12],[-7.02,-7.91],[-5.07,-7.95],[-3.45,-6.96],[-.75,-5.95],[-1.38,-3.29],[-2.32,-2.18],[-4.62,-1.01],[-7.43,-.69],[-10.12,-.53]]
  },{
    center: [5.6,-3.7], y: .055,
    colors: [0xff9d5b,0xffcf77,0xffae56,0xcb5061,0x8c3a62],
    coast: [[.41,-5.23],[2.97,-7.07],[5.76,-7.93],[7.56,-7.1],[9.61,-4.8],[10.81,-2.1],[10.37,-.75],[8.17,-.37],[6.42,-.56],[4.64,-.66],[2.13,-.92],[.48,-2.05]]
  },{
    center: [5.7,3.9], y: -.15,
    colors: [0xdf8ade,0xffb6d1,0xffc8bf,0xb865c7,0x71418f],
    coast: [[2.31,1.79],[5.62,1.28],[7.42,.45],[9.1,.23],[10.55,1.28],[10.36,3.76],[8.24,6.22],[6.55,8.66],[4.17,8.69],[2.1,6.98],[.56,4.98],[1.34,3.04]]
  }
]

function surface(root,material) {
  const positions=[], colors=[], indices=[]
  function point(x,y,z,color) {
    const id=positions.length/3
    positions.push(x,y,z)
    color.toArray(colors,colors.length)
    return id
  }
  function join(inner,outer) {
    for(let i=0;i<inner.length;i++){
      const j=(i+1)%inner.length
      indices.push(inner[i],inner[j],outer[i],outer[i],inner[j],outer[j])
    }
  }
  function finish(){
    const geometry=new T.Mesh().geometry
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setIndex(indices)
    const mesh=new T.Mesh(geometry,material)
    root.add(mesh)
    return mesh
  }
  return {point,join,finish}
}

function shadow(x,z) {
  let distance=1
  for(const node of nodes){
    distance=Math.min(distance,Math.hypot(x-node.x,z-node.z)-.87)
    for(const next of node.next){
      const dx=nodes[next].x-node.x, dz=nodes[next].z-node.z
      const f=clamp(((x-node.x)*dx+(z-node.z)*dz)/(dx*dx+dz*dz))
      distance=Math.min(distance,Math.hypot(x-node.x-f*dx,z-node.z-f*dz)-.55)
    }
  }
  return clamp(1-distance/.52)
}

function coast({coast}) {
  const curve=new T.Shape()
  coast.forEach(([x,z],i)=>{
    const a=coast[(i+coast.length-1)%coast.length]
    const b=coast[(i+1)%coast.length]
    if(!i)curve.moveTo((a[0]+x)/2,(a[1]+z)/2)
    curve.quadraticCurveTo(x,z,(x+b[0])/2,(z+b[1])/2)
  })
  return curve.getSpacedPoints(count).slice(0,count).map(({x,y:z},i,points)=>{
    const a=points[(i+count-1)%count], b=points[(i+1)%count]
    const tangent=Math.atan2(b.y-a.y,b.x-a.x)
    const ripple=Math.sin(i*.39)+.6*Math.sin(i*.71)
    const nx=Math.sin(tangent), nz=-Math.cos(tangent)
    return {x:x+nx*ripple*.047,z:z+nz*ripple*.047,nx,nz,ripple}
  })
}

function land(mesh,region,edge) {
  const {y,colors:[base,light,sand,cliff,deep]}=region
  const [cx,cz]=region.center
  const middle=mesh.point(cx,y,cz,new T.Color(base))
  let prev=edge.map(()=>middle)
  for(let k=1;k<=15;k++){
    const ring=edge.map(({x,z})=>{
      const u=cx+(x-cx)*k/15, v=cz+(z-cz)*k/15
      const tint=.38+.17*Math.sin(u*1.53-v*.26)+.16*Math.cos(v*1.35+u*.37)
      const color=mix(base,light,tint).lerp(new T.Color(deep),shadow(u,v)*.66)
      return mesh.point(u,y,v,color)
    })
    mesh.join(prev,ring)
    prev=ring
  }
  // Rounded turf lip, scalloped beach, exposed rock and darker wet edge.
  for(const [width,height,color] of [
    [.075,-.018,light],[.116,-.065,base],[.125,-.093,cliff],
    [.185,-.106,sand],[.235,-.147,sand],[.25,-.18,cliff],
    [.23,-.24,cliff],[.17,-.26,deep],[.16,-.29,cliff],
    [.19,-.35,deep],[.22,-.56,deep]
  ]){
    const ring=edge.map(({x,z,nx,nz,ripple})=>{
      const offset=width*(1+.21*ripple)
      const c=mix(color,deep,.15*clamp(.5-.45*ripple)+.42*shadow(x,z))
      if(height<-.25)c.multiplyScalar(.8)
      return mesh.point(x+nx*offset,y+height,z+nz*offset,c)
    })
    mesh.join(prev,ring)
    prev=ring
  }
}

function ocean(mesh,edges) {
  const points=edges.flat()
  const center=mesh.point(0,sea,0,new T.Color(0x206bc2))
  let prev=edges[0].map(()=>center)
  for(let k=1;k<=29;k++){
    const ring=prev.map((_,i)=>{
      const a=i*tau/count, r=k/29
      const x=radiusX*r*Math.cos(a), z=radiusZ*r*Math.sin(a)
      let d=3
      for(const p of points) d=Math.min(d,(x-p.x)**2+(z-p.z)**2)
      const lagoon=clamp(1-Math.sqrt(d)*.67)
      const color=mix(0x206bc2,0x2bcde6,lagoon).lerp(new T.Color(0x73f5e8),lagoon**4)
      color.lerp(new T.Color(0x2566b9),clamp((r-.92)*12))
      color.multiplyScalar(.93+.06*Math.sin(x*2+z*3)+.05*Math.cos(x-z*4))
      return mesh.point(x,sea,z,color)
    })
    mesh.join(prev,ring)
    prev=ring
  }
  for(const [r,y,color] of [
    [1.008,-.46,0x86f7f7],[1.013,-.53,0x42d8f9],[1.01,-.65,0x37a9f0],
    [1,-.76,0x326bcd],[.985,-.83,0x244da8],[.962,-.89,0x6eaafa],
    [.953,-.96,0x375da8],[.946,-1.21,0x28347f],[.905,-1.78,0x1e2e65],
    [.78,-2.31,0x222157],[.38,-2.72,0x151b49],[0,-2.88,0x151b49]
  ]){
    const ring=prev.map((_,i)=>{
      const a=i*tau/count
      return mesh.point(radiusX*r*Math.cos(a),y,radiusZ*r*Math.sin(a),new T.Color(color))
    })
    mesh.join(prev,ring)
    prev=ring
  }
}

function surf(root,edges,glow) {
  const foam=surface(root,glow)
  const waves=[]
  for(const edge of edges){
    for(const [offset,width,color] of [[.28,.092,0xd5ffff],[.51,.047,0x80f4f7]]){
      const rows=[-1,1].map(side=>edge.map(({x,z,nx,nz},i)=>{
        const phase=i*tau/count
        const id=foam.point(x,sea+.012,z,new T.Color(color))
        waves.push({id,x,z,nx,nz,offset,width:width*side,phase})
        return id
      }))
      foam.join(...rows)
    }
  }
  const position=foam.finish().geometry.attributes.position
  return t=>{
    for(const {id,x,z,nx,nz,offset,width,phase} of waves){
      const travel=.072*Math.sin(t*1.55+phase*8)
      const swell=clamp(.55+.43*Math.sin(phase*15-t*.7)+.27*Math.cos(phase*29+t))
      const d=offset+travel+width*swell
      position.setXYZ(id,x+nx*d,sea+.012,z+nz*d)
    }
    position.needsUpdate=true
  }
}

export function islands(root,{build,group,glow,satin}) {
  const mesh=surface(root,glow)
  const edges=regions.map(coast)
  ocean(mesh,edges)
  regions.forEach((region,i)=>land(mesh,region,edges[i]))
  mesh.finish()
  const stone=new T.DodecahedronGeometry(1)
  build(root,({add,disk,ring})=>{
    disk(0x32467e,0,-.302,.814,1.98,.45)
    disk(0x6dc6d0,0,-.074,.814,1.98,.09)
    disk(0x23739d,0,.011,.814,1.92,.082)
    ring(0x8dffff,0,.059,.814,1.83,.055)
    ring(0x93d5ee,0,.058,.814,1.21,.026)
    for(let i=0;i<16;i++){
      const a=i*tau/16
      add(stone,0x84fffe,1.91*Math.sin(a),-.052,.814+1.91*Math.cos(a),.076,.049,.076)
    }
    edges.forEach((edge,k)=>{
      for(let i=2;i<count;i+=13){
        const {x,z,nx,nz}=edge[i]
        if(Math.hypot((x+.66*nx)/radiusX,(z+.66*nz)/radiusZ)>.99)continue
        const r=.14+.055*Math.sin(i*8+k)
        add(stone,regions[k].colors[3],x+.49*nx,sea+.015,z+.49*nz,r,r*.82,r*.74,0,i)
        add(stone,regions[k].colors[2],x+.65*nx,sea+.018,z+.65*nz,.067,.053,.08,0,i)
      }
    })
  },satin)
  const animate=surf(root,edges,glow)
  const gleams=group(root)
  const flash=new T.DodecahedronGeometry(1)
  const flecks=build(gleams,({add})=>{
    for(let i=0;i<sparkleCount;i++){
      const a=2.4*i, r=.17+.816*Math.sqrt(i/sparkleCount)
      const x=radiusX*r*Math.cos(a),z=radiusZ*r*Math.sin(a)
      const size=.055+.04*Math.sin(i*1.52)
      add(flash,0xc8ffff,x,0,z,size,.006,.021)
    }
  },glow)
  gleams.position.y=sea+.011
  const colors=flecks.geometry.attributes.color
  const perFlash=colors.count/sparkleCount
  return (s,t)=>{
    animate(t)
    for(let i=0;i<sparkleCount;i++){
      const brightness=.78+.22*Math.cos(i*3.14+t*2.7+Math.sin(i*2.4))
      for(let j=0;j<perFlash;j++)colors.setXYZ(i*perFlash+j,brightness*.61,brightness,brightness)
    }
    colors.needsUpdate=true
  }
}

