

var scene = 0, station = 0
let bean = null
let soundOn = true
let mx = 0, my = 0, down = false
let results = {}
let weather = ""
const plateOf = [0, 1, 2, 3, 3, 4]   // scene 3 and 4 are on the same plate
//var DEBUG = true

const beans = [
  { name: "Ethiopia Yirgacheffe", roast: "light", notes: ["jasmine", "lemon", "honey"], lo: 93, hi: 96, tint: "hue-rotate(150deg) saturate(.6)" },
  { name: "Colombia Huila", roast: "medium", notes: ["caramel", "red apple", "cocoa"], lo: 91, hi: 94, tint: "hue-rotate(-25deg) saturate(1.2)" },
  { name: "Brazil Cerrado", roast: "medium-dark", notes: ["chocolate", "hazelnut", "brown sugar"], lo: 88, hi: 92, tint: "none" },
  { name: "Kenya Nyeri", roast: "light", notes: ["blackcurrant", "grapefruit", "brown sugar"], lo: 93, hi: 96, tint: "hue-rotate(230deg) saturate(.5)" }
]
const thoughts = ["the only part of the day that doesn't go faster if you try harder.", "nothing to answer. nothing to submit.", "you can smell it before it's ready.", "it'll be ready when it's ready."]
const hints = ["pick a bag and drag it onto the grinder", "turn the handle in slow circles (drag round and round)", "hold down to warm it up. let go when it's inside the bracket", "hold to pour. about 40 g first, then let it sit", "leave it alone. don't even touch the mouse", ""]

function $(id) { return document.getElementById(id) }   // so i dont have to type getElementById every time
const canvas = $("fx"), ctx = canvas.getContext("2d")
const hiss = $("hiss"), pourSnd = $("pourSnd"), crunch = $("crunch"), drip = $("drip")
let parts = []

function say(text, bad) {
  $("note").innerHTML = text
  if (bad) $("note").className = "note warn"
  else $("note").className = "note"
}

function play(a, vol) {
  if (!soundOn) return
  a.volume = vol
  if (a.paused) a.play().catch(e => console.log(e))
}
function blip(a) { if (soundOn) { a.currentTime = 0; a.play().catch(e => {}) } }

function goScene(n) {
  scene = n
  console.log("scene", n)
  say(hints[n])
  document.body.className = "scene-" + n + " " + weather
  if (plateOf[n] != station) { station = plateOf[n]; moveCamera() }
  if (n == 0) setupShelf()
  if (n == 1) { turns = 0; quarter = -1; dir = 0; results.speeds = []; results.fast = 0 }
  if (n == 2) { temp = 72; inBand = 0; results.over = 0; $("bracket").style.bottom = (bean.lo - 70) / 30 * 100 + "%"; $("bracket").style.height = (bean.hi - bean.lo) / 30 * 100 + "%"; $("bracketText").innerHTML = bean.lo + "-" + bean.hi + "° for " + bean.name.split(" ")[0] }
  if (n == 3) { phase = "bloom"; poured = 0; level = 0; spilled = 0; results.interrupt = 0; results.overflow = 0 }
  if (n == 4) {
    $("plateNo3").innerHTML = "Plate 5 <span>of 6</span>"
    $("plateTitle3").innerHTML = "The dripper, dripping. Do not touch."
    waitT = 0; rate = Math.max(level, 1) / 12; results.fidgets = 0
    let i = 1
    typeWriter(thoughts[0])
    thoughtTimer = setInterval(function () {
      if (i < thoughts.length) typeWriter(thoughts[i])
      i++
    }, 6000)
  }
  if (n == 5) taste()
}

function moveCamera() {
  if (window.innerWidth <= 700) $("world").style.transform = "translateY(-" + station * 100 + "vh)"
  else $("world").style.transform = "translateX(-" + station * 100 + "vw)"
}
window.onresize = function () {
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
  moveCamera()
}

// Plate 1
let dragging = null, dragI = 0, sx = 0, sy = 0

function setupShelf() {
  $("shelf").innerHTML = ""
  for (let i = 0; i < beans.length; i++) {
    let b = document.createElement("div")
    b.className = "bag"
    b.innerHTML = '<img src="assets/img/bag.png" alt="' + beans[i].name + '" style="filter:' + beans[i].tint + '"><p>' + beans[i].name.split(" ")[0] + "<br><small>" + beans[i].roast + "</small></p>"
    b.addEventListener("pointerdown", function (e) {
      if (scene != 0) return
      dragging = b; dragI = i
      sx = e.clientX; sy = e.clientY
      b.className = "bag dragging"
    })
    $("shelf").appendChild(b)
  }
  let h = JSON.parse(localStorage.getItem("cups")) || []
  if (h.length > 0) $("lastCup").innerHTML = "last time: " + h[h.length - 1]
}

