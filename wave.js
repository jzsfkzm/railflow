// The wave is sampled from lesson time so seeking reproduces the same spray.
const tau = 2 * Math.PI
const { sin, cos, exp } = Math
const fraction = n => n - Math.floor(n)
const random = i => fraction(sin(i * 127.1 + 31.7) * 43758.5453)

export function paintWave(c, width, height, time, leftWave) {
  const phase = tau * time / 16000
  c.save()
  c.scale(width / 900, height / 500)
  if (leftWave) { c.translate(900, 0); c.scale(-1, 1) }
  function gradient(y, end, colors) {
    const g = c.createLinearGradient(0, y, 0, end)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  c.fillStyle = gradient(0, 270, ['#153c52','#568e97','#b2d8ca'])
  c.fillRect(0, 0, 900, 500)
  const peak = 215 + 110 * sin(phase - 1.5)
  const crest = x => 214 - (149 + 15 * sin(phase * 2)) * exp(-(((x - peak) / 390) ** 2))
    + 6 * sin(x / 54 - phase * 3) + 2 * sin(x / 12 - phase * 9)
  function ribbon(fn, fill) {
    c.beginPath()
    c.moveTo(-5, 510)
    for (let x = -5; x <= 905; x += 5) c.lineTo(x, fn(x))
    c.lineTo(905, 510)
    c.fillStyle = fill
    c.fill()
  }
  ribbon(x => 210 + 12 * sin(x / 80 - phase * 2), '#366e7a')
  ribbon(crest, gradient(48, 480, ['#7ddacc','#168e94','#075262','#063342','#087078']))
  // Lines of moving water converge as they approach the trough.
  for (let i = 0; i < 145; i++) {
    const x = fraction(random(i) + time / 16000) * 1100 - 190
    const y = crest(x)
    const start = fraction(random(i + 200) - 3 * time / 16000)
    c.beginPath()
    for (let j = 0; j <= 12; j++) {
      const u = start + j * .012
      if (u > 1) break
      c.lineTo(x + 135 * u * u + 8 * sin(6 * u + phase * 4 + i), y + 9 + (430 - y) * u)
    }
    c.lineWidth = 1 + random(i + 800) * 2
    c.strokeStyle = 'rgba(170,255,235,' + (.12 * sin(Math.PI * start)) + ')'
    c.stroke()
  }
  // The lip pitches forward under gravity on the breaking side of the peak.
  const drop = x => 8 + (172 + 29 * sin(phase * 3)) / (1 + exp((x - peak + 58) / 38))
  c.beginPath()
  for (let x = -80; x <= 910; x += 3) c.lineTo(x, crest(x))
  for (let x = 910; x >= -80; x -= 3) {
    const d = drop(x)
    c.lineTo(x + 5 * Math.sqrt(d), crest(x) + d + 4 * sin(x / 6 - phase * 12))
  }
  c.fillStyle = gradient(60, 310, ['#c0f1e4','#59b8bb','#237584'])
  c.fill()
  for (let i = 0; i < 1250; i++) {
    const x = random(i + 500) * 1000 - 85
    const age = fraction(random(i) + 8 * time / 16000)
    const d = drop(x)
    const spray = i % 4 === 0
    const y = crest(x) + (spray ? -100 * age * (1 - age) : d * age * age)
    const size = (spray ? 2 : 3 + d / 16) * (.25 + random(i + 90))
    c.globalAlpha = (.2 + .5 * random(i + 137)) * sin(Math.PI * age)
    c.fillStyle = '#d5fff6'
    c.beginPath()
    c.arc(x + (spray ? -38 : 5 * Math.sqrt(d)) * age, y, size, 0, tau)
    c.fill()
  }
  c.globalAlpha = 1
  for (let i = 0; i < 24; i++) {
    const y = 394 + i * 5
    ribbon(x => y + 6 * sin(x / 54 + i - phase * 4) + 2 * cos(x / 14 - phase * 8), i % 4 ? '#022c381a' : '#80eddd26')
  }
  c.fillStyle = gradient(0, 500, ['#02161f35','#02222d55','#02192088'])
  c.fillRect(0, 0, 900, 500)
  c.restore()
}
