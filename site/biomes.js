// The scenery sits on four flat terraces. Keep the animated parts on their
// own pivots and batch all the small, stationary details into a single mesh.
import * as T from './vendor/three.js'

const tau = Math.PI * 2
const cream = 0xfff6dc
const snow = 0xf5fdff
const bead = new T.SphereGeometry(1, 10, 7)
const seed = new T.SphereGeometry(1, 7, 5)
seed.deleteAttribute('uv')
bead.deleteAttribute('uv')

// A turned profile with a hand-shaped rim. The first column is radius,
// the second height, the third the amount of undulation around the edge.
function turned(profile, sides = 20) {
  const surface = new T.Mesh().geometry
  const positions = [], indices = []
  for (let i=0; i<sides; i++) {
    const a = i*tau/sides
    const wave = Math.sin(a*5) + .55*Math.cos(a*3)
    for (let j=0; j<profile.length; j++) {
      const [r,y,amplitude=0] = profile[j]
      positions.push(r*Math.sin(a),y+wave*amplitude,r*Math.cos(a))
      if (j === 0) continue
      const left = i*profile.length+j
      const right = (i+1)%sides*profile.length+j
      indices.push(left-1,right-1,left,left,right-1,right)
    }
  }
  surface.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  surface.setIndex(indices)
  surface.computeVertexNormals()
  return surface
}

const trunk = turned([[0,0],[.145,0],[.155,.07],[.115,.22],[.083,.78],[.096,1],[0,1]], 12)
const frond = turned([[0,0],[.08,.14],[.145,.41],[.147,.68],[.095,.86],[0,1]], 10)
for (let i=0; i<frond.attributes.position.count; i++) {
  const p = frond.attributes.position
  const y = p.getY(i)
  p.setZ(i, p.getZ(i)*.42 + .29*Math.sin(Math.PI*y) - .26*y)
}
frond.computeVertexNormals()

const peak = turned([[0,0],[.94,0],[1,.07],[.94,.19],[.71,.55],[.36,.86],[.09,.98],[0,1]])
const icing = turned([[.66,.57,.09],[.72,.59,.09],[.7,.65,.08],[.35,.91],[.21,.99],[.08,1.025],[0,1.03]])
const fir = turned([[0,0],[.89,0],[1,.1],[.95,.26],[.63,.53],[.27,.95],[0,1]])
const cap = turned([[0,0],[.74,0],[.94,.07],[1,.17],[.96,.34],[.78,.51],[.46,.64],[0,.68]])
const skirt = turned([[0,-.12],[.72,-.09],[.87,-.04],[.89,.06],[0,.12]])
const stem = turned([[0,0],[.32,0],[.37,.11],[.33,.31],[.24,.7],[.33,.98],[0,1]], 14)
const crater = turned([[0,0],[.94,0],[1,.08],[.94,.26],[.79,.56],[.58,.78],[.53,.97],[.48,1],[0,1]], 28)
const magma = turned([[.59,.73,.1],[.65,.76,.1],[.61,.86,.075],[.56,.99],[.51,1.04],[.43,1.04],[.39,1],[0,1]], 28)
const crystal = turned([[0,0],[.76,0],[.96,.14],[1,.58],[.66,.81],[0,1]], 6)