function drop() {
  let g = $("grinder0").getBoundingClientRect()
  dragging.className = "bag"
  if (mx > g.left - 30 && mx < g.right + 30 && my < g.top + g.height * 0.6) pickBean()
  else dragging.style.transform = ""  
  dragging = null
}

function pickBean() {
  bean = beans[dragI]
  scene = -1
  let g = $("grinder0").getBoundingClientRect(), b = dragging.getBoundingClientRect()
  let bowlX = g.left + g.width * 0.35, bowlY = g.top + g.height * 0.26
  // move it from where it is now so the bowl ends up under the opening
  let dx = mx - sx + bowlX - b.left - b.width * 0.8
  let dy = my - sy + bowlY - b.top - b.height * 0.9
  dragging.className = "bag tipped"
  dragging.style.transform = "translate(" + dx + "px," + dy + "px) rotate(115deg)"
  say(bean.name + ". " + bean.notes.join(", ") + ".")
  let n = 0
  let t = setInterval(function () {
    parts.push({ type: "bean", x: bowlX + Math.random() * 30 - 15, y: bowlY - 70, vx: Math.random() - 0.5, vy: 1 + Math.random(), spin: Math.random() * 3, life: 0, stop: bowlY })
    n++
    if (n > 40) { clearInterval(t); setTimeout(function () { goScene(1) }, 700) }
  }, 30)
}

// Plate 2
// splits the grinder into 4 quarters around the handle
let turns = 0, quarter = -1, lastQ = 0, dir = 0
const squash = [1, 0, -1, 0]   
function grind() {
  let g = $("grinder").getBoundingClientRect()
  let cx = g.left + g.width * 0.386, cy = g.top + g.height * 0.22   
  let q = 0
  if (mx > cx && my < cy) q = 0
  else if (mx > cx && my >= cy) q = 1
  else if (mx <= cx && my >= cy) q = 2
  else q = 3
  if (q == quarter) return
  if (quarter == -1) { quarter = q; lastQ = 0; return }   // just pressed down, dont time this one
  let step = (q - quarter + 4) % 4   
  if (step == 2) return
  if (dir == 0) dir = step
  if (step != dir) return   
  let secs = 99
  if (lastQ) secs = (Date.now() - lastQ) / 1000
  quarterTurn(secs)
  quarter = q
  lastQ = Date.now()
}

function quarterTurn(secs) {
  turns += 0.25
  $("crank").style.transform = "scaleX(" + squash[turns * 4 % 4] + ")"
  blip(crunch)
  if (secs < 1.5) {
    let tps = 0.25 / secs
    results.speeds.push(tps)
    $("speed").innerHTML = tps.toFixed(1) + " turns a second"
    if (tps > 2.2) {
      results.fast++
      say("too fast! that's making dust", true)
      for (let i = 0; i < 3; i++) parts.push({ type: "dust", x: g0().x, y: g0().y, vx: Math.random() * 3 - 1.5, vy: -Math.random() * 2, life: 0 })
    } else say(hints[1])
  }
  $("bar").style.width = Math.min(turns / 6, 1) * 100 + "%"
  if (turns >= 6) {
    scene = -1
    say("smells good already")
    setTimeout(function () { goScene(2) }, 1200)
  }
}
function g0() { let g = $("grinder").getBoundingClientRect(); return { x: g.left + g.width * 0.36, y: g.top + g.height * 0.3 } }

// Plate 3
let temp = 72, inBand = 0

