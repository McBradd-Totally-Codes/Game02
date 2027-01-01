import * as T from './vendor/three.js'
import { nodes } from './planet.js'
import { gates, bypass, stores, forecast } from './circuit.js'

const ink=0x182553, white=0xfff9e3, lemon=0xffde27, mint=0x39ffbd

// The ring and solid silhouette stay visible from a distance. Only the
// faceted centre spins, so the destination doesn't appear to change tiles.
export function landmarks(root,{build,group,glow}) {
  const dock=group(root)
  const core=build(dock,({add,ring})=>{
    const cone=new T.ConeGeometry(1,1,6)
    add(cone,0xff9d13,0,-.46,0,.76,.88,.76,Math.PI)
    add(cone,lemon,0,.27,0,.76,.6,.76)
    ring(0xfffb8c,0,-.02,0,.77,.055)
  })
  const light=build(dock,({ring,ball,box})=>{
    ring(lemon,0,-1.46,0,1.04,.106)
    ring(white,0,-1.34,0,.89,.04)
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
      const n=nodes[id],x=n.x,y=n.y,z=n.z+(id===21?1.18:-1.04)
      box(ink,x,y+.39,z,1.22,.85,.77)
      box(0xff9754,x,y+.25,z+.39,1.17,.36,.117)
      for(let j=-2;j<=2;j++){
        const shade=j%2?white:0xf13664
        box(shade,x+.274*j,y+.99,z,.28,.24,1.04,.24)
        ball(shade,x+.274*j,y+.81,z+.51,.144,.16,.114)
      }
      ball(lemon,x,y+.6,z+.426,.18)
    }
  })
  const bridges=gates.map((id,i)=>{
    const a=nodes[id],b=nodes[bypass[i]]
    const dx=b.x-a.x,dz=b.z-a.z
    return build(root,({disk,ring,box})=>{
      disk(0x007b72,a.x,a.y+.342,a.z,.825,.21)
      ring(mint,a.x,a.y+.46,a.z,.735,.086)
      for(let k=0;k<4;k++) {
        box(lemon,a.x,a.y+.474,a.z,.148,.071,.98,0,k*Math.PI/4)
      }
      for(let j=1;j<9;j++) {
        const f=j/10
        box(mint,a.x+dx*f,a.y+(b.y-a.y)*f+.24+.4*Math.sin(f*Math.PI),a.z+dz*f,
          .74,.084,.126,0,Math.atan2(dx,dz))
      }
    },glow)
  })
  const rings=[0x25def4,0xff5942].map(color=>build(root,({ring})=>ring(color,0,0,0,.94,.091),glow))
  return (s,t,seat)=>{
    const c=s.circuit,b=s.board, n=nodes[c.core]
    dock.position.set(n.x,n.y+1.8,n.z)
    dock.scale.set(1/root.scale.x,1,1/root.scale.z)
    core.position.y=.21*Math.sin(3*t)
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
    const spot=s.players[seat].node
    rings.forEach((ring,j)=>{
      ring.visible=b.stage==='fork' && b.remaining[seat]>1 && nodes[spot].type==='fork'
      if (!ring.visible) return
      const id=forecast(s,spot,j,b.remaining[seat]).path.at(-1)
      const p=nodes[id]
      ring.position.set(p.x,p.y+.45,p.z)
      ring.scale.setScalar(1+.1*Math.sin(t*5))
    })
  }
}
