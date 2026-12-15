import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {opposeThumb} from '../sim/thumb.js'
import {jointAngles} from '../sim/robot.js'

function pose(command,index){
  const base=new Group()
  base.position.set(-1.46,-1.28,0)
  const [first,last]=jointAngles(command,[45,25])
  opposeThumb(base,.88,command,index,first)
  base.rotateX(-first*Math.PI/180)
  const hinge=new Vector3(0,1.42,0).applyQuaternion(base.quaternion).add(base.position)
  base.rotateX(-last*Math.PI/180)
  const tip=new Vector3(0,1.03,0).applyQuaternion(base.quaternion).add(hinge)
  return {hinge,tip}
}

// Glove photo at 30°: thumb crosses the palm below the little finger.
for(const command of [30,32]){
  const {hinge,tip}=pose(command,0)
  assert.ok(tip.x>.7 && tip.x<1.2 && tip.y>-.65 && tip.y<0)
  assert.ok(hinge.z<-1 && tip.z<-1 && tip.z>-1.6)
  assert.ok(tip.distanceTo(pose(command,10).tip)<1e-6)
}
for(let command=0;command<=70;command++){
  for(const index of [0,20,45,70]){
    const {hinge,tip}=pose(command,index)
    assert.ok(tip.y>hinge.y,'thumb tip turned toward wrist at '+command+' / '+index)
  }
}