export function biomes(root,{build,group,glow}) {
  const motions = []
  const shadows = []
  const bay = -.264, ice = .06, fire = .055, candy = -.15
  const spot = (x,y,z,r,d=r) => shadows.push([x,y,z,r,d])

  build(root,({add}) => {
    function pebble(color,x,y,z,r,h=r,d=r) {
      add(seed,color,x,y,z,r,h,d)
    }

    function palm(x,z,h,lean) {
      const angle = Math.atan2(lean,h)
      const length = Math.hypot(lean,h)
      const w = h*.72
      spot(x,bay,z,.41*w)
      add(trunk,0xa75840,x,bay,z,w,length,w,0,0,-angle)
      for (let j=0;j<6;j++) {
        const f = .11+j*.147
        const r = w*(.151-f*.057)
        add(seed,0xd88655,x+f*lean,bay+f*h,z,r,.055*w,r,0,0,-angle)
      }
      const crown = group(root,x+lean,bay+h,z)
      build(crown,({add}) => {
        for (let i=0;i<7;i++) {
          const tilt = .98+.56*(i%2)
          const a = i*tau/7+.18
          const size = w*(i%2?.72:.62)
          add(frond,i%2?0x399d76:0x84cd58,0,0,0,size,size,size,tilt,a)
        }
        for (let i=0;i<3;i++) {
          const a = i*tau/3
          add(seed,0xf5ac49,.11*w*Math.sin(a),-.047*w,.11*w*Math.cos(a),.11*w,.13*w,.11*w)
        }
      })
      motions.push(t => {
        crown.rotation.z = .1*Math.sin(t*1.75+x)
        crown.rotation.x = .06*Math.sin(t*1.3+z)
      })
    }

    function blossom(x,z,r) {
      spot(x,bay,z,r*1.25)
      for (let i=0;i<5;i++) {
        const a = i*tau/5
        add(seed,0xfa7792,x+r*.52*Math.sin(a),bay+r*.54,z+r*.52*Math.cos(a),r*.43,r*.35,r*.65,0,a)
      }
      pebble(0xffcf45,x,bay+r*.81,z,r*.41)
    }

    palm(-6.35,3.98,1.48,-.17)
    palm(-5.82,3.51,1.06,.12)
    palm(-9.89,.94,1.13,-.14)
    for (const [x,z,r] of [[-6.12,4.19,.165],[-6.37,4.32,.102],[-5.57,3.7,.13],[-4.6,1.85,.108],[-9.8,.88,.13]]) {
      blossom(x,z,r)
    }

    function mountain(x,z,r,h) {
      spot(x,ice,z,r*1.22)
      add(peak,0x689ed5,x,ice,z,r,h,r)
      add(icing,snow,x,ice,z,r,h,r)
      for (let i=0;i<4;i++) {
        const a = .56*i-.8
        pebble(0xb5e5ff,x+r*.86*Math.sin(a),ice+.13,z+r*.86*Math.cos(a),r*.24,r*.31,r*.25)
      }
    }

    function evergreen(x,z,r) {
      spot(x,ice,z,r*1.23)
      pebble(0x714459,x,ice+r*.37,z,r*.33,r*.72,r*.33)
      for (let i=0;i<3;i++) {
        const size = r*(1-i*.24)
        const y = ice+r*(.57+i*.88)
        add(fir,[0x358785,0x4ba9a1,0x71c9bb][i],x,y,z,size,r*1.65,size)
        add(icing,snow,x,y+r*.49,z,size*.9,r*1.23,size*.9)
      }
    }

    mountain(-1.91,-5.42,.49,1.68)
    mountain(-2.1,-4.58,.31,.68)
    evergreen(-3.9,-3.75,.36)
    evergreen(-4.11,-3.36,.2)
    evergreen(-9.73,-1.46,.18)
    for (const [x,z] of [[-1.6,-4.81],[-3.65,-3.41]]) {
      spot(x,ice,z,.16)
      add(crystal,0x57dce9,x,ice,z,.084,.29,.084,0,0,-.22)
      add(crystal,0xc7ffff,x+.09,ice,z,.06,.19,.06,0,0,.41)
    }

    const vx = 6.03, vz = -3.55
    spot(vx,fire,vz,1.07)
    add(crater,0x984960,vx,fire,vz,.93,1.38,.93)
    add(magma,0xff7938,vx,fire,vz,.95,1.38,.95)
    for (let i=0;i<9;i++) {
      const a = i*tau/9
      const r = .125+.048*Math.cos(i*7)
      pebble(0x95485b,vx+.85*Math.sin(a),fire+.098,vz+.85*Math.cos(a),r,r*1.43,r)
    }
    for (const [x,z,r] of [[2.6,-3.12,.18],[7.58,-2.78,.27]]) {
      spot(x,fire,z,r*1.42)
      add(crystal,0xdd5634,x,fire,z,r*.74,r*2.15,r*.74,0,0,.22)
      add(crystal,0xffb846,x-r*.42,fire,z,r*.57,r*1.5,r*.57,0,0,-.41)
      pebble(0x914653,x+r*.24,fire+r*.28,z+r*.31,r,r*.66,r*.72)
    }

    function mushroom(x,z,r,h,tint) {
      spot(x,candy,z,r*.86)
      add(stem,cream,x,candy,z,r,h,r)
      const head = group(root,x,candy+h,z)
      build(head,({add}) => {
        add(skirt,0xffdbbf,0,0,0,r,r,r)
        add(cap,tint,0,0,0,r,r,r)
        for (let i=0;i<7;i++) {
          const a = i*tau/7+.35
          const size = r*(i%2?.09:.14)
          add(seed,cream,.69*r*Math.sin(a),.55*r,.69*r*Math.cos(a),size,size*.52,size,0,a)
        }
        add(seed,cream,-.17*r,.67*r,.13*r,r*.193,r*.065,r*.18)
      })
      motions.push(t => {
        head.rotation.z = .082*Math.sin(t*1.24+x)
        head.position.y = candy+h+.024*Math.sin(t*1.82+z)
      })
    }
    mushroom(4.33,4.15,.64,.94,0xd64193)
    mushroom(3.72,4.02,.32,.45,0xac65dc)
    mushroom(7.94,2.1,.23,.43,0xef6b94)
    mushroom(1.96,5.4,.137,.2,0xff835d)
  })

  const surface = group(root,6.03,fire+1.44,-3.55)
  build(surface,({add}) => {
    add(bead,0xffc440,0,0,0,.41,.06,.41)
    add(bead,0xffed8e,.09,.036,-.04,.26,.052,.26)
  },glow)
  for (let i=0;i<5;i++) {
    const a = i*tau/5
    const bubble = build(surface,({add}) => {
      add(bead,i%2?0xffdc45:0xff9840,0,0,0,1,1,1)
      add(seed,cream,-.24,.45,.69,.21,.23,.19)
    },glow)
    motions.push(t => {
      const phase = (t*.68+i*.39)%1
      const lift = Math.sin(phase*Math.PI)
      const radius = .13+.24*phase
      bubble.position.set(radius*Math.sin(a),lift*(.36+.24*Math.cos(i)),radius*Math.cos(a))
      bubble.scale.setScalar((.085+.038*Math.cos(i*7))*Math.min(1,(1-phase)*6))
    })
  }

  // Feathered contact patches with a transparent perimeter, one draw call.
  const colors = [], positions = []
  for (const [x,y,z,r,d] of shadows) {
    for (let j=0;j<20;j++) {
      positions.push(x,y+.007,z)
      colors.push(.068,.018,.096,.4)
      for (const a of [(j+1)*tau/20,j*tau/20]) {
        positions.push(x+r*Math.cos(a),y+.007,z+d*Math.sin(a))
        colors.push(.068,.018,.096,0)
      }
    }
  }
  const ground = new T.Mesh().geometry
  ground.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  root.add(new T.Mesh(ground,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})))

  return (s,t) => {
    for (const move of motions) move(t)
  }
}

