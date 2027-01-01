import * as T from './vendor/three.js'
import { nodes } from './planet.js'
import { gates, bypass, stores } from './circuit.js'

const ink=0x182553, white=0xfff9e3, lemon=0xffde27, mint=0x39ffbd

function supplyStalls(root,{build,group}) {
  const coral=0xf13664, amber=0xff9754
  const dome=new T.SphereGeometry(1,12,8)
  const bolt=new T.CylinderGeometry(1,1,1,12)
  const rim=new T.TorusGeometry(.134,.019,5,16)
  const stripe=new T.RoundedBoxGeometry(.277,.21,.577,1,.106)
  const tokens=new T.RoundedBoxGeometry(.17,.17,.17,1,.036)
  const model=build(root,({add,box})=>{
    const bead=(c,x,y,z,r,h=r,d=r)=>add(dome,c,x,y,z,r,h,d)
    // Recessed feet anchor the counter on all four island elevations.
    for(const side of [-1,1]){
      box(ink,side*.42,-.269,0,.215,1.12,.42)
      add(bolt,0xc4664c,side*.542,.939,-.115,.055,.895,.055)
      add(bolt,lemon,side*.542,1.04,-.115,.07,.093,.07)
      bead(white,side*.54,.14,.38,.058)
    }
    box(0x644064,0,.06,0,1.23,.235,.66)
    box(0xf37743,0,.323,0,1.18,.512,.675)
    box(amber,0,.345,.324,1.05,.37,.085)
    box(ink,0,.535,0,1.355,.157,.744)
    box(white,0,.624,0,1.37,.127,.766)
    // Gold credit medallion on the apron.
    add(bolt,0xbd6031,0,.319,.393,.185,.083,.185,Math.PI/2)
    add(bolt,lemon,0,.319,.447,.168,.058,.168,Math.PI/2)
    add(rim,0xffa627,0,.319,.484,1,1,1)
    box(white,0,.318,.489,.058,.167,.027,0,0,-.32)
    // Two dice and the gear dial on the counter.
    for(const side of [-1,1]){
      const h=side===1?.765:.799
      add(tokens,side===1?0x1ab9d6:coral,side*.456,h,.211,1,1,1,0,side*.23,-side*.16)
      bead(white,side*.453,h+.013,.292,.032)
    }
    add(bolt,ink,-.349,.729,.282,.112,.053,.112,Math.PI/2)
    add(bolt,lemon,-.349,.729,.319,.086,.023,.086,Math.PI/2)
    box(coral,-.349,.735,.335,.034,.112,.025,0,0,-.65)
    box(ink,0,1.34,-.153,1.226,.12,.53,-.22)
    for(let j=-2;j<=2;j++){
      const shade=j%2?white:coral
      add(stripe,shade,.278*j,1.38,-.138,1,1,1,-.22)
      bead(shade,.278*j,1.289,.134,.134,.117,.085)
    }
    bead(lemon,0,1.476,-.21,.13,.083,.13)
  })
  const bot=build(root,({add})=>{
    const bead=(c,x,y,z,r,h=r,d=r)=>add(dome,c,x,y,z,r,h,d)
    bead(0x55d6ec,0,.066,0,.228,.24,.2)
    bead(white,0,.177,.028,.251,.212,.219)
    bead(ink,0,.198,.155,.211,.14,.118)
    for(const side of [-1,1]){
      bead(mint,side*.081,.233,.254,.029,.052,.017)
      bead(lemon,side*.238,.183,.029,.05,.075,.06)
      bead(white,side*.181,-.01,.176,.074,.061,.075)
    }
    bead(0xff78a7,0,.166,.274,.031,.019,.012)
  })
  return stores.map((id,i)=>{
    const n=nodes[id]
    const x=n.x+(id===27?-1.25:0)
    const z=n.z+(id===21?1.8:id===27?-1.53:-1.2)
    const stall=group(root,x,n.y-(id===21?.27:0),z)
    const keeper=i?bot.clone():bot
    stall.add(i?model.clone():model,keeper)
    return t=>{
      keeper.position.set(0,.744+.021*Math.sin(t*2+i),.122)
      keeper.rotation.y=.19*Math.sin(t*1.6+i)
    }
  })
}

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
  const stalls=supplyStalls(root,{build,group})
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
    for(const animate of stalls)animate(t)
    plume.visible=c.flare
    plume.position.set(6.1,1.83,-3.45)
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
