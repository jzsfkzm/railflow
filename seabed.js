import * as T from 'three'

// Surfing app - surfable wave with Three.js ShaderMaterial

const scene = new T.Scene()
scene.background = new T.Color(0x87ceeb)
scene.fog = new T.Fog(0x87ceeb, 50, 200)

const camera = new T.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000)

const renderer = new T.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.shadowMap.enabled = true
document.body.appendChild(renderer.domElement)

// Lighting
scene.add(new T.AmbientLight(0xffffff, 0.6))
const sun = new T.DirectionalLight(0xffffff, 1.0)
sun.position.set(10, 20, 10)
sun.castShadow = true
scene.add(sun)

// Wave parameters
const waveParams = {
  amplitude: 5.0,
  frequency: 0.08,
  speed: 1.5,
  lipHeight: 4.0
}

// JavaScript wave height function (matches shader)
function waveHeight(x, z, time) {
  const localX = x
  const localY = -z
  const phase = localX * waveParams.frequency - time * waveParams.speed
  const s = Math.sin(phase)
  
  let h
  if (s > 0) {
    h = Math.pow(s, 1.5) * waveParams.amplitude
  } else {
    h = s * 1.0
  }
  
  const crest = Math.pow(Math.max(0, s), 6)
  const lipPhase = localX * 0.05 + time * 0.5
  const lip = crest * waveParams.lipHeight * (0.5 + 0.5 * Math.sin(lipPhase))
  
  const breakZone = smoothstep(-30, -10, localX) * (1 - smoothstep(10, 30, localX))
  const hollow = crest * breakZone * 2.0 * Math.sin(localY * 0.1)
  
  return h * (0.2 + breakZone * 0.8) + lip * breakZone - hollow
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

// Wave mesh with ShaderMaterial
const waveGeometry = new T.PlaneGeometry(100, 100, 200, 200)

const waveMaterial = new T.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uColor: { value: new T.Color(0x4a90a4) },
    uAmplitude: { value: waveParams.amplitude },
    uFrequency: { value: waveParams.frequency },
    uSpeed: { value: waveParams.speed },
    uLipHeight: { value: waveParams.lipHeight }
  },
  vertexShader: `
    uniform float uTime;
    uniform float uAmplitude;
    uniform float uFrequency;
    uniform float uSpeed;
    uniform float uLipHeight;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    
    float smoothstep(float e0, float e1, float x) {
      float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
      return t * t * (3.0 - 2.0 * t);
    }
    
    void main() {
      vec3 pos = position;
      float localX = pos.x;
      float localY = -pos.y;
      
      float phase = localX * uFrequency - uTime * uSpeed;
      float s = sin(phase);
      
      float h;
      if (s > 0.0) {
        h = pow(s, 1.5) * uAmplitude;
      } else {
        h = s * 1.0;
      }
      
      float crest = pow(max(0.0, s), 6.0);
      float lipPhase = localX * 0.05 + uTime * 0.5;
      float lip = crest * uLipHeight * (0.5 + 0.5 * sin(lipPhase));
      
      float breakZone = smoothstep(-30.0, -10.0, localX) * (1.0 - smoothstep(10.0, 30.0, localX));
      float hollow = crest * breakZone * 2.0 * sin(localY * 0.1);
      
      pos.z += h * (0.2 + breakZone * 0.8) + lip * breakZone - hollow;
      
      vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;
      vNormal = normalize(normalMatrix * normal);
      
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 lightDir = normalize(vec3(10.0, 20.0, 10.0));
      
      float diffuse = max(dot(normal, lightDir), 0.0);
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
      
      vec3 color = uColor * (0.3 + 0.7 * diffuse);
      color = mix(color, vec3(0.8, 0.9, 0.95), fresnel * 0.6);
      
      vec3 halfDir = normalize(lightDir + viewDir);
      float spec = pow(max(dot(normal, halfDir), 0.0), 32.0);
      color += vec3(1.0) * spec * 0.3;
      
      gl_FragColor = vec4(color, 0.9);
    }
  `,
  transparent: true,
  side: T.DoubleSide
})

const wave = new T.Mesh(waveGeometry, waveMaterial)
wave.rotation.x = -Math.PI / 2
wave.position.y = 0
scene.add(wave)

