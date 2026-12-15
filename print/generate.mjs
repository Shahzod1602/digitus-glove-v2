import assert from 'node:assert/strict'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import Module from 'manifold-3d'
import {zipSync} from 'fflate'
import {Vector3} from 'three'

const kernel = await Module()
kernel.setup()
const {Manifold} = kernel
const directory = new URL('./', import.meta.url)
const width = 13
const tongueWidth = 5.4
const forkGap = 6.2
const knuckleRadius = 4.6
const shoulder = 6.4
const bore = 3.4

// Provisional dimensions in mm, based on the proportions of the existing robot hand.
const fingers = [
  {id: 'thumb', name: 'Bosh barmoq', lengths: [36, 26], limits: [45, 75]},
  {id: 'index', name: 'Ko‘rsatkich barmoq', lengths: [34, 26, 21], limits: [55, 75, 65]},
  {id: 'middle', name: 'O‘rta barmoq', lengths: [37, 28, 22], limits: [55, 75, 65]},
  {id: 'ring', name: 'Nomsiz barmoq', lengths: [34, 27, 20], limits: [55, 75, 65]},
  {id: 'little', name: 'Jimjiloq', lengths: [27, 21, 18], limits: [55, 75, 65]},
]

function block(xMin, xMax, depth, thickness, z = 0) {
  return Manifold.cube([xMax - xMin, depth, thickness], true)
    .translate([(xMin + xMax) / 2, 0, z])
}

function cylinder(x, radius, thickness, z = 0) {
  return Manifold.cylinder(thickness, radius, radius, 48, true).translate([x, 0, z])
}

function fork(x) {
  const ear = (width - forkGap) / 2
  return [-1, 1].flatMap(side => {
    const z = side * (forkGap + ear) / 2
    return [
      block(x - shoulder - 1, x, 8, ear, z),
      cylinder(x, knuckleRadius, ear, z),
    ]
  })
}

function pinHole(x) {
  return cylinder(x, bore / 2, width + 2)
}

const base = Manifold.union([block(-24, -shoulder, 9.2, width), ...fork(0)])
  .subtract(Manifold.union([pinHole(0), pinHole(-18.5), pinHole(-9.5)]))

function link(length, fingertip) {
  const noseRadius = 4
  const bodyEnd = fingertip ? length - noseRadius : length - shoulder
  const pieces = [
    cylinder(0, knuckleRadius, tongueWidth),
    block(0, shoulder + 1, 8, tongueWidth),
    block(shoulder, bodyEnd, 8, width),
    ...(fingertip ? [cylinder(bodyEnd, noseRadius, width)] : fork(length)),
  ]
  const solid = Manifold.union(pieces).subtract(pinHole(0))
  return fingertip ? solid : solid.subtract(pinHole(length))
}

function binaryStl({vertProperties, triVerts}) {
  const data = Buffer.alloc(84 + 50 * triVerts.length / 3)
  data.write('Digitus Glove v2 | dimensions in millimeters')
  data.writeUInt32LE(triVerts.length / 3, 80)
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  for (let i = 0; i < triVerts.length; i += 3) {
    const offset = 84 + 50 * i / 3
    a.fromArray(vertProperties, triVerts[i] * 3)
    b.fromArray(vertProperties, triVerts[i + 1] * 3).sub(a)
    c.fromArray(vertProperties, triVerts[i + 2] * 3).sub(a)
    b.cross(c).normalize()
    data.writeFloatLE(b.x, offset)
    data.writeFloatLE(b.y, offset + 4)
    data.writeFloatLE(b.z, offset + 8)
    for (let coord = 0; coord < 9; coord++) {
      const vertex = triVerts[i + Math.floor(coord / 3)] * 3
      data.writeFloatLE(vertProperties[vertex + coord % 3], offset + 12 + coord * 4)
    }
  }
  return data
}

function packed(array) {
  return Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString('base64')
}

function checkTravel(finger, parts) {
  const radians = Math.PI / 180
  for (let percent = 0; percent <= 100; percent++) {
    let x = 0, y = 0, heading = 0
    const posed = parts.map((part, i) => {
      heading -= finger.limits[i] * percent / 100
      const rotated = part.rotate(0, 0, heading)
      const position = rotated.translate([x, y, 0])
      rotated.delete()
      x += finger.lengths[i] * Math.cos(heading * radians)
      y += finger.lengths[i] * Math.sin(heading * radians)
      return position
    })
    const assembly = [base, ...posed]
    for (let i = 0; i < assembly.length; i++) {
      for (let j = i + 1; j < assembly.length; j++) {
        const overlap = assembly[i].intersect(assembly[j])
        const volume = overlap.volume()
        overlap.delete()
        assert(volume < 1e-5, `${finger.id} collides at ${percent}% (parts ${i} and ${j})`)
      }
    }
    posed.forEach(part => part.delete())
  }
}

const archive = {'README.txt': await readFile(new URL('README.md', directory))}
const preview = {}
await mkdir(new URL('stl/', directory), {recursive: true})

async function exportPart(id, solid) {
  assert.equal(solid.status(), 'NoError', id)
  assert(solid.volume() > 0, id)
  const components = solid.decompose()
  assert.equal(components.length, 1, id)
  components.forEach(component => component.delete())

  const mesh = solid.getMesh()
  preview[id] = {
    positions: packed(mesh.vertProperties),
    indices: packed(mesh.triVerts),
  }
  const bed = solid.translate([0, 0, -solid.boundingBox().min[2]])
  const path = `stl/${id}.stl`
  archive[path] = binaryStl(bed.getMesh())
  bed.delete()
  await writeFile(new URL(path, directory), archive[path])
}

await exportPart('base', base)
for (const finger of fingers) {
  const parts = finger.lengths.map((length, i) => link(length, i === finger.lengths.length - 1))
  checkTravel(finger, parts)
  for (let i = 0; i < parts.length; i++) {
    await exportPart(`${finger.id}-${i + 1}`, parts[i])
    parts[i].delete()
  }
  console.log(`${finger.id}: verified 101 poses`)
}
base.delete()
await writeFile(new URL('geometry.json', directory), JSON.stringify({fingers, meshes: preview}) + '\n')
await writeFile(new URL('digitus-fingers.zip', directory), zipSync(archive))
