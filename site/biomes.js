// The scenery sits on four flat terraces. Keep the animated parts on their
// own pivots and batch all the small, stationary details into a single mesh.
import * as T from './vendor/three.js'

const tau = Math.PI * 2
const cream = 0xfff6dc
const snow = 0xf5fdff
const bead = new T.SphereGeometry(1, 10, 7)
const seed = new T.SphereGeometry(1, 8, 6)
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
  p.setZ(i, p.getZ(i)*.42 - .23*Math.sin(Math.PI*y) + .23*y)
}
frond.computeVertexNormals()

const peak = turned([[0,0],[.94,0],[1,.07],[.94,.19],[.71,.55],[.36,.86],[.09,.98],[0,1]])
const icing = turned([[.51,.56,.06],[.79,.56,.06],[.81,.61,.055],[.72,.72,.025],[.52,.85],[.29,.97],[.11,1.02],[0,1.03]])
const fir = turned([[0,0],[.89,0],[1,.1],[.95,.26],[.63,.53],[.27,.95],[0,1]])
const cap = turned([[0,0],[.74,0],[.94,.07],[1,.17],[.96,.34],[.78,.51],[.46,.64],[0,.68]])
const skirt = turned([[0,-.12],[.72,-.09],[.87,-.04],[.89,.06],[0,.12]])
const stem = turned([[0,0],[.32,0],[.37,.11],[.33,.31],[.24,.7],[.33,.98],[0,1]], 14)
const crater = turned([[0,0],[.94,0],[1,.08],[.94,.26],[.79,.56],[.58,.78],[.53,.97],[.48,1],[0,1]], 28)
const magma = turned([[.59,.73,.1],[.65,.76,.1],[.61,.86,.075],[.56,.99],[.51,1.04],[.43,1.04],[.39,1],[0,1]], 28)
const crystal = turned([[0,0],[.76,0],[.96,.14],[1,.58],[.66,.81],[0,1]], 6)

