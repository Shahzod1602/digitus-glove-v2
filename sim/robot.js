const radians = Math.PI / 180
const jointRadius = 2.5
const spoolRadius = 6
export const palmContact = 70

// Hinge flexion lags behind the thumb base moving across the palm.
export function thumbTravel(command) {
  const x = Math.max(0, Math.min(command / palmContact, 1))
  return x * (.3 + .7 * x)
}

export function jointAngles(command, closedBend) {
  const travel = closedBend.length === 2 ? thumbTravel(command) : Math.min(command, palmContact) / palmContact
  return closedBend.map(angle => angle * travel)
}

function offset(point, distance, angle) {
  return [point[0] + distance * Math.cos(angle), point[1] + distance * Math.sin(angle)]
}

function stroke(ctx, points, color, width) {
  ctx.beginPath()
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function circle(ctx, [x, y], radius, color) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, 2 * Math.PI)
  ctx.fillStyle = color
  ctx.fill()
}

function spring(start, end) {
  const dx = end[0] - start[0], dy = end[1] - start[1]
  const length = Math.hypot(dx, dy)
  const points = [start]
  for (let i = 1; i < 12; i++) {
    const wave = i % 2 ? 3 : -3
    points.push([start[0] + dx * i / 12 - dy * wave / length,
      start[1] + dy * i / 12 + dx * wave / length])
  }
  return points.concat([end])
}

export function robotDiagram(canvas) {
  const ctx = canvas.getContext('2d')
  const servo = document.querySelector('#servo-angle')
  const travel = document.querySelector('#tendon-travel')
  const joints = document.querySelector('#joint-angles')
  const tendonColor = '#bcf769', springColor = '#ffad82'
  const number = new Intl.NumberFormat('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 1})
  let lastFinger, lastCommand
  ctx.scale(2, 2)
  ctx.lineCap = ctx.lineJoin = 'round'

  return (finger, command) => {
    const value = Math.round(command * 4) / 4
    if (finger === lastFinger && value === lastCommand) return
    lastFinger = finger
    lastCommand = value

    const angles = jointAngles(value, finger.closedBend)
    const pull = angles.reduce((sum, angle) => sum + angle, 0) * radians * jointRadius
    const rotation = pull / spoolRadius
    servo.textContent = Math.round(rotation / radians) + '°'
    travel.textContent = number.format(pull) + ' mm'
    joints.textContent = angles.map(angle => Math.round(angle) + '°').join(' / ')

    ctx.clearRect(0, 0, 300, 150)
    const origin = [108, 39], spool = [45, 81]
    const tendon = [offset(spool, 15, -Math.PI / 2), [79, 66], [101, 48]]
    const pins = [origin]
    const lengths = finger.lengths.map(length => length * 35)
    let heading = 0
    let firstHeading
    angles.forEach((angle, i) => {
      heading += angle * radians
      if (i === 0) firstHeading = heading
      const pin = pins[i]
      const tip = offset(pin, lengths[i], heading)
      stroke(ctx, [pin, tip], '#525f62', 16 - i * 2)
      stroke(ctx, [pin, tip], '#aab9ba', 10 - i)
      const underside = offset(pin, 6, heading + Math.PI / 2)
      tendon.push(underside, offset(underside, lengths[i] - 3, heading))
      pins.push(tip)
    })

    const springEnd = offset(offset(origin, 25, firstHeading), 10, firstHeading - Math.PI / 2)
    stroke(ctx, spring([85, 25], springEnd), springColor, 2)
    stroke(ctx, tendon, tendonColor, 2)
    pins.slice(0, -1).forEach(pin => {
      circle(ctx, pin, 6, '#202a2d')
      circle(ctx, pin, 2.4, '#dfe8e8')
    })
    circle(ctx, tendon[tendon.length - 1], 2.5, tendonColor)
    circle(ctx, spool, 16, '#627174')
    circle(ctx, spool, 12, '#202a2d')
    stroke(ctx, [spool, offset(spool, 13, -Math.PI / 2 + rotation)], tendonColor, 2.5)
    circle(ctx, spool, 2.6, '#dfe8e8')
    ctx.fillStyle = '#cbd5d6'
    ctx.font = '11px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Servo', spool[0], 114)
  }
}
