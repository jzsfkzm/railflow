// Surfable wave - JavaScript version matching the shader
// Wave travels in +X direction, breaks toward -Z

const { sin, cos, pow, max } = Math

// Wave parameters
export const waveParams = {
  amplitude: 5.0,
  frequency: 0.08,
  speed: 1.5,
  lipHeight: 4.0,
  breakCenter: 0,
  breakWidth: 20
}

// Get wave height at world position (x, z) and time
// After -90° X rotation: local X = world X, local Y = -world Z
export function waveHeight(x, z, time) {
  // Convert world to local (inverse of -90° X rotation)
  const localX = x
  const localY = -z
  
  const phase = localX * waveParams.frequency - time * waveParams.speed
  const s = sin(phase)
  
  let waveHeight
  if (s > 0) {
    waveHeight = pow(s, 1.5) * waveParams.amplitude
  } else {
    waveHeight = s * 1.0
  }
  
  // Lip
  const crest = pow(max(0, s), 6)
  const lipPhase = localX * 0.05 + time * 0.5
  const lip = crest * waveParams.lipHeight * (0.5 + 0.5 * sin(lipPhase))
  
  // Break zone
  const breakZone = smoothstep(-30, -10, localX) * (1 - smoothstep(10, 30, localX))
  
  // Hollow
  const hollow = crest * breakZone * 2.0 * sin(localY * 0.1)
  
  return waveHeight * (0.2 + breakZone * 0.8) + lip * breakZone - hollow
}

function smoothstep(edge0, edge1, x) {
  const t = max(0, min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}
