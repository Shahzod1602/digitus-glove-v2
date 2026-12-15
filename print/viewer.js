import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import data from './geometry.json'

const $ = selector => document.querySelector(selector)
const picker = $('#finger')
const slider = $('#bend')
const scene = new T.Scene()

function start() {
  const viewport = $('#scene')
  const renderer = new T.WebGLRenderer({antialias: true, alpha: true})
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  viewport.append(renderer.domElement)

  const camera = new T.OrthographicCamera(-75, 75, 50, -50, 1, 1000)
  camera.up.set(0, 0, 1)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false
  controls.minZoom = .7
  controls.maxZoom = 3
  const render = () => renderer.render(scene, camera)
  controls.addEventListener('change', render)
  const ground = new T.GridHelper(160, 16, 0x607477, 0x45565d)
  ground.rotation.x = Math.PI / 2
  ground.position.set(25, 0, -79)
  scene.add(ground)
  scene.add(new T.HemisphereLight(0xf0ffff, 0x597673, 2.4))
  for (const [position, color, intensity] of [
    [[20, -55, 100], 0xffedcd, 3],
    [[-30, 85, 30], 0xb4e5ff, 1.8],
  ]) {
    const light = new T.DirectionalLight(color, intensity)
    light.position.set(...position)
    scene.add(light)
  }

  const assembly = new T.Group()
  assembly.rotation.x = Math.PI / 2
  scene.add(assembly)
  const colors = [0x659198, 0xb9d4ce, 0x7ebbb6, 0xbde894]
  const materials = colors.map(color => new T.MeshStandardMaterial({color, flatShading: true, roughness: .56}))
  const steel = new T.MeshStandardMaterial({color: 0x536268, metalness: .48, roughness: .45})
  const bolt = new T.CylinderGeometry(1.5, 1.5, 20, 24).rotateX(Math.PI / 2).translate(0, 0, -2.2)
  const head = new T.CylinderGeometry(2.75, 2.75, 2.6, 24).rotateX(Math.PI / 2).translate(0, 0, 8.55)
  const nut = new T.CylinderGeometry(3.15, 3.15, 4, 6).rotateX(Math.PI / 2).translate(0, 0, -9)
  const meshCache = new Map()

  function mesh(id, material) {
    if (!meshCache.has(id)) {
      const item = data.meshes[id]
      const positions = new Float32Array(Uint8Array.from(atob(item.positions), c => c.charCodeAt(0)).buffer)
      const indices = new Uint32Array(Uint8Array.from(atob(item.indices), c => c.charCodeAt(0)).buffer)
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
      geometry.setIndex(new T.BufferAttribute(indices, 1))
      meshCache.set(id, geometry)
    }
    return new T.Mesh(meshCache.get(id), material)
  }

  let pivots, active
  function update() {
    const percent = Number(slider.value)
    const angles = active.limits.map(limit => limit * percent / 100)
    pivots.forEach((pivot, i) => { pivot.rotation.z = -T.MathUtils.degToRad(angles[i]) })
    $('#percent').value = percent + '%'
    $('#angles').textContent = angles.map(angle => Math.round(angle) + '°').join(' / ')
    render()
  }

  function resetCamera() {
    controls.target.set(26, 0, -20)
    camera.position.set(76, -158, 75)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.update()
    render()
  }

  function selectFinger() {
    active = data.fingers[picker.selectedIndex]
    assembly.clear()
    assembly.add(mesh('base', materials[0]))
    let parent = assembly
    pivots = active.lengths.map((_, i) => {
      const pivot = new T.Group()
      pivot.position.x = active.lengths[i - 1] ?? 0
      parent.add(pivot)
      for (const geometry of [bolt, head, nut]) pivot.add(new T.Mesh(geometry, steel))
      pivot.add(mesh(active.id + '-' + (i + 1), materials[i + 1]))
      parent = pivot
      return pivot
    })
    $('#lengths').textContent = active.lengths.join(' + ') + ' mm'
    $('#length').textContent = active.lengths.reduce((a, b) => a + b) + ' mm'
    update()
  }

  for (const finger of data.fingers) picker.add(new Option(finger.name, finger.id))
  picker.value = 'index'
  picker.disabled = slider.disabled = false
  picker.addEventListener('change', selectFinger)
  slider.addEventListener('input', update)
  $('#reset').addEventListener('click', resetCamera)
  selectFinger()
  resetCamera()

  new ResizeObserver(() => {
    const {clientWidth: w, clientHeight: h} = viewport
    const unit = Math.min(w / 132, h / 112)
    Object.assign(camera, {left: -w / unit / 2, right: w / unit / 2, top: h / unit / 2, bottom: -h / unit / 2})
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    render()
  }).observe(viewport)
}

try {
  start()
} catch (error) {
  if (!/WebGL/i.test(String(error))) throw error
  $('#status').hidden = false
  $('#status').textContent = '3D ko‘rinish uchun WebGL 2 kerak. STL fayllarini yuklab olish mumkin.'
}
