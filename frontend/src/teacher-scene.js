// Cena do professor. Carregada sob demanda pelo Teacher.vue, junto com o three.js.
// A sala (parede, piso e a sombra no piso) é CSS. Aqui ficam o professor, a luz e a câmera.
import {
  AnimationMixer, DirectionalLight, HemisphereLight, LoopOnce, LoopRepeat, MathUtils, PerspectiveCamera,
  Scene, Timer, WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import modelUrl from './assets/professor.glb?url'

const LIGHT = { light: [2.8, 2.6], dark: [1.6, 1.8] }
// Lugares no piso: em casa, de frente para a sala, e junto da lousa, de perfil para ela.
const PLACES = { home: { x: 0.12, turn: -0.35 }, board: { x: -0.06, turn: -Math.PI / 2 } }
const POINT_TURN = -1
const WALK_SPEED = 0.8
const FADE = 0.25

export async function createTeacherScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.1, 20)
  camera.position.set(0, 0.98, 3.9)
  camera.lookAt(0, 0.93, 0)

  const sky = new HemisphereLight(0xffffff, 0x8c6a4a)
  const sun = new DirectionalLight(0xffffff)
  sun.position.set(1.6, 3.2, 2.4)
  scene.add(sky, sun)

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl)
  const teacher = gltf.scene
  teacher.position.x = PLACES.home.x
  teacher.rotation.y = PLACES.home.turn
  scene.add(teacher)

  const mixer = new AnimationMixer(teacher)
  const actions = Object.fromEntries(gltf.animations.map(clip => [clip.name, mixer.clipAction(clip)]))
  let current = actions.Idle.play()
  let target = PLACES.home.x
  let turn = PLACES.home.turn
  let destination = PLACES.home
  let arrival = null

  // Troca de animação com esmaecimento cruzado. As de uma vez só voltam para a parada ao terminar.
  function play(name, once = false) {
    const next = actions[name]
    next.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity)
    next.clampWhenFinished = once
    next.reset().fadeIn(FADE).play()
    if (current !== next) current.fadeOut(FADE)
    current = next
  }
  mixer.addEventListener('finished', ({ action }) => { if (action === current) play('Idle') })

  function jump(spot) {
    destination = spot
    target = teacher.position.x = spot.x
    turn = teacher.rotation.y = spot.turn
    if (current === actions.Walk) play('Idle')
    const resolve = arrival
    arrival = null
    resolve?.()
  }

  const timer = new Timer()
  timer.connect(document)
  const frame = () => {
    timer.update()
    const delta = Math.min(timer.getDelta(), 0.1)
    const distance = target - teacher.position.x
    if (Math.abs(distance) > 1e-3) {
      teacher.position.x += Math.sign(distance) * Math.min(Math.abs(distance), WALK_SPEED * delta)
    } else if (arrival) {
      const resolve = arrival
      arrival = null
      turn = destination.turn
      play('Idle')
      resolve()
    }
    teacher.rotation.y = MathUtils.damp(teacher.rotation.y, turn, 10, delta)
    mixer.update(delta)
    renderer.render(scene, camera)
  }

  return {
    // Quanto tempo, em milissegundos, a caminhada até o lugar vai levar.
    walkTime: place => Math.abs(PLACES[place].x - teacher.position.x) / WALK_SPEED * 1000,
    walkTo(place) {
      const spot = PLACES[place]
      // Uma caminhada nova encerra a anterior sem trocar a pose.
      arrival?.()
      arrival = null
      destination = spot
      target = spot.x
      if (Math.abs(spot.x - teacher.position.x) <= 1e-3) {
        turn = spot.turn
        if (current === actions.Walk) play('Idle')
        return Promise.resolve()
      }
      turn = Math.sign(spot.x - teacher.position.x) * Math.PI / 2
      play('Walk')
      return new Promise(resolve => { arrival = resolve })
    },
    // Vai direto ao lugar, sem caminhar. Para quando a cena não está na tela.
    jumpTo: place => jump(PLACES[place]),
    // Termina na hora a caminhada em curso, quando a cena sai da tela.
    settle() { if (arrival) jump(destination) },
    write() {
      turn = PLACES.board.turn
      play('Interact', true)
    },
    point() {
      turn = POINT_TURN
      play('Idle_Gun_Pointing')
    },
    react() { play('HitRecieve', true) },
    start() { timer.reset(); renderer.setAnimationLoop(frame) },
    stop() { renderer.setAnimationLoop(null) },
    render() { renderer.render(scene, camera) },
    resize() {
      const { clientWidth: width, clientHeight: height } = canvas
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    },
    setTheme(theme) {
      ;[sky.intensity, sun.intensity] = LIGHT[theme] ?? LIGHT.light
    },
    dispose() {
      renderer.setAnimationLoop(null)
      mixer.stopAllAction()
      timer.dispose()
      scene.traverse(child => {
        if (!child.isMesh) return
        child.geometry.dispose()
        ;[].concat(child.material).forEach(material => material.dispose())
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
