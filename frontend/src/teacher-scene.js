// Cena do professor. Carregada sob demanda pelo Teacher.vue, junto com o three.js.
// A sala (parede, piso e a sombra no piso) é CSS. Aqui ficam o professor, a luz e a câmera.
import {
  AnimationClip, AnimationMixer, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Timer,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import modelUrl from './assets/professor.glb?url'

const LIGHT = { light: [2.8, 2.6], dark: [1.6, 1.8] }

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
  teacher.rotation.y = -0.35
  scene.add(teacher)

  const mixer = new AnimationMixer(teacher)
  mixer.clipAction(AnimationClip.findByName(gltf.animations, 'Idle')).play()

  const timer = new Timer()
  timer.connect(document)
  const frame = () => {
    timer.update()
    mixer.update(Math.min(timer.getDelta(), 0.1))
    renderer.render(scene, camera)
  }

  return {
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
