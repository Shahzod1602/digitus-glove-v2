import * as T from 'three'

// Knit pattern in rest-pose coordinates, so it follows the fingers when bent.
function knit(){
  const n=64, pixels=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n
    const rib=Math.sin(2*Math.PI*(u*2))
    const stitch=Math.cos(2*Math.PI*(v*2+.35*Math.abs(rib)))
    const value=175+46*stitch+30*rib
    pixels.set([value,value,value,255],(y*n+x)*4)
  }
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function makeGlove(hand,body,sensors){
  const map=knit()
  const fabric=new T.MeshStandardMaterial({
    color:0x292c31,roughness:.86,map,bumpMap:map,bumpScale:.009
  })
  const geo=body.geometry.clone()
  const {position,normal}=geo.attributes
  const uv=new Float32Array(position.count*2)
  for(let i=0;i<position.count;i++){
    const p=new T.Vector3().fromBufferAttribute(position,i)
    p.addScaledVector(new T.Vector3().fromBufferAttribute(normal,i),.04)
    position.setXYZ(i,p.x,p.y,p.z)
    uv[2*i]=(p.x+.36*p.z)*10
    uv[2*i+1]=(p.y+.22*p.z)*10
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  const glove=new T.SkinnedMesh(geo,fabric)
  glove.bind(body.skeleton,body.bindMatrix)
  glove.frustumCulled=false
  hand.add(glove)
  // Locate each mount on the outer fabric in the open pose. The sensor's
  // parent is the corresponding phalanx, so its mounting depth stays local.
  const surface=new T.Mesh(geo,fabric)
  const local=new T.Matrix4().copy(hand.matrixWorld).invert()
  for(const {g} of sensors){
    const p=g.getWorldPosition(new T.Vector3()).applyMatrix4(local)
    p.z=2
    const hit=new T.Raycaster(p,new T.Vector3(0,0,-1)).intersectObject(surface,false)[0]
    g.userData.gloveZ=hit.point.z+.045*g.scale.x
  }
  const cuff=new T.Group()
  hand.add(cuff)
  const band=new T.MeshStandardMaterial({color:0x14171b,roughness:.86})
  const piping=new T.MeshStandardMaterial({color:0x474e52,roughness:.85})
  function ring(y,height,r,mat){
    const part=new T.Mesh(new T.CylinderGeometry(r,r,height,72),mat)
    part.scale.z=.58
    part.position.y=y
    cuff.add(part)
  }
  ring(-3.02,.72,1.145,band)
  for(const y of [-3.34,-2.70])ring(y,.028,1.152,piping)
  const thread=new T.MeshStandardMaterial({color:0xb6f267})
  for(let i=-2;i<=2;i++){
    const mark=new T.Mesh(new T.CapsuleGeometry(.021,[.05,.14,.21,.13,.04][i+2],4,8),thread)
    mark.position.set(i*.098,-3.02,.665-.0025*i*i)
    cuff.add(mark)
  }
  return [glove,cuff]
}
