import {Quaternion,Vector3} from 'three'

// Board axes: X across the finger, Y toward the fingertip, Z outward.
const degrees=180/Math.PI
const wrap=x=>x-360*Math.floor((x+180)/360)
export function decode(line){
  const match=/^DG[14],(\d{1,12}),([\da-f]{96}(?:[\da-f]{24}){0,2})$/i.exec(line)
  if(!match || (line[2]==='4')!==(match[2].length===96))return null
  const readings=[]
  for(let i=0;i<match[2].length;i+=24){
    const values=[]
    for(let j=i;j<i+24;j+=4){
      const n=parseInt(match[2].slice(j,j+4),16)
      values.push(n>=32768?n-65536:n)
    }
    const [gx,gy,gz,ax,ay,az]=values
    readings.push({
      gyro:new Vector3(gx,gy,gz).divideScalar(131),
      up:new Vector3(ax,ay,az).normalize(),
      speed:Math.hypot(gx,gy,gz)/131,
      tilt:Math.atan2(ay,az)*degrees,
      gravity:Math.hypot(ax,ay,az)/16384, projection:Math.hypot(ay,az)/16384
    })
  }
  // DG4 wiring runs from ring to thumb. Normalize before thumb-specific scaling.
  if(readings.length===4)readings.reverse()
  return {ms:Number(match[1]),readings}
}

const vertical=new Vector3(0,0,1)
const identity=new Quaternion()

function sensorState(){
  return {bias:new Vector3(),rest:new Vector3(),mount:new Quaternion(),
    orientation:new Quaternion(),motion:new Quaternion(),zero:0,blind:0}
}

// Orientation maps sensor coordinates into the gravity-aligned calibration frame.
function updateOrientation(s,r,dt){
  const omega=r.gyro.clone().sub(s.bias)
  const speed=omega.length()
  if(speed>.25){
    const step=new Quaternion().setFromAxisAngle(omega.normalize(),speed*dt/degrees)
    s.orientation.multiply(step).normalize()
  }
  if(Math.abs(r.gravity-1)<.14 && speed<95){
    const measured=r.up.clone().applyQuaternion(s.orientation)
    const correction=new Quaternion().setFromUnitVectors(measured,vertical)
    correction.slerp(identity,Math.exp(-dt/.32))
    s.orientation.premultiply(correction).normalize()
    s.blind=0
  }else{
    s.blind+=dt
  }
  // Remove each board's mounting tilt, including the palm's.
  s.motion.multiplyQuaternions(s.orientation,s.mount)
}

export function tracker(){
  let size=0,last=null,count=0,still=0,ready=false
  let state=[]
  function reset(){
    ready=false
    still=count=0
    state=Array.from({length:6},sensorState)
  }
  return ({ms,readings})=>{
    const dt=last===null?0:(ms-last)/1000
    if(dt<0 || dt>.25 || size!==readings.length)reset()
    size=readings.length
    if(ms===last)return
    last=ms
    if(!ready){
      // Only the palm needs to be flat. Finger mount angles vary.
      const unstable=readings.some((r,i)=>r.speed>12 || Math.abs(r.gravity-1)>.12 ||
        (size===4 || i>0 ? r.projection<.35 || (count>0 && Math.abs(wrap(r.tilt-state[i].zero))>5)
                  : r.projection<.75 || Math.abs(r.tilt)>35))
      if(unstable){
        reset()
        return {status:'Hold your hand still, palm down.'}
      }
      if(count)still+=dt
      count++
      readings.forEach((r,i)=>{
        const s=state[i]
        s.bias.lerp(r.gyro,1/count)
        s.rest.lerp(r.up,1/count)
        s.zero+=wrap(r.tilt-s.zero)/count
      })
      if(still<3 || count<30)return {status:'Hold your hand flat · '+Math.ceil(3-still)+' s'}
      readings.forEach((_,i)=>{
        const s=state[i]
        s.orientation.setFromUnitVectors(s.rest.normalize(),vertical)
        s.mount.copy(s.orientation).invert()
      })
      ready=true
    }
    readings.forEach((r,i)=>updateOrientation(state[i],r,dt))
    const weak=state.some(s=>s.blind>.5)
    const palm=size===4?identity:state[0].motion
    const inverse=palm.clone().invert()
    const angles=state.slice(size===4?0:1,size).map((s,i)=>{
      // Cancel common wrist motion before extracting twist around the flexion axis.
      const relative=new Quaternion().multiplyQuaternions(inverse,s.motion)
      const bend=Math.abs(wrap(2*Math.atan2(relative.x,relative.w)*degrees))
      return Math.round(Math.min(90,bend/(i===0?1.48:2.04)))
    })
    return {angles,palm:palm.clone(),status:weak?'USB · Reduced accuracy':'USB · '+size+' sensors active'}
  }
}
