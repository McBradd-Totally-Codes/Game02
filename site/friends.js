import * as T from './vendor/three.js'
import { nodes } from './planet.js'

const ink=0x271735, milk=0xfff8df, pink=0xff7a94, gold=0xffbd36, mint=0x36e8ac
const sides=[-1,1]
const bounceHeights=[.38,.26,.19,.46,.41,.32]
const sphere=new T.SphereGeometry(1,16,12)
const small=new T.SphereGeometry(1,10,8)
const visor=new T.SphereGeometry(1,28,16)
const cone=new T.ConeGeometry(1,1,9)
const arch=new T.TorusGeometry(1,.23,6,10,Math.PI)
const star=new T.Shape()
for(let i=0;i<10;i++){
  const a=i*Math.PI/5, r=i%2?.54:1
  star[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a))
}
const badge=new T.ExtrudeGeometry(star,{depth:.1,bevelSegments:1,bevelSize:.12,bevelThickness:.12})
const heart=new T.Shape()
heart.moveTo(0,-1)
heart.bezierCurveTo(-2,.35,-.8,1.65,0,.68)
heart.bezierCurveTo(.8,1.65,2,.35,0,-1)
const love=new T.ExtrudeGeometry(heart,{depth:.025,bevelEnabled:false,curveSegments:9})

// Local coordinates are face-up, with the eyes on the +Z side.
function parts({add}){
  const ball=(c,x,y,z,r,h=r,d=r,roll=0)=>add(r<.1?small:sphere,c,x,y,z,r,h,d,0,0,roll)
  const point=(c,x,y,z,r,h,roll=0)=>add(cone,c,x,y,z,r,h,r,0,0,roll)
  const charm=(c,x,y,z,r,roll=0)=>add(badge,c,x,y,z,r,r,r,0,0,roll)
  return {ball,point,charm,add}
}

function mango({ball,point}){
  // A pineapple chick with a leaf crest and a little hibiscus.
  for(const side of sides){
    ball(0x159764,side*.154,.648,0,.103,.258,.079,-side*.63)
    ball(0x85ed40,side*.15,.65,.04,.071,.228,.069,-side*.63)
  }
  ball(mint,0,.743,-.044,.098,.31,.083,.12)
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5
    ball(0xff4263,-.333+.108*Math.cos(a),.398+.108*Math.sin(a),.23,.102,.089,.071,a)
  }
  ball(milk,-.333,.398,.292,.072)
  point(0xf37620,0,-.117,.515,.098,.12,Math.PI)
  ball(0xff9122,0,-.083,.534,.108,.059,.085)
}
function coral({ball,charm}){
  charm(gold,.236,.395,.268,.203,-.25)
  ball(milk,.235,.415,.344,.044)
  for(const side of sides){
    ball(0xff5e91,side*.408,-.249,.1,.207,.165,.193,-side*.3)
    ball(0xffa9bf,side*.446,-.259,.249,.097,.07,.059)
  }
  ball(0x943155,0,-.108,.479,.089,.084,.051)
  ball(0xff9866,0,-.108,.507,.062,.061,.047)
}
function snow({ball}){
  ball(0x306aca,0,-.36,.047,.463,.139,.428)
  ball(0x59bfff,0,-.31,.053,.479,.089,.448)
  ball(0x2d60c6,.317,-.466,.303,.105,.219,.066,.45)
  ball(milk,.36,-.548,.33,.106,.042,.061,.45)
  ball(0x72b9ef,0,.432,-.015,.38,.229,.336)
  ball(0x244c9b,0,.325,.025,.508,.101,.39)
  ball(milk,-.075,.662,-.04,.172)
  for(const side of sides){
    ball(milk,side*.07,-.111,.482,.114,.085,.058)
    ball(0x96e7ff,side*.403,.313,.165,.086,.092,.095)
  }
  ball(ink,0,-.057,.536,.05,.032,.03)
}
function ember({ball,point}){
  for(const side of sides){
    point(0xffa126,side*.343,.546,0,.139,.401,-side*.46)
    point(gold,side*.395,.638,0,.094,.219,-side*.46)
    point(0xff6534,side*.476,.223,-.021,.119,.259,-side*.94)
    point(milk,side*.094,-.143,.457,.033,.09,Math.PI)
  }
  ball(0xff6731,0,.481,-.027,.156,.219,.14,-.21)
  ball(gold,.017,.547,.043,.111,.131,.105,-.24)
  ball(0xffba4a,0,-.31,.274,.238,.137,.139)
}
function sugar({ball}){
  for(const side of sides){
    ball(0xff97ca,side*.264,.584,-.06,.156,.386,.141,-side*.28)
    ball(0xd93780,side*.274,.598,.046,.085,.283,.068,-side*.28)
    ball(milk,side*.309,.288,.203,.189,.142,.169)
  }
  ball(milk,0,.433,.151,.297,.166,.266)
  ball(0xfb254e,.041,.586,.214,.132)
  ball(0x35a65b,.127,.721,.193,.031,.137,.033,-.54)
  ball(0x83ea47,.23,.77,.2,.115,.055,.05,.34)
  for(const [x,y,c] of [[-.106,.462,0x42b6ff],[-.26,.37,0xff7846],[.263,.33,mint]]){
    ball(c,x,y,.36,.033,.064,.033,.56)
  }
}
function nova({ball,charm,add}){
  for(const side of sides){
    ball(0xffc345,side*.459,.083,-.073,.109,.207,.12)
    ball(milk,side*.567,.193,-.139,.12,.241,.081,-side*.87)
  }
  add(visor,0x255188,0,.006,.236,.479,.384,.252)
  add(visor,0x115277,0,.006,.272,.449,.35,.23)
  ball(0x209da8,0,.558,-.022,.039,.281,.04,.16)
  charm(gold,-.052,.762,-.022,.162,.31)
}

