import * as T from 'three/webgpu'
import { Simulation, createParticleRenderer } from 'threejs-particle-fluids'

// WebGPU Wave Pool - Circular pool with cone drop

async function init() {
  // Create WebGPU renderer
  const renderer = await createParticleRenderer({ antialias: true })
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.shadowMap.enabled = true
  document.body.appendChild(renderer.domElement)

  const scene = new T.Scene()
  scene.background = new T.Color(0x87ceeb)

  const camera = new T.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000)
  camera.position.set(0, 60, 120)
  camera.lookAt(0, 0, 0)

  // Lighting
  scene.add(new T.AmbientLight(0xffffff, 0.6))
  const sun = new T.DirectionalLight(0xffffff, 1.0)
  sun.position.set(30, 60, 30)
  sun.castShadow = true
  scene.add(sun)

  // Pool dimensions - circular, 100m diameter, 5m deep
  const POOL_RADIUS = 50
  const POOL_DEPTH = 5
  const WATER_DEPTH = 5

  // Simulation container - cylindrical pool
  const container = new T.Box3(
    new T.Vector3(-POOL_RADIUS, -POOL_DEPTH, -POOL_RADIUS),
    new T.Vector3(POOL_RADIUS, 10, POOL_RADIUS)
  )

  // Create simulation
  const sim = new Simulation({
    renderer,
    scene,
    camera,
    container,
    particles: 30000
  })

  // Add water fluid - cylindrical pool filled with water
  sim.addFluid({
    box: new T.Box3(
      new T.Vector3(-POOL_RADIUS + 2, -POOL_DEPTH, -POOL_RADIUS + 2),
      new T.Vector3(POOL_RADIUS - 2, 0, POOL_RADIUS - 2)
    ),
    color: 0x4a90a4
  })

  // Pool floor collider
  sim.addCollider({
    kind: 'floor',
    height: -POOL_DEPTH,
    friction: 0.5
  })

  // Circular pool wall - approximate with multiple box colliders
  const wallSegments = 16
  for (let i = 0; i < wallSegments; i++) {
    const angle = (i / wallSegments) * Math.PI * 2
    const x = Math.cos(angle) * POOL_RADIUS
    const z = Math.sin(angle) * POOL_RADIUS
    sim.addBox({
      center: new T.Vector3(x, 0, z),
      size: new T.Vector3(8, 12, 8),
      rotation: new T.Euler(0, -angle, 0),
      friction: 0.3
    })
  }

  // Visual pool floor
const floorGeo = new T.CircleGeometry(POOL_RADIUS, 64)
  floorGeo.rotateX(-Math.PI / 2)
  const floor = new T.Mesh(floorGeo, new T.MeshStandardMaterial({ color: 0x4a90a4, roughness: 0.8 }))
  floor.position.y = -POOL_DEPTH
  floor.receiveShadow = true
  scene.add(floor)

  // Visual pool wall - cylinder
const wallGeo = new T.CylinderGeometry(POOL_RADIUS, POOL_RADIUS, 12, 64, 1, true)
  const wallMat = new T.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.9, side: T.DoubleSide })
  const wall = new T.Mesh(wallGeo, wallMat)
  wall.position.y = 1
  wall.receiveShadow = true
  scene.add(wall)

  // The cone - huge, 5m diameter, drops into the water
  const coneRadius = 2.5 // 5m diameter
  const coneHeight = 8
  const coneGeo = new T.ConeGeometry(coneRadius, coneHeight, 32)
  const coneMat = new T.MeshStandardMaterial({ color: 0x666666, roughness: 0.7 })
  const cone = new T.Mesh(coneGeo, coneMat)
  cone.castShadow = true
  scene.add(cone)

  // Add cone as a collider that follows the mesh
  sim.addCollider({
    kind: 'cone',
    follow: cone,
    friction: 0.1
  })

  // Animation state
  let time = 0
  let coneY = 20 // Start above the water
  let coneVelocity = 0
  const gravity = -9.81
  const waterLevel = 0
  const floorY = -POOL_DEPTH + coneHeight / 2

  async function animate() {
    requestAnimationFrame(animate)
    time += 0.016
    
    // Cone physics - falls into the water
    if (coneY > floorY) {
      coneVelocity += gravity * 0.016
      coneY += coneVelocity * 0.016
      
      // Splash effect when hitting water
      if (coneY <= waterLevel && coneVelocity < 0) {
        coneVelocity *= -0.3 // Bounce
      }
    }
    
    cone.position.set(0, coneY, 0)
    
    // Step the simulation
    await sim.step()
    
    renderer.render(scene, camera)
  }

  animate()

  // Handle resize
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  console.log('WebGPU Wave Pool - Cone Drop loaded')
}

init().catch(err => {
  console.error('Failed to initialize:', err)
  document.body.innerHTML = `<div style="color:red;padding:20px;">Error: ${err.message}</div>`
})
