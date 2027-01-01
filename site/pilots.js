import * as T from './vendor/three.js'

const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.29})
// Concentric bands share the same rim vertices, avoiding seams on glancing views.
const ring=(start,end,rows=1)=>new T.SphereGeometry(1,28,rows,0,Math.PI*2,start,end-start)
const dome=ring(1.17,Math.PI,9)
const trim=ring(1.04,1.17)
const lining=ring(.81,1.04,2)
const face=ring(0,.81,10)
// Pull the face forward while keeping the edge pinned to the helmet.
const points=face.attributes.position
for(let j=0;j<points.count;j++){
  const y=points.getY(j)
  points.setY(j,y+.34*(y-Math.cos(.81))/(1-Math.cos(.81)))
}
face.computeVertexNormals()
const detail=new T.SphereGeometry(1,10,7)
const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.81})

export function astronaut(scene,i,{group,build,starGeometry,glow,playerFX,hue,dark,white}) {
  const root=group(scene), body=group(root), head=group(body,0,1.08,0)
  const color=hue[i]
  const iris=[0xff8d1d,0x72beff,0xffad24,0xb97eff,0x8ee23d,0xff71be,0x5ed7ff,0xffb62d][i]
  const fur=[0xf7b168,0xffe4d7,0xe67424,0x994f37,0x92eb5f,0xfbf7e7,0x91b7ef,0xadc1d0][i]
  const suit=[0xff8527,0xfb574f,0xffc728,0xb78aff,0x65e058,0xff83bf,0x6186ff,0xff9944][i]
  const shell=[0x14283f,0xd94447,0xe4831f,0x664ba6,0x16663d,0xb5366c,0x1d4096,0xa9471f][i]
  const muzzle=[0xffebcd,0xffffff,0xffefe1,0xeab585,0xd7ff87,0xfffefe,0xe6f4ff,0xf2f6fb][i]
  build(head,({ball,box,add})=>{
    add(dome,shell,0,0,0,.61,.57,.55,Math.PI/2)
    add(trim,color,0,0,0,.61,.57,.55,Math.PI/2)
    add(lining,0x121b34,0,0,0,.61,.57,.55,Math.PI/2)
    box(white,-.14,.485,.269,.13,.029,.034,-.43,0,.12)
    box(white,-.031,.507,.269,.036,.029,.034,-.43)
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
      }else if(i===6){
        add(new T.ConeGeometry(1,1,7),dark,.37*s,.55,.032,.212,.621,.206,0,0,-s*.22)
        add(new T.ConeGeometry(1,1,7),fur,.37*s,.535,.149,.147,.43,.122,0,0,-s*.22)
      }else if(i===7){
        ball(fur,.506*s,.347,.027,.268)
        ball(0xffb2b1,.513*s,.368,.173,.168)
      }else{
        ball(fur,.396*s,.448,.028,.204)
        ball(0xeab585,.403*s,.471,.153,.128)
      }
      ball(0x101930,.518*s,0,0,.153,.221,.228)
      ball(color,.582*s,0,0,.126,.176,.184)
      ball(shell,.635*s,0,0,.087,.111,.119)
      ball(0xffdb9c,.694*s,0,0,.044,.075,.084)
    }
  },enamel)
  build(head,({add,ball,box})=>{
    const dot=(c,x,y,z,r,h=r,d=r)=>add(detail,c,x,y,z,r,h,d)
    add(face,fur,0,0,0,.61,.57,.55,Math.PI/2)
    for(const s of [-1,1]){
      if(i===5)ball(dark,.194*s,-.037,.636,.176,.163,.083,-.37*s)
      if(i===6)ball(white,.249*s,.115,.663,.111,.042,.037,s*.341)
      ball(0xff907e,.297*s,-.141,.638,.074,.046,.036)
      dot(white,.28*s,-.125,.67,.014)
      ball(white,.179*s,-.03,.687,.113,.128,.051)
      ball(0x221530,.178*s,-.023,.711,.096,.119,.06)
      ball(iris,.178*s,-.054,.736,.082,.083,.042)
      ball(0x11162f,.178*s,-.018,.755,.066,.09,.039)
      dot(white,.178*s-.027,.021,.788,.034)
      dot(white,.178*s+.036,-.039,.789,.017)
      if(i!==4)ball(muzzle,.076*s,-.183,.7,.122,.103,.081)
      if(i!==4)ball(0x522033,.037*s,-.215,.778,.051,.014,.014,s*.3)
      if(i===0 || i===2){
        for(const y of [-.09,-.19]) box(0x623623,.35*s,y,.58,.131,.027,.036,0,s*.8,s*(y>-.15?.21:-.21))
      }
      if(i===0)ball(0xb05624,.141*s,.234,.613,.04,.091,.035,s*.15)
      if(i===1)ball(0xc78a76,.187*s,.131,.674,.058,.019,.027,s*.14)
      if(i===2)ball(0xfff1ce,.208*s,.143,.653,.075,.023,.031,s*.24)
      if(i===3)ball(0xeab585,.179*s,.132,.674,.067,.021,.028,s*.18)
    }
    if(i===7)ball(dark,0,-.119,.76,.094,.141,.094)
    else if(i!==4)ball(0x361d2f,0,-.133,.781,.065,.047,.038)
    if(i===4)ball(0x392037,0,-.205,.695,.102,.046,.028)
    else ball(0x602235,0,-.24,.763,.049,.044,.028)
    if(i===4)dot(0xff8e8e,0,-.22,.719,.047,.019,.013)
    else dot(0xff8e8e,0,-.254,.787,.032,.019,.012)
  },matte)
  head.rotation.x=-.49
  build(body,({box,ball})=>{
    box(dark,0,.548,-.239,.626,.54,.38)
    box(color,0,.558,-.27,.55,.45,.36)
    ball(suit,0,.475,0,.348,.353,.293)
    ball(color,0,.627,0,.377,.123,.325)
    for(const s of [-1,1]) box(dark,.181*s,.51,.234,.057,.34,.055)
    box(white,0,.496,.285,.038,.27,.027)
    box(dark,0,.324,.246,.516,.116,.091)
    box(color,0,.325,.294,.178,.084,.038)
    box(white,0,.326,.315,.084,.037,.014)
    for(const s of [-1,1]){
      box(white,.183*s,.531,.265,.068,.076,.025)
      box(dark,.16*s,.578,-.456,.094,.3,.056)
      box(white,.16*s,.646,-.488,.068,.067,.019)
    }
  })
  const badge=build(body,({add})=>add(starGeometry(),0xffdf22,0,.456,.378,.57,.57,.57,-.65),glow)
  const limbs=[-1,1].map(s=>{
    const arm=group(body,s*.325,.56,0)
    build(arm,({ball})=>{
      ball(suit,s*.07,-.10,0,.127,.181,.135,-s*.3)
      ball(color,s*.098,-.179,0,.142,.085,.14)
      ball(white,s*.098,-.164,0,.145,.039,.143)
      ball(dark,s*.125,-.256,.025,.144,.145,.149)
      ball(dark,s*.071,-.238,.128,.081,.081,.069)
    })
    const leg=group(body,s*.158,.27,0)
    build(leg,({ball,box})=>{
      ball(dark,0,-.044,0,.137,.151,.14)
      box(dark,0,-.178,.046,.265,.18,.364)
      box(color,0,-.155,.05,.251,.063,.372)
      box(white,0,-.233,.047,.273,.048,.37)
    })
    return {arm,leg,s}
  })
  const shadow=new T.Mesh(new T.CircleGeometry(.55,24),new T.MeshBasicMaterial({color:0x101634,transparent:true,opacity:.35,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  scene.add(shadow)
  // Apply after the board pose. The wave fades out at both ends.
  function gesture(t,age=Infinity){
    const wave=age>0&&age<.95?Math.sin(Math.PI*age/.95):0
    const side=i%2?1:-1
    head.rotation.z+=side*.12*wave
    head.rotation.y=.052*Math.sin(t*1.8+i)-side*.17*wave
    for(const {arm,s} of limbs){
      arm.rotation.x=-.1*Math.sin(t*2+i+s)
      arm.position.z=s===side?.19*wave:0
      if(s===side&&wave){
        arm.rotation.z+=s*wave*(1.18+.27*Math.sin(age*17))
        arm.rotation.x-=1.05*wave
      }
    }
  }
  return {root,body,head,limbs,badge,shadow,gesture,fx:playerFX(scene,i)}
}