const cast=[
  // Name, X, Z, ground, coat, feet, accessory, pose
  ['Mango',-5.35,4.53,-.264,0xffdb48,0xf98128,mango,0],
  ['Coral',-7.52,2.8,-.264,0xff82a9,0xff4672,coral,1],
  ['Snow',-7.32,-2.78,.06,0xfff9ec,0xb1dffc,snow,2],
  ['Ember',3.99,-3.86,.055,0x8859cd,0x543797,ember,3],
  ['Sugar',6.18,3.92,-.15,0xffbcdb,0xf466a6,sugar,4],
  ['Nova',-1.43,.37,.052,0x59ece6,0x2cb4bd,nova,5]
]

export function friends(root,{build,group,glow,satin}){
  const shade=new T.MeshBasicMaterial({color:0x391933,transparent:true,opacity:.25,depthWrite:false})
  const shadowDisc=new T.CircleGeometry(1,20)
  const residents=[]
  const motions=cast.map(([name,x,z,y,coat,feet,decorate,index])=>{
    const base=group(root,x,y,z)
    const shadow=new T.Mesh(shadowDisc,shade)
    base.add(shadow)
    shadow.rotation.x=-Math.PI/2
    shadow.position.y=.014
    const body=group(base,0,.59)
    const object=group(body)
    object.rotation.x=-.78
    const robot=index===5
    const iris=robot?0x39aafa:index===0?0x926043:index===4?0xab427d:0x65447c
    const eyes=group(object,0,.054)
    const happy=group(object,0,.054)
    const wings=sides.map(side=>{
      const arm=group(body,side*.409,-.119,.138)
      build(arm,mesh=>{
        const {ball}=parts(mesh)
        ball(index===3?feet:coat,side*.093,-.078,0,.13,.193,.144,side*.58)
        if(index===0)ball(0xffa82f,side*.181,-.129,.013,.072,.113,.095,side*.58)
      },satin)
      return arm
    })
    build(body,mesh=>{
      const {ball}=parts(mesh)
      ball(coat,0,0,0,.542,.508,.478)
      for(const side of sides){
        ball(feet,side*.202,-.491,.122,.153,.104,.175)
        if(index===1)ball(feet,side*.392,-.417,.037,.124,.141,.142)
        if(index===3)ball(gold,side*.218,-.482,.251,.079,.058,.052)
      }
    },satin)
    build(object,mesh=>decorate(parts(mesh)),satin)
    build(object,mesh=>{
      const {ball}=parts(mesh)
      for(const side of sides){
        ball(robot?0xff5783:pink,side*.33,-.077,.393,.1,.059,.035)
        for(const d of [-1,1])ball(milk,side*.33+d*.026,-.073,.428,.011,.024,.009,-.46)
      }
      if(index===4 || index===3 || robot){
        mesh.add(arch,robot?milk:ink,0,-.09,.501,.082,.079,.063,0,0,Math.PI)
      }
    },glow)
    build(eyes,mesh=>{
      const {ball}=parts(mesh)
      for(const side of sides){
        const x=.202*side
        ball(robot?0x65ffff:ink,x,0,.45,.095,index===2?.113:.132,.049)
        ball(iris,x,-.059,.485,.066,.048,.018)
        ball(0xffffff,x-.021,.049,.496,.037,.044,.014)
        ball(milk,x+.03,-.023,.5,.017)
      }
    },glow)
    build(happy,({add})=>{
      for(const side of sides)add(arch,robot?milk:ink,side*.202,-.016,.481,.088,.073,.07)
    },glow)
    const hearts=sides.map(side=>{
      const icon=group(body)
      icon.rotation.x=-.78
      build(icon,({add})=>add(love,side===1?0xff3474:0xff779d,0,0,0,1,1,1),glow)
      return icon
    })
    let age=2,near=false,lastTime=0
    function greet(){age=0}
    residents.push({name,object,radius:.59,greet})
    return (pilots,t)=>{
      const elapsed=Math.max(0,Math.min(.1,t-lastTime))
      lastTime=t
      age+=elapsed
      let distance=2.85,look=0
      for(const pilot of pilots){
        const d=Math.hypot(pilot.x-x,pilot.z-z)
        if(d<distance){
          distance=d
          look=(pilot.x-x)*.23
        }
      }
      if(!near && distance<2.33 && age>1)greet()
      near=distance<(near?2.85:2.33)
      const phase=t*3+index*2
      const wave=age<1?Math.sin(Math.PI*age):0
      const jump=age<.65?Math.sin(Math.PI*age/.65):0
      const bounce=bounceHeights[index]
      body.position.y=.59+jump*bounce
      // Sugar bounds twice, while Nova hovers between waves.
      if(index===4 && age>.65 && age<1.14)body.position.y+=.24*Math.sin(Math.PI*(age-.65)/.49)
      if(robot)body.position.y+=.052*(1+Math.sin(phase))
      body.rotation.z=.042*Math.sin(phase)+.14*wave*Math.sin(age*14)
      object.rotation.z=(index===2?.107:.061)*Math.sin(phase*.64)+wave*.081*Math.sin(age*9)
      body.scale.y=1+.023*Math.sin(phase)+.044*jump
      body.scale.x=1-.023*Math.sin(phase)-.032*jump
      object.rotation.y+=(look-object.rotation.y)*Math.min(1,elapsed*9)
      shadow.scale.set(.56-.13*jump,.394-.091*jump,1)
      const blink=(t+index*.72)%3.36<.12
      happy.visible=blink || wave>.66
      eyes.visible=!happy.visible
      wings.forEach((arm,i)=>{
        const side=sides[i]
        const amplitude=index===0||robot ? .36 : .16
        const greeting=index===2 && i===0 ? .24 : 1.72
        const flutter=index===0 ? 27 : 20
        arm.rotation.z=side*(amplitude*Math.sin(phase*1.6)+wave*(greeting+.45*Math.sin(age*flutter+i)))
        const icon=hearts[i]
        const u=(age-i*.12)/1.2
        icon.visible=u>0 && u<1
        if(icon.visible){
          icon.position.set(side*(.396+.46*u),.49+u*.92,.42)
          icon.scale.setScalar((.118+.048*i)*Math.sin(Math.PI*u))
          icon.rotation.z=-side*.38
        }
      })
    }
  })

  function animate(s,t){
    const b=s.board
    const moving=b.stage==='move'||b.stage==='land'
    const pilots=s.players.map((p,i)=>{
      if(b.stage==='drop' && b.votes[i]<0)return {x:s.local?(i?.704:-.704):0,z:.814}
      const a=nodes[moving?b.from[i]:p.node]
      const n=nodes[moving?b.to[i]:p.node]
      const f=moving?b.progress[i]:0
      return {x:a.x+(n.x-a.x)*f,z:a.z+(n.z-a.z)*f}
    })
    for(const motion of motions)motion(pilots,t)
  }
  return {animate,residents}
}