function heat(dt, t) {
  let f = dt * 60   
  if (down) temp += 0.08 * f
  else if (temp > bean.hi) temp -= 0.03 * f
  else if (temp > 70) temp -= 0.006 * f
  if (temp > 100) { temp = 100; say("it's boiling. way too hot for these beans", true) }
  if (temp > bean.hi) results.over = Math.max(results.over, temp - bean.hi)
  $("mercury").style.height = (temp - 70) / 30 * 100 + "%"
  $("tempText").innerHTML = Math.round(temp) + "°"
  if (down) $("glow").style.opacity = 1
  else $("glow").style.opacity = 0
  let k = $("kettleHeat")
  if (down && temp > 90) k.style.transform = "translate(" + (Math.random() * 2 - 1) + "px, 0)"   // rattle
  else k.style.transform = ""
  let r = k.getBoundingClientRect()
  steam(r.left - 14, r.top + r.height * 0.22, (temp - 78) / 18, t)
  // the hiss gets higher as it heats up (playbackRate)
  hiss.playbackRate = 0.6 + (temp - 70) / 30
  if (down) play(hiss, Math.min(0.2 + (temp - 70) / 40, 1))
  else hiss.pause()

  if (!down && temp >= bean.lo && temp <= bean.hi) {
    inBand += dt
    say("right there. leave it...")
    if (inBand > 1.2) {
      results.temp = Math.round(temp)
      scene = -1
      say(results.temp + "°. perfect.")
      setTimeout(function () { goScene(3) }, 1000)
    }
  } else {
    inBand = 0
    if (!down && temp > bean.hi && temp < 100) say("too hot. you have to wait for it to cool down", true)
  }
}

// Plates 4 n 5
let phase = "bloom", poured = 0, level = 0, spilled = 0, holdT = 0, restLeft = 0
let waitT = 0, rate = 0, slowUntil = 0, lastFidget = 0, thoughtTimer
const MAX = 60   

