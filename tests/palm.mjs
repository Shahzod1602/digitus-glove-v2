import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {tracker,decode} from '../sim/tracking.js'

const axes=[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)]
const up=axes[2]
const turn=(axis,deg)=>new Quaternion().setFromAxisAngle(axis,deg*Math.PI/180)
function sample(q,omega){
  const g=up.clone().applyQuaternion(q.clone().invert())
  const gyro=omega.clone().add(new Vector3(2,-3,1))
  return [...gyro.toArray().map(x=>x*131),...g.toArray().map(x=>x*16384)]
    .map(n=>(Math.round(n)&65535).toString(16).padStart(4,'0')).join('')
}
for(const axis of axes){
  const track=tracker()
  let ms=0
  function feed(palm,rate,bend=0){
    const raw=sample(palm,axis.clone().multiplyScalar(rate))
    const index=sample(palm.clone().multiply(turn(axes[0],bend)),new Vector3())
    const result=track(decode('DG1,'+ms+','+raw.repeat(2)+(bend?index:raw)+raw.repeat(3)))
    ms+=20
    return result
  }
  for(let j=0;j<160;j++)feed(new Quaternion(),0)
  for(let j=1;j<=100;j++){
    const pose=turn(axis,j*1.8)
    const result=feed(pose,90)
    assert.ok(result.palm.angleTo(pose)<.01)
    assert.deepEqual(result.angles,[0,0,0,0,0])
  }
  const flipped=turn(axis,180)
  let result
  for(let j=0;j<150;j++)result=feed(flipped,0,60)
  assert.deepEqual(result.angles,[0,29,0,0,0])
}
console.log('Three axes, 180-degree turn, common rotation and independent bend passed')
