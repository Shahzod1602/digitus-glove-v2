import {opposeThumb} from './thumb.js'
import {connectGlove} from './serial.js'
import {makeGlove} from './glove-material.js'
import {makeHuman} from './human.js'
import {palmContact,robotDiagram,jointAngles} from './robot.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'

const $=s=>document.querySelector(s), view=$('#scene')
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
view.append(renderer.domElement)
const scene=new T.Scene(), camera=new T.OrthographicCamera(-5,5,5,-5,.1,100)
camera.up.set(0,0,1)
const controls=new OrbitControls(camera,renderer.domElement)
controls.enablePan=false
controls.minZoom=.65
controls.maxZoom=2.4
function center(palmView=false){
  camera.position.set(palmView?8:16,.32,palmView?-17:11.2)
  camera.zoom=1
  controls.target.set(0,.32,-.4)
  controls.update()
  camera.updateProjectionMatrix()
}
center()
$('#center').onclick=()=>center(model==='robot')
new ResizeObserver(()=>{
  const w=view.clientWidth,h=view.clientHeight,unit=Math.min(h/9.8,w/9.5)
  Object.assign(camera,{left:-w/2/unit,right:w/2/unit,top:h/2/unit,bottom:-h/2/unit})
  camera.updateProjectionMatrix()
  renderer.setSize(w,h)
}).observe(view)
scene.add(new T.HemisphereLight(0xf6ffff,0x8c98ad,1.65))
function light(x,y,z,color,power){
  const l=new T.DirectionalLight(color,power)
  l.position.set(x,y,z);scene.add(l)
}
light(-5,7,6,0xfff7e8,2.45)
light(4,1,-4,0x9ce9ff,3.2)
const material=(color,metalness=.15)=>new T.MeshStandardMaterial({color,metalness,roughness:.48})
const shell=material(0xe0e5e2), dark=material(0x1d262d), rubber=material(0x39454e), steel=material(0x7e9399,.62)
const lime=material(0xb6fd46),blue=material(0x38caff)
function add(parent,obj,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);return obj
}
function box(parent,m,x,y,z,w,h,d,r=.06){
  return add(parent,new T.Mesh(new RoundedBoxGeometry(w,h,d,4,r),m),x,y,z)
}
function oval(parent,m,x,y,z,w,h,d){
  const o=add(parent,new T.Mesh(new T.SphereGeometry(1,32,20),m),x,y,z)
  o.scale.set(w,h,d);return o
}
const sensors=[]
function chip(parent,m,y,z,size){
  const g=add(parent,new T.Group(),0,y,z)

  g.scale.setScalar(size)
  box(g,dark,0,0,0,.46,.58,.1)
  const board=box(g,m,0,0,.054,.39,.51,.055,.035)
  sensors.push({g,z,board})
  box(g,dark,0,.02,.089,.205,.205,.043,.018)
  for(let i=-1;i<=1;i++)box(g,steel,i*.09,-.17,.084,.048,.056,.01,.004)
}
// The calibrated palm is parallel to XY. The reference grid stays fixed in space.
const table=new T.GridHelper(10,20,0x829b9b,0x657e80)
table.rotation.x=Math.PI/2
table.position.set(0,.32,-.81)
table.material.transparent=true
table.material.depthWrite=false
scene.add(table)
const hand=add(scene,new T.Group(),0,.12)
// Mirror the anatomy locally, before applying the physical palm orientation.
hand.scale.x=-1
const restPose=hand.quaternion.clone()
const goalPose=restPose.clone()
// Rounded palm and a layered wrist cuff
box(hand,dark,0,-1.12,0,3.05,3.02,.94,.44)
box(hand,shell,0,-1.06,.075,3.04,2.82,.96,.43)
box(hand,rubber,0,-1.32,-.33,2.77,2.5,.56,.28)
box(hand,dark,0,-2.76,0,2.36,1.26,1.03,.32)
box(hand,rubber,0,-2.91,0,2.59,.89,1.19,.23)
box(hand,dark,0,-2.92,0,2.64,.61,1.24,.18)
box(hand,steel,0,-2.92,.62,1.1,.46,.14)
box(hand,dark,0,-2.92,.69,.98,.37,.1)
for(let i=-2;i<=2;i++)box(hand,lime,i*.12,-2.92,.747,.05,[.1,.19,.26,.19,.1][i+2],.02)
for(const x of [-1.08,-.36,.36,1.08]){
  const line=new T.CatmullRomCurve3([new T.Vector3(x,.12,.4),new T.Vector3(x,-.39,.55),new T.Vector3(x*.55,-1,.56),new T.Vector3(x*.22,-1.44,.56)])
  add(hand,new T.Mesh(new T.TubeGeometry(line,24,.024,8,false),steel))
}
box(hand,rubber,0,-1.39,.55,1.02,1.13,.18,.09)
chip(hand,blue,-1.39,.67,1.48)
const fingers=[]
function finger(x,y,spread,width,lengths,closedBend,color,thumb=false){
  const base=add(hand,new T.Group(),x,y,0)
  base.rotation.z=spread
  const joints=[]
  let parent=base,offset=0
  lengths.forEach((len,i)=>{
    const joint=add(parent,new T.Bone(),0,offset)
    joints.push(joint)
    const w=width*(1-.065*i),tip=i===lengths.length-1
    oval(joint,dark,0,0,0,w*.49,w*.49,w*.49)
    box(joint,rubber,0,len*.47,0,w*.92,len,w*.94,w*.39)
    box(joint,shell,0,len*.53,.042,w,len-.105,w*.93,w*(tip?.44:.32))
    box(joint,dark,0,len*.55,-w*.38,w*.78,len*.72,.19,.09)
    if(i === (thumb ? 0 : 1))chip(joint,color,len*.5,w*.465+.05,w*1.2)
    if(tip)for(let k=0;k<2;k++)box(joint,steel,0,len*(.35+.1*k),w*.463+.04,w*.44,.023,.016,.008)
    parent=joint;offset=len
  })
  fingers.push({base,joints,thumb,spread,width,lengths,closedBend})
}
oval(hand,shell,-1.28,-1.4,0,.56,.89,.55).rotation.z=.45
// Final bends place each differently sized fingertip on the palm surface.
finger(-1.46,-1.28,.88,.77,[1.42,1.03],[45,25],lime,true)
finger(-1.08,.13,.115,.685,[1.35,1.03,.83],[62,106,86],lime)
finger(-.36,.22,.028,.705,[1.48,1.13,.89],[64,110,68.4],lime)
finger(.36,.15,-.07,.68,[1.37,1.06,.81],[60,110,68.1],lime)
finger(1.06,-.06,-.18,.595,[1.09,.84,.72],[60,96,81.8],blue)
const robot=[]
hand.traverse(obj=>{
  if(obj.isMesh && !sensors.some(({g})=>obj.parent===g))robot.push(obj)
})
const human=makeHuman(hand,fingers)
const glove=makeGlove(hand,human[0],sensors)
const models={glove,human,robot}
// Match each fingertip to the palm of the rendered mesh. The fabric offsets
// the skin surface, so the glove and bare hand have different contact poses.
const contactBends={
  robot:fingers.map(finger=>finger.closedBend),
  human:[[45,25],[62,110,86],[62,118,68.4],[60,118,70.1],[62,104,79.8]],
  glove:[[45,25],[64,104,90],[66,112,68.4],[60,114,72.1],[60,100,81.8]]
}
const mechanism=$('#robot-mechanism'), robotPicker=$('#robot-finger')
const drawRobot=robotDiagram($('#robot-diagram'))
let model, sensorCount=6
function showSensors(){
  sensors.forEach(({g},i)=>{
    g.visible=model!=='robot' && (i!==0 || sensorCount!==4) && (i!==5 || sensorCount===6)
  })
}
function chooseModel(name){
  const robotActive=name==='robot'
  if(robotActive!==(model==='robot'))center(robotActive)
  model=name
  for(const [id,parts] of Object.entries(models)){
    parts.forEach(obj=>obj.visible=id===name)
    $('#'+id).setAttribute('aria-pressed',String(id===name))
  }
  sensors.forEach(({g,z},i)=>{
    g.position.z=name==='glove'?g.userData.gloveZ:name==='human'?(i===0?.56:z-.055):z
  })
  $('.heading h1').textContent=robotActive?'Left robotic hand':'Left hand'
  mechanism.hidden=!robotActive
  $('#sensor-details').hidden=robotActive
  showSensors()
  sync()
}
for(const id of Object.keys(models))$('#'+id).onclick=()=>chooseModel(id)
const poses=[[0,0,0,0,0],Array(5).fill(palmContact),[55,0,85,90,90],[55,0,0,90,90]]
const robotPoses=poses.map(pose=>pose.map(angle=>Math.min(angle,palmContact)))
let playing=false,start=0,target=poses[0].slice(),angles=target.slice()
const inputs=['Thumb','Index','Middle','Ring','Little finger'].map((name,i)=>{
  const row=document.createElement('div')
  row.innerHTML='<label for="f'+i+'">'+name+'<output></output></label><input id="f'+i+'" type="range" min="0" max="90" value="0">'
  $('#controls').append(row)
  const input=row.lastElementChild
  robotPicker.add(new Option(name,String(i)))
  input.onfocus=()=>{if(model==='robot')selectRobotFinger(i)}
  input.oninput=()=>{stop();target[i]=+input.value;sync()}
  return input
})
function selectRobotFinger(index){
  robotPicker.value=index
  inputs.forEach((input,i)=>input.parentElement.classList.toggle('selected',i===index))
}
robotPicker.onchange=()=>selectRobotFinger(robotPicker.selectedIndex)
selectRobotFinger(1)
function openLinkedModel(){chooseModel(location.hash==='#robot'?'robot':'glove')}
window.addEventListener('hashchange',openLinkedModel)
const buttons=[...document.querySelectorAll('[data-pose]')]
function currentPoses(){return model==='robot'?robotPoses:poses}
function sync(){
  const limit=model==='robot'?palmContact:90
  inputs.forEach((input,i)=>{
    const command=Math.min(target[i],limit)
    input.max=limit
    input.value=command
    input.style.setProperty('--value',command/limit*100+'%')
    input.previousElementSibling.lastElementChild.value=command+'°'
  })
  buttons.forEach((b,i)=>b.classList.toggle('active',target.every((a,j)=>Math.min(a,limit)===currentPoses()[i][j])))
}
function stop(){playing=false;$('#play').textContent='▶  Play animation'}
buttons.forEach((b,i)=>b.onclick=()=>{stop();target=currentPoses()[i].slice();sync()})
function setIds(ids){
  const order=[4,3,2,1,0,5]
  sensors.forEach(({board},i)=>board.material=ids[order[i]]==='70'?lime:blue)
  const labels=document.querySelectorAll('.info div span')
  labels[0].textContent=ids.filter(id=>id==='70').length
  labels[1].textContent=ids.filter(id=>id==='68').length
}
function setCount(count){
  if(sensorCount===count)return
  sensorCount=count
  const missing=count<6
  showSensors()
  inputs[4].parentElement.hidden=missing
  robotPicker.options[4].disabled=missing
  if(missing && robotPicker.selectedIndex===4)selectRobotFinger(1)
  $('.info .blue').parentElement.querySelector('span').textContent=(count-4)
  $('.info + p').textContent=count===4?
    'No palm or little finger sensor. Keep your palm still while bending the other four fingers.':missing?
    'Tracking the palm and four fingers. The little finger stays open because it has no sensor.':
    'Each finger has one sensor. The sensor on the back of the hand tracks palm rotation. Joint angles are estimates.'
  if(missing){target[4]=0;sync()}
}
let live=false
const calibrate=connectGlove(active=>{
  live=active
  goalPose.copy(restPose)
  if(!active){setCount(6);setIds(['70','70','70','70','68','68'])}
  if(active){stop();center(model==='robot')}
  for(const el of [...inputs,...buttons,$('#play')])el.disabled=active
  $('.heading small').innerHTML='<i></i> '+(active?'USB':'SIMULATION')
  $('.info small').textContent=active?'USB SENSORS':'VIRTUAL SENSORS'
  $('#reset').textContent=active?'Calibrate':'↺  Reset'
  $('#reset').title=active?'Hold your hand flat':'Reset all angles'
},(values,palm)=>{
  goalPose.multiplyQuaternions(restPose,palm)
  target=values.concat(Array(5-values.length).fill(0))
  sync()
},setCount,setIds)
$('#reset').onclick=()=>{
  center(model==='robot')
  goalPose.copy(restPose)
  if(live)calibrate()
  else buttons[0].click()
}
$('#play').onclick=()=>{
  if(playing)return stop()
  playing=true;start=performance.now()
  $('#play').textContent='Ⅱ  Stop animation'
}
openLinkedModel()
const palmLabel=$('#palm-angle')
let last=0
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.1,(now-last)/1000);last=now
  hand.quaternion.slerp(goalPose,1-Math.exp(-22*dt))
  if(playing){
    const phase=Math.max(0,now-start)/1650
    const sequence=currentPoses()
    const i=Math.floor(phase)%sequence.length,t=.5-.5*Math.cos(Math.PI*(phase%1))
    target=sequence[i].map((a,j)=>Math.round(a+(sequence[(i+1)%sequence.length][j]-a)*t))
    sync()
  }
  fingers.forEach((_,i)=>{
    const goal=Math.min(target[i],palmContact)
    const delta=goal-angles[i]
    const step=150*dt
    angles[i]+=model==='robot'?T.MathUtils.clamp(delta,-step,step):
      Math.abs(delta)<.01?delta:delta*(1-Math.exp(-14*dt))
  })
  fingers.forEach(({base,joints,thumb,spread},i)=>{
    const bend=jointAngles(angles[i],contactBends[model][i])
    if(thumb)opposeThumb(base,spread,angles[i],angles[1],bend[0])
    joints.forEach((joint,j)=>joint.rotation.x=-T.MathUtils.degToRad(bend[j]))
  })
  if(model==='robot'){
    const selected=robotPicker.selectedIndex
    drawRobot(fingers[selected],angles[selected])
  }
  const q=hand.quaternion
  const tilt=Math.acos(T.MathUtils.clamp(1-2*(q.x*q.x+q.y*q.y),-1,1))
  const angleText='Palm · '+Math.round(tilt*180/Math.PI)+'°'
  if(palmLabel.textContent!==angleText)palmLabel.textContent=angleText
  // Fade the reference plane as the hand turns or fingers curl below it.
  table.material.opacity=.28*Math.max(0,1-tilt*3-Math.max(...angles)/30)
  renderer.render(scene,camera)
})