// TODO make the stream curve a bit, its just a straight line rn
function brew(dt, t) {
  let f = dt * 60
  let d = $("dripper").getBoundingClientRect()
  let st = $("pourStage").getBoundingClientRect(), kp = $("kettlePour")
  let spoutX = st.left + kp.offsetLeft + kp.offsetWidth * 0.03
  let spoutY = st.top + kp.offsetTop + kp.offsetHeight * 0.25
  if (down) {
    spoutX = st.left + kp.offsetLeft + kp.offsetWidth * 0.01
    spoutY = st.top + kp.offsetTop + kp.offsetHeight * 0.73
  }
  let overCone = spoutX > d.left + d.width * 0.08 && spoutX < d.left + d.width * 0.6
  let flow = 0

  if (scene == 3) {
    if (down) $("kettlePour").className = "pouring"
    else $("kettlePour").className = ""
    if (down) {
      holdT += dt
      flow = Math.min(0.1 + holdT * 0.08, 0.45) * f   // the longer you hold the more comes out
      if (phase == "rest") { results.interrupt++; say("let it bloom. wait for the timer", true) }
      if (overCone) { level += flow; poured += flow }
      else { spilled += flow; puddle(spoutX) }
    }
    let drain = 0.12
    if (phase == "rest") drain = 0.03
    if (level > 0) level -= Math.min(level, drain * f)
    if (level > MAX) {
      spilled += level - MAX
      level = MAX
      parts.push({ type: "splash", x: d.left + d.width * 0.14, y: d.top + 6, vx: -1 - Math.random(), vy: -2, life: 0 })
      parts.push({ type: "splash", x: d.left + d.width * 0.55, y: d.top + 6, vx: 1 + Math.random(), vy: -2, life: 0 })
      puddle(d.left + d.width * 0.35)
      if (!results.overflow) say("too fast! it's spilling over", true)
      results.overflow = 1
    }
    if (phase == "rest") {
      restLeft -= dt
      $("bloomTimer").innerHTML = Math.ceil(restLeft) + " s"
      if (restLeft <= 0) { phase = "main"; $("bloomTimer").innerHTML = ""; say("now the rest. slowly, up to 250 g, don't let it spill over") }
    }
    if (down && overCone && soundOn) play(pourSnd, Math.min(0.2 + flow, 1))
    else pourSnd.pause()
    $("scaleText").innerHTML = poured.toFixed(1) + " g"
  }

  if (scene == 4) {
    let slow = Date.now() < slowUntil
    if (slow) {
      waitT += dt * 0.3
      level -= Math.min(level, rate * 0.3 * dt)
    } else {
      waitT += dt
      level -= Math.min(level, rate * dt)
    }
    if (!slow) say(hints[4])
    if (Math.random() < 0.02) blip(drip)
    if (level <= 0.01 && waitT >= 12) {
      scene = -1
      clearInterval(thoughtTimer)
      $("thought").innerHTML = ""
      say("done.")
      setTimeout(function () { goScene(5) }, 1500)
    }
    let amount = 0.6
    if (weather == "cold") amount = 0.9
    steam(d.left + d.width * 0.2, d.top - 4, amount, t)
  }

  $("coffee").style.height = Math.min((poured - level) / 260, 1) * 30 + "%"

  // water in the cone (a trapezoid, the cone is narrower at the bottom)
  let top = d.top, bottom = d.top + d.height * 0.21, p = Math.min(level / MAX, 1)
  if (p > 0) {
    let y = bottom - (bottom - top) * p
    let w = 0.095 + 0.12 * p   // half width at the water line, as a fraction of the dripper
    ctx.fillStyle = "rgba(153,90,43,.9)"
    if (phase == "bloom" && poured < 8) ctx.fillStyle = "rgba(140,190,210,.8)"
    ctx.beginPath()
    ctx.moveTo(d.left + d.width * (0.345 - w), y)
    ctx.lineTo(d.left + d.width * (0.345 + w), y)
    ctx.lineTo(d.left + d.width * 0.44, bottom)
    ctx.lineTo(d.left + d.width * 0.25, bottom)
    ctx.fill()
    let dropY = bottom + d.height * 0.07 + (t % 800) / 800 * d.height * 0.3
    ctx.fillStyle = "#995a2b"
    ctx.beginPath()
    ctx.arc(d.left + d.width * 0.345, dropY, 3, 0, Math.PI * 2)
    ctx.fill()
  }

  // buubl for blooming
  if (phase == "rest" && scene == 3) {
    ctx.strokeStyle = "rgba(255,255,255,.85)"
    ctx.lineWidth = 2
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(d.left + d.width * (0.22 + i * 0.05), top + d.height * (0.03 + (i % 2) * 0.03), 2 + 3 * Math.abs(Math.sin(t * 0.004 + i)), 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  // water stream
  if (scene == 3 && down) {
    let endY = $("pourStage").getBoundingClientRect().bottom
    if (overCone) endY = top + d.height * 0.06
    ctx.strokeStyle = "rgba(140,190,210,.9)"
    ctx.lineWidth = 2 + flow * 7
    ctx.beginPath()
    ctx.moveTo(spoutX, spoutY)
    ctx.lineTo(spoutX - 4, endY)
    ctx.stroke()
    if (Math.random() < 0.6) parts.push({ type: "splash", x: spoutX - 4, y: endY, vx: Math.random() * 3 - 1.5, vy: -1 - Math.random() * 2, life: 0 })
  }
}

function puddle(x) {
  let w = Math.min(10 + spilled * 3, 260)
  $("puddle").style.width = w + "px"
  $("puddle").style.height = w / 6 + "px"
  $("puddle").style.left = x - w / 2 + "px"
}

function endOfPour() {
  if (phase == "bloom" && poured >= 30) {
    results.bloom = Math.round(poured)
    phase = "rest"
    restLeft = 15
    say("now wait. the coffee is letting out gas (the bubbles)")
  } else if (phase == "main" && poured >= 240) {
    results.poured = Math.round(poured)
    $("kettlePour").className = "away"
    pourSnd.pause()
    goScene(4)
  }
}

function fidget() {
  if (waitT < 1) return   // give them a second to let go of the mouse
  if (Date.now() - lastFidget > 1000) results.fidgets++  
  lastFidget = Date.now()
  slowUntil = Date.now() + 3000
  say("a watched pot... (touching it slows it down)", true)
}

function typeWriter(text) {
  let i = 0
  $("thought").innerHTML = ""
  let t = setInterval(function () {
    $("thought").innerHTML += text[i]
    i++
    if (i >= text.length) clearInterval(t)
  }, 40)
}

// Plate 6
let shownAt = 0

function taste() {
  let score = 100, problems = []
  let avg = 0, spread = 0, s = results.speeds
  for (let i = 0; i < s.length; i++) avg += s[i]
  avg = avg / s.length
  for (let i = 0; i < s.length; i++) spread += Math.abs(s[i] - avg)
  spread = spread / s.length
  let even = 100
  if (s.length > 0) even = Math.max(0, Math.round((1 - spread / avg) * 100))
  if (even < 45) { score -= 12; problems.push("a bit bitter (uneven grind)") }
  if (results.fast > 4) { score -= 10; problems.push("dusty and bitter (you rushed the grinder)") }
  if (results.over > 2) { score -= 6; problems.push("a little harsh (the water was too hot)") }
  if (results.interrupt > 10 || results.bloom > 60) { score -= 10; problems.push("flat (the bloom got rushed)") }
  if (results.overflow) { score -= 10; problems.push("muddy (it spilled over)") }
  if (spilled > 15) { score -= 5; problems.push("also, you watered the table") }
  if (results.poured > 275) { score -= 10; problems.push("thin and watery") }
  if (results.fidgets > 3) { score -= 20; problems.push("rushed. you kept touching it") }
  score = Math.max(score, 20)
  console.log("score", score, problems)

  let n = bean.notes, text
  if (score >= 85) text = "clean and sweet. you can actually taste the " + n[0] + ", " + n[1] + " and " + n[2] + "."
  else if (score >= 65) text = "pretty good. some " + n[0] + " and " + n[1] + ", but " + problems[0] + "."
  else text = "honestly? " + problems[0] + ", and " + problems[1] + ". try again tomorrow."

  let when = niceTime(new Date())
  if (new Date().getHours() >= 22) when += ". coffee this late? bold."
  if (weather == "cold") when += " cold out, good day for it."
  $("cardBean").innerHTML = bean.name
  $("cardWhen").innerHTML = bean.roast + " roast, " + when
  let patience = "perfect"
  if (results.fidgets == 1) patience = "1 fidget"
  if (results.fidgets > 1) patience = results.fidgets + " fidgets"
  $("cardList").innerHTML = "<li><b>grind</b>" + even + "% steady</li><li><b>water</b>" + results.temp + "°</li><li><b>bloom</b>" + results.bloom + " g, 15 s</li><li><b>ratio</b>1:" + (results.poured / 15).toFixed(1) + "</li><li><b>patience</b>" + patience + "</li>"
  $("cardNotes").innerHTML = text   // ratio assumes 15g of coffee but i never actually ask for that lol
  $("cardScore").innerHTML = score
  setTimeout(function () { $("card").className = "tasting show"; shownAt = performance.now() }, 900)

  // history, only keeps the last 5
  let h = JSON.parse(localStorage.getItem("cups")) || []
  h.push(bean.name.split(" ")[0] + ", " + score + "/100")
  if (h.length > 5) h.splice(0, 1)
  localStorage.setItem("cups", JSON.stringify(h))
  $("history").innerHTML = "earlier cups:<br>" + h.join("<br>")
}

// red circle around the score, drawn a bit more each frame
function circle(t) {
  if (!shownAt) return
  let r = $("cardScore").getBoundingClientRect()
  let end = Math.min((t - shownAt) / 1200, 1) * Math.PI * 2
  ctx.strokeStyle = "#d22732"
  ctx.lineWidth = 2.5
  ctx.save()
  ctx.translate(r.left + r.width / 2, r.top + r.height / 2)
  ctx.rotate(-0.3)
  ctx.beginPath()
  ctx.arc(0, 0, r.height * 0.72, 0, end)
  ctx.restore()
  ctx.stroke()
  let c = $("mug").getBoundingClientRect()
  steam(c.left + c.width * 0.3, c.top + c.height * 0.04, 0.8, t)
}

// three wobbly lines going up for like the steam
function steam(x, y, amount, t) {
  if (amount <= 0) return
  ctx.strokeStyle = "rgba(156,149,139," + Math.min(amount, 1) * 0.6 + ")"
  ctx.lineWidth = 3
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    for (let j = 0; j < 20; j++) {
      let sx = x + i * 18 + Math.sin(j * 0.35 - t * 0.004 + i * 2) * 5
      if (j == 0) ctx.moveTo(sx, y - j * 4)
      else ctx.lineTo(sx, y - j * 4)
    }
    ctx.stroke()
  }
}

function drawParts() {
  for (let i = parts.length - 1; i >= 0; i--) {
    let p = parts[i]
    p.life++
    p.x += p.vx
    p.y += p.vy
    if (p.type == "dust") p.vy += 0.05
    else p.vy += 0.25
    if (p.type == "bean") {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.life * 0.2 + p.spin)
      ctx.fillStyle = "#3c2415"
      ctx.fillRect(-3, -5, 6, 10)
      ctx.restore()
      if (p.y > p.stop) p.life = 999   // fell in
    } else if (p.type == "dust") {
      ctx.fillStyle = "rgba(74,46,29," + (1 - p.life / 50) + ")"
      ctx.fillRect(p.x, p.y, 2, 2)
    } else {
      ctx.fillStyle = "rgba(140,190,210," + (1 - p.life / 25) + ")"
      ctx.beginPath()
      ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
    if (p.life > 90 || (p.type != "bean" && p.life > 50) || (p.type == "splash" && p.life > 25)) parts.splice(i, 1)
  }
}

let last = 0
function loop(t) {
  let dt = (t - last) / 1000
  last = t
  if (dt > 0.1) dt = 0.016   // tab was hidden
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (scene == 2) heat(dt, t)
  if (scene == 3 || scene == 4) brew(dt, t)
  if (scene == 5) circle(t)
  drawParts()
  requestAnimationFrame(loop)
}

// mouse / finger
window.addEventListener("pointerdown", function (e) {
  down = true
  mx = e.clientX; my = e.clientY
  holdT = 0
  quarter = -1; dir = 0
  if (scene == 4) fidget()
})
window.addEventListener("pointermove", function (e) {
  mx = e.clientX; my = e.clientY
  if (dragging) dragging.style.transform = "translate(" + (mx - sx) + "px," + (my - sy) + "px) rotate(8deg)"
  if (scene == 1 && down) grind()
  if (scene == 3) $("kettlePour").style.left = mx - $("pourStage").getBoundingClientRect().left - $("kettlePour").offsetWidth * 0.03 + "px"
  if (scene == 4) fidget()
})
window.addEventListener("pointerup", function () {
  down = false
  if (dragging) drop()
  if (scene == 3) endOfPour()
})
// TODO tilt to pour on phones?

window.addEventListener("keydown", function (e) {
  if (scene == 4) { fidget(); return }
  if (e.key == " ") { down = true; e.preventDefault() }
  if (scene == 0 && e.key >= "1" && e.key <= "4") {
    dragging = $("shelf").children[parseInt(e.key) - 1]
    dragI = parseInt(e.key) - 1; sx = mx; sy = my
    pickBean()
  }
  if (scene == 1 && e.key == "ArrowRight") quarterTurn(0.6)
  if (scene == 3 && e.key == "ArrowLeft") $("kettlePour").style.left = $("kettlePour").offsetLeft - 20 + "px"
  if (scene == 3 && e.key == "ArrowRight") $("kettlePour").style.left = $("kettlePour").offsetLeft + 20 + "px"
})
window.addEventListener("keyup", function (e) {
  if (e.key == " ") { down = false; if (scene == 3) endOfPour() }
})

$("soundBtn").addEventListener("click", function (e) {
  e.preventDefault()
  soundOn = !soundOn
  if (soundOn) this.innerHTML = "sound: on"
  else this.innerHTML = "sound: off"
  hiss.pause(); pourSnd.pause()
})
$("againBtn").addEventListener("click", function (e) {
  e.preventDefault()
  $("card").className = "tasting"
  shownAt = 0
  results = {}
  $("plateNo3").innerHTML = "Plate 4 <span>of 6</span>"
  $("plateTitle3").innerHTML = "Think of the day ahead as you wait."
  $("kettlePour").className = ""
  $("puddle").style.width = "0px"
  goScene(0)
})

function niceTime(d) {
  let h = d.getHours() % 12, m = d.getMinutes()
  if (h == 0) h = 12
  if (m < 10) m = "0" + m
  if (d.getHours() >= 12) return h + ":" + m + " pm"
  return h + ":" + m + " am"
}
setInterval(function () { $("clock").innerHTML = niceTime(new Date()) }, 1000)
$("clock").innerHTML = niceTime(new Date())

// weather from open-meteo 
async function getWeather() {
  try {
    const response = await fetch("https://api.open-meteo.com/v1/forecast?latitude=43.77&longitude=-79.41&current=temperature_2m")
    if (!response.ok) throw new Error("weather failed")
    const data = await response.json()
    let c = Math.round(data.current.temperature_2m)
    $("weather").innerHTML = c + "° in toronto"
    if (c < 5) weather = "cold"
    else if (c > 22) weather = "hot"
    else weather = "mild"
    document.body.className += " " + weather
  } catch (error) {
    console.log(error)
  }
}
getWeather()

window.onresize()
let skip = parseInt(location.hash.replace("#", ""))
if (skip > 0 && skip < 6) {
  bean = beans[0]
  results = { speeds: [1], fast: 0, temp: 94, over: 0, bloom: 40, poured: 250, interrupt: 0, overflow: 0, fidgets: 0 }
  if (skip >= 4) { poured = 250; level = 50; $("kettlePour").className = "away" }
  station = plateOf[skip]
  $("world").style.transition = "none"
  moveCamera()
  setTimeout(function () { $("world").style.transition = "" }, 50)
  goScene(skip)
} else goScene(0)
requestAnimationFrame(loop)