// Seabed
const seabedGeo = new T.PlaneGeometry(200, 200)
seabedGeo.rotateX(-Math.PI / 2)
const seabed = new T.Mesh(seabedGeo, new T.MeshStandardMaterial({
  color: 0xc2b280, roughness: 0.9
}))
seabed.position.y = -5
scene.add(seabed)

// Surfer
const surferGroup = new T.Group()
scene.add(surferGroup)

const bodyGeo = new T.CapsuleGeometry(0.25, 0.8, 4, 8)
const bodyMat = new T.MeshStandardMaterial({ color: 0xff6600 })
const body = new T.Mesh(bodyGeo, bodyMat)
body.position.y = 0.6
body.castShadow = true
surferGroup.add(body)

const headGeo = new T.SphereGeometry(0.2, 16, 16)
const headMat = new T.MeshStandardMaterial({ color: 0xffccaa })
const head = new T.Mesh(headGeo, headMat)
head.position.y = 1.3
head.castShadow = true
surferGroup.add(head)

const armGeo = new T.CapsuleGeometry(0.08, 0.5, 4, 8)
const armMat = new T.MeshStandardMaterial({ color: 0xffccaa })
const armL = new T.Mesh(armGeo, armMat)
armL.position.set(-0.35, 0.8, 0)
armL.rotation.z = 0.3
armL.castShadow = true
surferGroup.add(armL)

const armR = new T.Mesh(armGeo, armMat)
armR.position.set(0.35, 0.8, 0)
armR.rotation.z = -0.3
armR.castShadow = true
surferGroup.add(armR)

const legGeo = new T.CapsuleGeometry(0.1, 0.4, 4, 8)
const legMat = new T.MeshStandardMaterial({ color: 0x333333 })
const legL = new T.Mesh(legGeo, legMat)
legL.position.set(-0.15, 0.2, 0)
legL.castShadow = true
surferGroup.add(legL)

const legR = new T.Mesh(legGeo, legMat)
legR.position.set(0.15, 0.2, 0)
legR.castShadow = true
surferGroup.add(legR)

// Surfboard
const boardGeo = new T.BoxGeometry(2, 0.1, 0.5)
const boardMat = new T.MeshStandardMaterial({ color: 0xffffff })
const board = new T.Mesh(boardGeo, boardMat)
board.castShadow = true
scene.add(board)

// Spray particles
const sprayCount = 300
const sprayGeo = new T.BufferGeometry()
const sprayPositions = new Float32Array(sprayCount * 3)
sprayGeo.setAttribute('position', new T.BufferAttribute(sprayPositions, 3))

const sprayMat = new T.PointsMaterial({
  color: 0xffffff,
  size: 0.15,
  transparent: true,
  opacity: 0.7,
  depthWrite: false
})

const spray = new T.Points(sprayGeo, sprayMat)
spray.frustumCulled = false
scene.add(spray)

const spraySeeds = Array.from({ length: sprayCount }, () => ({
  x: (Math.random() - 0.5) * 40,
  z: (Math.random() - 0.5) * 10,
  speed: 0.5 + Math.random() * 1.5,
  phase: Math.random() * Math.PI * 2,
  life: Math.random()
}))

// Cameras
const cameras = ['Chase', 'Side', 'Shore']
let cameraIndex = 0

const chaseCam = new T.PerspectiveCamera(53, window.innerWidth / window.innerHeight, 0.1, 1000)
const sideCam = new T.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000)
const shoreCam = new T.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000)
shoreCam.position.set(0, 8, 40)
shoreCam.lookAt(0, 0, 0)

// Lesson system
const bottomTurnLessons = [
  { title: 'Pick your exit', cue: 'Look up the wave to the ring.' },
  { title: 'Get low', cue: 'Bend both knees. Lower your hips.' },
  { title: 'Carve the arc', cue: 'Stay low. Guide your chest toward the exit.' },
  { title: 'Drive up the face', cue: 'Rise as the nose points up the wave.' }
]

const topTurnLessons = [
  { title: 'Spot the descent', cue: 'Look down the face toward the ring.' },
  { title: 'Release the rail', cue: 'Soften your knees. Let the board flatten.' },
  { title: 'Redirect the nose', cue: 'Turn down the face.' },
  { title: 'Follow the drop', cue: 'Bend your knees to absorb the descent.' }
]

let currentLesson = bottomTurnLessons
let currentStep = 0
let lessonTime = 0
const lessonDuration = 4

