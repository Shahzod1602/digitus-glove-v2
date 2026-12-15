import * as T from 'three'
import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js'

// Build one continuous surface in the open pose. The existing joint hierarchy
// then deforms it on the GPU, including when the user switches models mid-pose.
const clamp = x => Math.max(0,Math.min(1,x))
const blend = (a,b,k) => Math.max(a,b)+Math.max(0,k-Math.abs(a-b))**2/(4*k)
const smooth = (x,r) => {
  const t=clamp(.5+.5*x/r)
  return t*t*(3-2*t)
}

export function makeHuman(hand,fingers){
  const bones=[hand]
  const digits=fingers.map(({base,spread,width,lengths,joints,thumb})=>{
    const start=bones.length
    bones.push(...joints)
    const end=lengths.reduce((a,b)=>a+b)
    const sin=Math.sin(spread),cos=Math.cos(spread)
    const x=base.position.x,y=base.position.y
    const radius=width*.49
    return {start,end,lengths,radius,thumb,
      along:(u,v)=>(v-y)*cos-(u-x)*sin,
      across:(u,v)=>(u-x)*cos+(v-y)*sin}
  })
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.68})
  const n=104, scale=[3.95,4.25,1.65]
  const surface=new MarchingCubes(n,skin,false,false,95000)
  surface.isolation=0
  const field=surface.field
  for(let j=0;j<n;j++){
    const y=(2*j/n-1)*scale[1]
    for(let i=0;i<n;i++){
      const x=(2*i/n-1)*scale[0]
      const local=[]
      for(const d of digits){
        const v=d.along(x,y),u=d.across(x,y)
        if(Math.abs(u)>.62 || v<-.65 || v>d.end+.18)continue
        const t=clamp(v/d.end)
        const r=d.radius*(1-.25*t+.06*Math.cos(2*Math.PI*v/d.lengths[0]))
        const dy=Math.max(-v,v-d.end+r,0)
        local.push([u*u+dy*dy,r,v,d.thumb])
      }
      for(let k=0;k<n;k++){
        const z=(2*k/n-1)*scale[2]
        // Rounded metacarpals, heel, thenar pad, and wrist.
        const ell=(cx,cy,cz,a,b,c)=>c*(1-Math.sqrt(((x-cx)/a)**2+((y-cy)/b)**2+((z-cz)/c)**2))
        const edge=Math.max(0,Math.abs(x)-.96)
        const top=.02-.09*x-.09*x*x
        const dy=Math.max(y-top,-1.43-y,0)
        let f=.46-Math.sqrt(edge*edge*.81+dy*dy+(z+.025*x*x)**2+.016*x*x)
        f=blend(f,ell(-.02,-1.66,0,1.39,1.26,.52),.14)
        f=blend(f,ell(-.93,-1.38,-.18,.76,1.08,.57),.2)
        f=blend(f,ell(.87,-1.37,-.19,.56,1.07,.35),.16)
        f=blend(f,.53-Math.sqrt((x*.52)**2+z*z+Math.max(y+2.26,-3.13-y,0)**2*4),.17)
        for(const [dist,r,v,thumb] of local){
          const digit=r-Math.sqrt(dist+(z*1.04)**2)
          f=blend(f,digit,thumb?.22:v<.42?.11:.018)
        }
        field[i+n*(j+n*k)]=f
      }
    }
  }
  surface.update()
  const geometry=new T.BufferGeometry()
  const count=surface.count
  for(const key of ['position','normal']){
    const array=surface.geometry.attributes[key].array.slice(0,3*count)
    for(let i=0;i<array.length;i++)array[i]*=key==='position'?scale[i%3]:1/scale[i%3]
    geometry.setAttribute(key,new T.BufferAttribute(array,3))
  }
  surface.geometry.dispose()
  geometry.normalizeNormals()
  const pos=geometry.attributes.position
  const weights=new Float32Array(count*4),indices=new Uint16Array(count*4)
  const colors=new Float32Array(count*3)
  const baseColor=new T.Color(0xc48765),rose=new T.Color(0xcd735c),color=new T.Color()
  for(let i=0;i<count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    weights[i*4]=1
    let best=Infinity,nearest,second=Infinity,neighbor
    for(const d of digits){
      const v=d.along(x,y)
      const dist=d.across(x,y)**2+Math.max(-v,v-d.end,0)**2
      if(dist<best){
        second=best;neighbor=nearest
        best=dist;nearest=d
      }else if(dist<second){second=dist;neighbor=d}
    }
    const d=nearest,v=d.along(x,y)
    let offset=0,shade=1,flush=0
    if(best<.75){
      for(let j=0;j<d.lengths.length;j++){
        const delta=v-offset
        const radius=j===0?.56:.35
        if(delta>=-radius){
          const a=smooth(delta,radius)
          indices[i*4]=j===0?0:d.start+j-1
          indices[i*4+1]=d.start+j
          weights[i*4]=1-a
          weights[i*4+1]=a
        }
        flush+=.32*Math.exp(-32*delta*delta)
        if(j && z>.12){
          shade-=.115*Math.exp(-((delta/.046)**2))
          shade-=.06*Math.exp(-(((delta+.105)/.035)**2))
        }
        offset+=d.lengths[j]
      }
      // Blend across the webbing so adjacent roots can bend independently.
      if(v<.62 && second-best<.14){
        const t=.5*(1-smooth(second-best-.07,.07))
        const b=t*smooth(neighbor.along(x,y),.56)
        weights[i*4+1]*=1-t
        indices[i*4+2]=neighbor.start
        weights[i*4+2]=b
        weights[i*4]=1-b-weights[i*4+1]
      }
      flush+=.48*smooth(v-d.end+.5,.32)
    }
    color.copy(baseColor).lerp(rose,flush).multiplyScalar(shade).toArray(colors,3*i)
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  geometry.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
  geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  const mesh=new T.SkinnedMesh(geometry,skin)
  hand.add(mesh)
  hand.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton(bones))
  mesh.frustumCulled=false
  const nails=[]
  const nailMat=new T.MeshStandardMaterial({color:0xe7aa91,roughness:.36})
  for(const {joints,width,lengths,thumb} of fingers){
    const nail=new T.Mesh(new T.SphereGeometry(1,28,16),nailMat)
    const w=width*.49
    nail.scale.set(w*.54,w*.73,w*.14)
    nail.position.set(0,lengths.at(-1)-w*.99,w*.655)
    nail.rotation.x=-.16
    if(thumb){
      nail.rotation.y=.52
      nail.position.x=w*.31
      nail.position.z=w*.55
    }
    joints.at(-1).add(nail)
    nails.push(nail)
  }
  return [mesh,...nails]
}