export function biomes(root,{build,group,glow}) {
  const motions = [], residents = []
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let time = 0
  const shadows = []
  const bay = -.264, ice = .06, fire = .055, candy = -.15
  const spot = (x,y,z,r,d=r) => shadows.push([x,y,z,r,d])

  // Each fountain is one mesh, even during a burst. Move groups of vertices
  // together, keeping the original shape and shading of each particle.
  function fountain(object,radius,origin,colors,pose) {
    const count = colors.length
    const mesh = build(origin,({add}) => {
      for (const color of colors) add(seed,color,0,0,0,1,1,1)
    },glow)
    const position = mesh.geometry.attributes.position
    const template = position.array.slice(0,position.array.length/count)
    mesh.visible = false
    mesh.frustumCulled = false
    let started = -Infinity
    residents.push({object,radius,greet(){started = time}})
    motions.push(t => {
      const age = t-started
      mesh.visible = age<1.16
      if (!mesh.visible) return
      for (let i=0;i<count;i++) {
        const p = reduced.matches ? .42 : Math.max(0,Math.min(1,(age-i*.016)/.96))
        const [x,y,z,w,h,d] = pose(i,p)
        const size = Math.min(1,p*10,(1-p)*5)
        const offset = i*template.length
        for (let j=0;j<template.length;j+=3) {
          position.setXYZ((offset+j)/3,x+template[j]*w*size,y+template[j+1]*h*size,z+template[j+2]*d*size)
        }
      }
      position.needsUpdate = true
    })
    return () => reduced.matches ? 0 : Math.max(0,1-(time-started)/1.16)
  }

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
          const tilt = 1.1+.36*(i%2)
          const a = i*tau/7+.18
          const size = w*(i%2?.73:.66)
          add(frond,i%2?0x399d76:0x84cd58,0,0,0,size,size,size,tilt,a)
        }
        for (let i=0;i<3;i++) {
          const a = i*tau/3
          add(seed,0xf5ac49,.11*w*Math.sin(a),-.047*w,.11*w*Math.cos(a),.11*w,.13*w,.11*w)
        }
      })
      const petals = [0xff7caa,0xffb0d5,cream,0xffc448,0xff92b4,0xff668c,cream,0xffb269,0xff7caa]
      const rustle = fountain(crown,.46,crown,petals,(i,p) => {
        const a = i*tau/petals.length+p*2.1
        const reach = w*(.35+.72*p)
        const y = .17+.44*Math.sin(Math.PI*p)-h*.82*p
        return [reach*Math.sin(a),y,reach*Math.cos(a),.076,.046+.025*Math.sin(a*2),.056]
      })
      motions.push(t => {
        crown.rotation.y = rustle()*.33*Math.sin(t*16)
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

    palm(-6.33,3.89,1.17,-.04)
    palm(-5.64,3.44,.8,.04)
    palm(-9.84,.72,.76,-.11)
    for (const [x,z,r] of [[-6.12,4.08,.133],[-6.36,4.18,.095],[-5.51,3.49,.13],[-4.6,1.85,.108],[-9.77,.83,.09]]) {
      blossom(x,z,r)
    }

    // Fan leaves in the shade of the trees.
    for (const [x,z,r] of [[-6.53,4.06,.32],[-5.57,3.43,.23],[-9.75,.82,.19],[-4.52,1.86,.19]]) {
      for (let i=0;i<6;i++) {
        const a = i*tau/6
        add(frond,i%2?0x257e79:0x55b881,x,bay,z,r,r*(i%2?.87:1.12),r,.72,a)
      }
    }

    function mountain(x,z,r,h) {
      spot(x,ice,z,r*1.22)
      add(peak,0x689ed5,x,ice,z,r,h,r)
      add(icing,snow,x,ice,z,r,h,r)
      const summit = group(root,x,ice+h,z)
      const slope = group(root,x,ice+h*.69,z)
      const flakes = [snow,0x82faff,snow,0xc6f5ff,snow,0x79ecff,snow,0xb9deff,snow,0x82faff,snow]
      fountain(slope,.47,summit,flakes,(i,p) => {
        const a = i*tau/flakes.length+.8*p
        const reach = r*(.55+1.25*p)
        const y = .22+.39*Math.sin(p*Math.PI)-h*.8*p
        const size = .058+.022*Math.sin(i*4)
        return [reach*Math.sin(a),y,reach*Math.cos(a),size,size,size]
      })
      for (let i=0;i<4;i++) {
        const a = .56*i-.8
        pebble(0xb5e5ff,x+r*.87*Math.sin(a),ice+r*.13,z+r*.87*Math.cos(a),r*.26,r*(.28+.12*Math.cos(i*2)),r*.25)
      }
    }

    function evergreen(x,z,r) {
      spot(x,ice,z,r*1.23)
      pebble(0x714459,x,ice+r*.37,z,r*.33,r*.72,r*.33)
      for (let i=0;i<3;i++) {
        const size = r*(1-i*.24)
        const y = ice+r*(.57+i*.88)
        add(fir,[0x358785,0x4ba9a1,0x71c9bb][i],x,y,z,size,r*1.65,size)
        if (i === 2) add(icing,snow,x,y+r*.35,z,size*.98,r*1.35,size*.98)
      }
    }

    mountain(-1.87,-5.39,.4,1.57)
    mountain(-1.98,-4.71,.23,.67)
    evergreen(-3.91,-3.74,.27)
    evergreen(-4.15,-3.55,.14)
    evergreen(-9.67,-1.24,.127)
    for (const [x,z] of [[-1.6,-4.81],[-3.65,-3.41]]) {
      spot(x,ice,z,.16)
      add(crystal,0x57dce9,x,ice,z,.084,.29,.084,0,0,-.22)
      add(crystal,0xc7ffff,x+.09,ice,z,.06,.19,.06,0,0,.41)
    }

    const vx = 6.1, vz = -3.45
    spot(vx,fire,vz,1.07)
    add(crater,0x984960,vx,fire,vz,.93,1.38,.93)
    add(magma,0xff7938,vx,fire,vz,.95,1.38,.95)
    for (let i=0;i<9;i++) {
      const a = i*tau/9
      const r = .14+.047*Math.cos(i*14)
      pebble(0x95485b,vx+.85*Math.sin(a),fire+.081,vz+.85*Math.cos(a),r,r*1.46,r)
    }
    // The rim spills onto the cone in three distinct lobes.
    for (const [a,h] of [[-.85,.32],[.19,.25],[.72,.38]]) {
      const x = vx+.61*Math.sin(a)
      const z = vz+.61*Math.cos(a)
      add(bead,0xff783b,x,fire+.98,z,.109,h,.113,-.37,a)
      const reach = h*.34
      add(seed,0xffc653,x+reach*Math.sin(a),fire+1.01-h*.83,z+reach*Math.cos(a),.053,.079,.052,-.37,a)
    }
    for (const [x,z,r] of [[2.6,-3.12,.18],[7.58,-2.78,.27]]) {
      spot(x,fire,z,r*1.42)
      add(crystal,0xdd5634,x,fire,z,r*.74,r*2.15,r*.74,0,0,.22)
      add(crystal,0xffb846,x-r*.42,fire,z,r*.57,r*1.5,r*.57,0,0,-.41)
      pebble(0x914653,x+r*.24,fire+r*.28,z+r*.31,r,r*.66,r*.72)
    }

    function mushroom(x,z,r,h,tint) {
      spot(x,candy,z,r*.86)
      const stalk = build(root,({add}) => add(stem,cream,0,0,0,r,h,r))
      stalk.position.set(x,candy,z)
      const head = group(root,x,candy+h,z)
      build(head,({add}) => {
        add(skirt,0xffdbbf,0,0,0,r,r,r)
        add(cap,tint,0,0,0,r,r,r)
        for (let i=0;i<7;i++) {
          const a = i*tau/7+.35
          const size = r*(i%2?.095:.145)
          add(bead,cream,.66*r*Math.sin(a),.552*r,.66*r*Math.cos(a),size,size*.56,size,-.43,a)
        }
        add(bead,cream,-.17*r,.65*r,.13*r,r*.193,r*.068,r*.18)
      })
      const spores = [cream,0xffc840,0xffb8cd,0xffeca2,0xe8cbff,cream,0xffc840,0xffb8cd]
      const bounce = fountain(head,Math.max(r,.34),head,spores,(i,p) => {
        const a = i*tau/spores.length
        const reach = r*(.5+.66*p)
        const y = r*.57+.54*p+.19*Math.sin(p*Math.PI)
        const size = .08+.024*Math.cos(i*4)
        return [reach*Math.sin(a),y,reach*Math.cos(a),size,size,size]
      })
      motions.push(t => {
        const pulse = bounce()
        const jump = pulse*.26*Math.sin(pulse*tau*2)
        head.rotation.z = .082*Math.sin(t*1.24+x)
        head.position.y = candy+h+.024*Math.sin(t*1.82+z)+h*jump
        stalk.scale.y = 1+jump
        head.scale.set(1-jump*.44,1+jump*.42,1-jump*.44)
      })
    }
    mushroom(4.27,4.2,.55,.73,0xd64193)
    mushroom(3.72,4.09,.32,.42,0xac65dc)
    mushroom(8.2,2.15,.159,.29,0xef6b94)
    mushroom(4.72,3.86,.169,.23,0xff835d)

    // Little clustered sweets in the mushroom understory.
    for (const [x,z,r] of [[4.17,4.39,.1],[4.46,4.44,.083],[3.59,4.19,.062],[8.08,2.19,.055]]) {
      spot(x,candy,z,r*1.8)
      pebble(0x9666bf,x,candy+.025,z,r*1.5,r*.63,r)
      for (let i=0;i<3;i++) {
        const a = i*tau/3+.33
        const h = r*(1+i*.5)
        const u = x+r*.65*Math.sin(a), v = z+r*.65*Math.cos(a)
        add(stem,cream,u,candy,v,r*.84,h,r*.84)
        pebble([0xffcd64,0xe9699b,0xc8a0ff][i],u,candy+h,v,r*.59,r*.51,r*.59)
      }
    }
  })

  const surface = group(root,6.1,fire+1.44,-3.45)
  build(surface,({add}) => {
    add(bead,0xffc440,0,0,0,.41,.06,.41)
    add(bead,0xffed8e,.09,.036,-.04,.26,.052,.26)
  },glow)
  const spray = [0xffc933,0xff9651,0xffdd72,0xff9645,0xffd547,0xff9840,0xffda5a,cream,snow,cream]
  fountain(group(root,6.1,fire+.96,-3.45),.8,surface,spray,(i,p) => {
    const a = i*tau/7
    if (i<7) {
      const reach = .14+.47*Math.sin(Math.PI*p)
      const height = (.59+.3*Math.sin(i*3))*Math.sin(p*Math.PI)
      return [reach*Math.cos(a),height,reach*Math.sin(a),.075,.11,.075]
    }
    const size = .1+.13*p
    return [Math.cos(a)*.21,.45+.74*p,Math.sin(a)*.18,size,size*.84,size]
  })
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

  // Wind lifts a few petals above the grove and spores above the caps.
  for (const [x,y,z,tint] of [[-6.34,bay+.42,4.12,0xff95b8],[4.23,candy+.46,4.39,0xffe192]]) {
    const motes = build(root,({add}) => {
      for (let i=0;i<5;i++) {
        const a = tau*i/5
        add(seed,tint,.26*Math.cos(a),.18*Math.sin(a*3),.22*Math.sin(a),.019,.035,.022,0,0,a)
      }
    },glow)
    motions.push(t => {
      motes.position.set(x,y+.13*Math.sin(t*1.16+x),z)
      motes.rotation.y = t*.7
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

  function animate(s,t) {
    time = t
    for (const move of motions) move(t)
  }
  return {animate,residents}
}