const lessonUI = document.createElement('div')
lessonUI.style.cssText = `
  position: absolute;
  top: 60px;
  left: 10px;
  color: white;
  font-family: sans-serif;
  background: rgba(0,0,0,0.7);
  padding: 15px;
  border-radius: 8px;
  max-width: 300px;
`
document.body.appendChild(lessonUI)

function updateLessonUI() {
  const step = currentLesson[currentStep]
  lessonUI.innerHTML = `
    <h3 style="margin:0 0 10px 0;">${currentLesson === bottomTurnLessons ? 'Bottom Turn' : 'Top Turn'}</h3>
    <div style="margin-bottom:10px;"><strong>Step ${currentStep + 1}/4:</strong> ${step.title}</div>
    <div style="font-style:italic;">${step.cue}</div>
    <div style="margin-top:10px; font-size:12px;">Progress: ${'●'.repeat(currentStep + 1)}${'○'.repeat(3 - currentStep)}</div>
  `
}

updateLessonUI()

// Animation
let time = 0
let surferX = 0

function animate() {
  requestAnimationFrame(animate)
  time += 0.016
  lessonTime += 0.016
  waveMaterial.uniforms.uTime.value = time
  
  // Update lesson
  if (lessonTime >= lessonDuration) {
    lessonTime = 0
    currentStep = (currentStep + 1) % 4
    if (currentStep === 0) {
      currentLesson = currentLesson === bottomTurnLessons ? topTurnLessons : bottomTurnLessons
    }
    updateLessonUI()
  }
  
  // Move surfer along the wave
  surferX = (time * 2) % 40 - 20
  const surferZ = 0
  const waveY = waveHeight(surferX, surferZ, time)
  
  // Position board on wave
  board.position.set(surferX, waveY + 0.1, surferZ)
  
  // Tilt board with wave slope
  const slopeX = waveHeight(surferX + 0.5, surferZ, time) - waveHeight(surferX - 0.5, surferZ, time)
  const slopeZ = waveHeight(surferX, surferZ + 0.5, time) - waveHeight(surferX, surferZ - 0.5, time)
  board.rotation.z = -Math.atan(slopeX)
  board.rotation.x = Math.atan(slopeZ)
  
  // Position surfer on board
  surferGroup.position.set(surferX, waveY + 0.15, surferZ)
  surferGroup.rotation.z = -Math.atan(slopeX) * 0.5
  surferGroup.rotation.x = Math.atan(slopeZ) * 0.5
  
  // Update spray particles
  const sprayPos = sprayGeo.attributes.position
  for (let i = 0; i < sprayCount; i++) {
    const seed = spraySeeds[i]
    const ph = waveHeight(seed.x, seed.z, time)
    
    if (ph > 3.0) {
      seed.life += 0.02 * seed.speed
      if (seed.life > 1) {
        seed.life = 0
        seed.x = surferX + (Math.random() - 0.5) * 10
        seed.z = (Math.random() - 0.5) * 5
      }
      
      const life = seed.life
      const y = ph + life * 3
      const spread = life * 2
      
      sprayPos.setXYZ(
        i,
        seed.x + Math.sin(seed.phase + time * 3) * spread,
        y,
        seed.z + Math.cos(seed.phase + time * 3) * spread
      )
    } else {
      sprayPos.setXYZ(i, seed.x, -10, seed.z)
    }
  }
  sprayPos.needsUpdate = true
  
  // Update cameras
  const activeCam = cameras[cameraIndex] === 'Chase' ? chaseCam :
                    cameras[cameraIndex] === 'Side' ? sideCam : shoreCam
  
  if (cameras[cameraIndex] === 'Chase') {
    chaseCam.position.set(surferX - 5, waveY + 3, surferZ)
    chaseCam.lookAt(surferX, waveY + 1, surferZ)
  } else if (cameras[cameraIndex] === 'Side') {
    sideCam.position.set(surferX, waveY + 3, surferZ + 10)
    sideCam.lookAt(surferX, waveY + 1, surferZ)
  }
  
  activeCam.aspect = window.innerWidth / window.innerHeight
  activeCam.updateProjectionMatrix()
  renderer.render(scene, activeCam)
}
animate()

// Camera switch
document.addEventListener('keydown', (e) => {
  if (e.key === 'c' || e.key === 'C') {
    cameraIndex = (cameraIndex + 1) % cameras.length
    console.log('Camera:', cameras[cameraIndex])
  }
})

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

console.log('Surfing app loaded. Press C to change camera.')
