import * as T from './vendor/three.js'
import { nodes } from './planet.js'
import { gates, bypass, stores } from './circuit.js'

const ink=0x182553, white=0xfff9e3, lemon=0xffde27, mint=0x39ffbd

// The ring and solid silhouette stay visible from a distance. Only the
// faceted centre spins, so the destination doesn't appear to change tiles.
export function landmarks(root,{build,group,glow}) {
  const dock=group(root)
  const jewel=group(dock)
  jewel.rotation.x=-.7
  const core=build(jewel,({add})=>{
    const cone=new T.ConeGeometry(1,1,5)
    add(cone,0xe57604,0,-.515,0,.79,1.03,.79,Math.PI,Math.PI/5)
    add(cone,lemon,0,.365,0,.79,.73,.79)
  })
  build(jewel,({box,ball})=>{
    for(const side of [-1,1]) {
      box(0xfff4a0,side*.41,.36,.03,1.18,.093,.1,0,0,-side*.74)
      box(0xffc12c,side*.41,-.53,.03,1.42,.117,.1,0,0,side*.92)
    }
    ball(white,-.24,.18,.68,.097,.18,.09,-.56)
  },glow)
  const light=build(dock,({ring,ball,box})=>{
    ring(lemon,0,-1.79,0,1.07,.124)
    ring(white,0,-1.62,0,.94,.058)
    for(const side of [-1,1]){
      box(white,side*.93,side*.36,0,.074,.47,.074)
      box(lemon,side*.93,side*.36,0,.35,.07,.07)
      ball(lemon,side*.66,-.92,0,.08)
    }
  },glow)
  const pip=build(root,({ball,box})=>{
    ball(0x4e158b,0,0,0,.61,.54,.57)
    ball(0xc574ff,0,.1,0,.58,.49,.59)
    ball(ink,0,.18,.33,.51,.4,.4)
    box(ink,0,.66,0,.07,.39,.07)
    ball(lemon,0,.89,0,.145)
    for (const side of [-1,1]) {
      ball(mint,side*.18,.396,.633,.075,.14,.088)
      ball(white,side*.603,.07,0,.22,.25,.25)
      box(0xff4ab7,side*.65,.32,0,.56,.14,.167,0,0,.34*side)
    }
    ball(mint,0,-.51,0,.172,.33,.174)
  })
  // The supply stalls stand just off the lane. Their striped awnings
  // leave the landing icon visible on the pad itself.
  build(root,({box,ball})=>{
    for (const id of stores) {
      const n=nodes[id],x=n.x+(id===27?-1.25:0),y=n.y
      const z=n.z+(id===21?1.44:id===27?-1.79:-1.2)
      box(ink,x,y+.55,z,1.22,1.16,.77)
      box(0xff9754,x,y+.25,z+.39,1.17,.36,.117)
      for(let j=-2;j<=2;j++){
        const shade=j%2?white:0xf13664
        box(shade,x+.274*j,y+1.26,z,.28,.24,.76,-.21)
        ball(shade,x+.274*j,y+1.25,z+.37,.144,.16,.114)
      }
      ball(lemon,x,y+.76,z+.426,.21)
    }
  })
  const bridges=gates.map((id,i)=>{
    const a=nodes[id],b=nodes[bypass[i]]
    const dx=b.x-a.x,dz=b.z-a.z
    const angle=Math.atan2(dx,dz)
    const length=Math.hypot(dx,dz)
    return build(root,({disk,ring,box})=>{
      disk(0x007b72,a.x,a.y+.342,a.z,.825,.21)
      ring(mint,a.x,a.y+.46,a.z,.735,.086)
      for(let k=0;k<4;k++) {
        box(lemon,a.x,a.y+.474,a.z,.148,.071,.98,0,k*Math.PI/4)
      }
      // Chevrons point along the raised bypass, even when it crosses a road.
      for(let j=1;j<=3;j++) {
        const f=j/4
        const height=a.y+(b.y-a.y)*f+.51+.94*Math.sin(f*Math.PI)
        for(const side of [-1,1]) {
          const x=a.x+dx*f+side*.19*dz/length
          const z=a.z+dz*f-side*.19*dx/length
          box(ink,x,height-.075,z,.58,.104,.26,0,angle-side*.54)
          box(mint,x,height,z,.51,.095,.167,0,angle-side*.54)
        }
      }
    },glow)
  })
  const plume=build(root,({ball})=>{
    for(let j=0;j<8;j++) {
      const a=j*Math.PI/4
      ball(j%2?lemon:0xff4422,.38*Math.sin(a),.18*(j%3),.38*Math.cos(a),.21,.67,.21)
    }
  },glow)
  const snares=[]
  return (s,t)=>{
    const c=s.circuit,b=s.board, n=nodes[c.core]
    plume.visible=c.flare
    plume.position.set(5.48,2.25,-3.62)
    plume.scale.y=1+.45*Math.sin(8*t)
    while (snares.length<c.traps.length) {
      snares.push(build(root,({ring,box})=>{
        ring(0xf52369,0,.47,0,.87,.1)
        for (let j=-1;j<=1;j++) box(0xf52369,j*.38,.57,0,.118,.19,1.1,0,.4)
      },glow))
    }
    snares.forEach((mesh,i)=>{
      const trap=c.traps[i]
      mesh.visible=!!trap
      if (trap) {
        const spot=nodes[trap.id]
        mesh.position.set(spot.x,spot.y,spot.z)
        mesh.rotation.y=.6*Math.sin(3*t)
      }
    })
    dock.position.set(n.x,n.y+2.14,n.z)
    dock.scale.set(1/root.scale.x,1,1/root.scale.z)
    jewel.position.y=.21*Math.sin(3*t)
    core.rotation.y=t*1.8
    light.rotation.y=.31*Math.cos(t*2)
    pip.visible=c.drone>=0||c.carrier>=0
    if (pip.visible) {
      const id=c.drone>=0?c.drone:s.players[c.carrier].node
      const p=nodes[id], follow=c.carrier>=0
      const next=nodes[follow?b.to[c.carrier]:id]
      const f=follow?b.progress[c.carrier]:0
      pip.position.set(p.x+(next.x-p.x)*f+(follow?.89:0),p.y+1.55+.22*Math.cos(4*t),p.z+(next.z-p.z)*f)
      pip.scale.setScalar(follow?.67:1)
      pip.rotation.set(-.41,.32*Math.sin(3*t),.13*Math.sin(t*4))
    }
    bridges.forEach((bridge,j)=>{bridge.visible=j===c.sun})
  }
}
