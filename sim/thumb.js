import {Matrix4,Quaternion,Vector3} from 'three'

// The thumb rotates out of the palm plane before bending across it.
// Local +Y follows the first segment. Local -Z points toward the pad.
function orientation(direction,pad){
  const y=direction.normalize()
  const x=pad.cross(y).normalize()
  const z=x.clone().cross(y)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z))
}
// With the fingers extended, the glove reads 30° when the thumb lies
// across the palm. Swing clear of the palm edge before turning inward.
const lift=orientation(new Vector3(-.18,.59,-.79),new Vector3(.94,.33,.03))
const across=orientation(new Vector3(.89,.35,-.30),new Vector3(.32,-.18,.94))
const closed=orientation(new Vector3(.94,.10,-.33),new Vector3(.33,-.08,.94))
const fist=orientation(new Vector3(.24,.17,-.96),new Vector3(.90,.19,.35))
const axis=new Vector3(1,0,0)
const zAxis=new Vector3(0,0,1)
const end=new Quaternion()
const undoFlex=new Quaternion()

export function opposeThumb(base,spread,command,indexCommand,flex){
  const reach=Math.min(1,Math.max(0,command/30))
  const curl=Math.max(0,Math.min(1,(command-30)/40))
  const clearance=Math.max(0,Math.min(1,(indexCommand-10)/35))
  base.position.z=-.74*Math.sin(reach*Math.PI/2)
  end.copy(across).slerp(closed,curl).slerp(fist,clearance)
  base.quaternion.setFromAxisAngle(zAxis,spread)
  if(reach<.5)base.quaternion.slerp(lift,reach*2)
  else base.quaternion.copy(lift).slerp(end,reach*2-1)
  // The first hinge adds its own flexion after the base has turned.
  base.quaternion.multiply(undoFlex.setFromAxisAngle(axis,flex*Math.PI/180))
}
