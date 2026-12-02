

var scene = 0, curPlate = 0
let chosenBean = null
let sound_on = true
let mx = 0, my = 0, mouseDown = false
let stats = {}
let wthr = ""
const plate_for = [0, 1, 2, 3, 3, 4]   // scene 3 and 4 are on the same plate
//var DEBUG = true

const coffeeList = [
  { name: "Ethiopia Yirgacheffe", roast: "light", notes: ["jasmine", "lemon", "honey"], lo: 93, hi: 96, tint: "hue-rotate(150deg) saturate(.6)" },
  { name: "Colombia Huila", roast: "medium", notes: ["caramel", "red apple", "cocoa"], lo: 91, hi: 94, tint: "hue-rotate(-25deg) saturate(1.2)" },
  { name: "Brazil Cerrado", roast: "medium-dark", notes: ["chocolate", "hazelnut", "brown sugar"], lo: 88, hi: 92, tint: "none" },
  { name: "Kenya Nyeri", roast: "light", notes: ["blackcurrant", "grapefruit", "brown sugar"], lo: 93, hi: 96, tint: "hue-rotate(230deg) saturate(.5)" }
]
const thoughtLines = ["the only part of the day that doesn't go faster if you try harder.", "nothing to answer. nothing to submit.", "you can smell it before it's ready.", "it'll be ready when it's ready."]
const hint_txt = ["pick a bag and drag it onto the grinder", "turn the handle in slow circles (drag round and round)", "hold down to warm it up. let go when it's inside the bracket", "hold to pour. about 40 g first, then let it sit", "leave it alone. don't even touch the mouse", ""]

function $(id) { return document.getElementById(id) }   // so i dont have to type getElementById every time
const cnv = $("fx"), ctx = cnv.getContext("2d")
const hiss = $("hiss"), pourSnd = $("pourSnd"), crunch = $("crunch"), drip = $("drip")
let particles = []

function say(text, bad) {
  $("note").innerHTML = text
  if (bad) $("note").className = "note warn"
  else $("note").className = "note"
}

function play(a, vol) {
  if (!sound_on) return
  a.volume = vol
  if (a.paused) a.play().catch(e => console.log(e))
}
function blip(a) { if (sound_on) { a.currentTime = 0; a.play().catch(e => {}) } }

function goScene(n) {
  scene = n
  console.log("scene", n)
  say(hint_txt[n])
  document.body.className = "scene-" + n + " " + wthr
  if (plate_for[n] != curPlate) { curPlate = plate_for[n]; moveCamera() }
  if (n == 0) makeBags()
  if (n == 1) { turnCount = 0; quad = -1; dir = 0; stats.speeds = []; stats.fast = 0 }
  if (n == 2) { waterTemp = 72; time_in_range = 0; stats.over = 0; $("bracket").style.bottom = (chosenBean.lo - 70) / 30 * 100 + "%"; $("bracket").style.height = (chosenBean.hi - chosenBean.lo) / 30 * 100 + "%"; $("bracketText").innerHTML = chosenBean.lo + "-" + chosenBean.hi + "° for " + chosenBean.name.split(" ")[0] }
  if (n == 3) { phase = "bloom"; grams = 0; coneLvl = 0; spill = 0; stats.interrupt = 0; stats.overflow = 0 }
  if (n == 4) {
    $("plateNo3").innerHTML = "Plate 5 <span>of 6</span>"
    $("plateTitle3").innerHTML = "The dripper, dripping. Do not touch."
    waitTime = 0; drainSpeed = Math.max(coneLvl, 1) / 12; stats.fidgets = 0
    let i = 1
    typeWriter(thoughtLines[0])
    tTimer = setInterval(function () {
      if (i < thoughtLines.length) typeWriter(thoughtLines[i])
      i++
    }, 6000)
  }
  if (n == 5) taste()
}

function moveCamera() {
  if (window.innerWidth <= 700) $("world").style.transform = "translateY(-" + curPlate * 100 + "vh)"
  else $("world").style.transform = "translateX(-" + curPlate * 100 + "vw)"
}
window.onresize = function () {
  cnv.width = window.innerWidth
  cnv.height = window.innerHeight
  moveCamera()
}

// Plate 1
let dragBag = null, bagNum = 0, sx = 0, sy = 0

function makeBags() {
  $("shelf").innerHTML = ""
  for (let i = 0; i < coffeeList.length; i++) {
    let b = document.createElement("div")
    b.className = "bag"
    b.innerHTML = '<img src="assets/img/bag.png" alt="' + coffeeList[i].name + '" style="filter:' + coffeeList[i].tint + '"><p>' + coffeeList[i].name.split(" ")[0] + "<br><small>" + coffeeList[i].roast + "</small></p>"
    b.addEventListener("pointerdown", function (e) {
      if (scene != 0) return
      dragBag = b; bagNum = i
      sx = e.clientX; sy = e.clientY
      b.className = "bag dragging"
    })
    $("shelf").appendChild(b)
  }
  let h = JSON.parse(localStorage.getItem("cups")) || []
  if (h.length > 0) $("lastCup").innerHTML = "last time: " + h[h.length - 1]
}

function letGo() {
  let g = $("grinder0").getBoundingClientRect()
  dragBag.className = "bag"
  if (mx > g.left - 30 && mx < g.right + 30 && my < g.top + g.height * 0.6) pickBean()
  else dragBag.style.transform = ""  
  dragBag = null
}

function pickBean() {
  chosenBean = coffeeList[bagNum]
  scene = -1
  let g = $("grinder0").getBoundingClientRect(), b = dragBag.getBoundingClientRect()
  let bowlX = g.left + g.width * 0.35, bowlY = g.top + g.height * 0.26
  // move it from where it is now so the bowl ends up under the opening
  let dx = mx - sx + bowlX - b.left - b.width * 0.8
  let dy = my - sy + bowlY - b.top - b.height * 0.9
  dragBag.className = "bag tipped"
  dragBag.style.transform = "translate(" + dx + "px," + dy + "px) rotate(115deg)"
  say(chosenBean.name + ". " + chosenBean.notes.join(", ") + ".")
  let n = 0
  let t = setInterval(function () {
    particles.push({ type: "bean", x: bowlX + Math.random() * 30 - 15, y: bowlY - 70, vx: Math.random() - 0.5, vy: 1 + Math.random(), spin: Math.random() * 3, life: 0, stop: bowlY })
    n++
    if (n > 40) { clearInterval(t); setTimeout(function () { goScene(1) }, 700) }
  }, 30)
}

// Plate 2
// splits the grinder into 4 quarters around the handle
let turnCount = 0, quad = -1, lastQtime = 0, dir = 0
const flipVals = [1, 0, -1, 0]   
function grind() {
  let g = $("grinder").getBoundingClientRect()
  let cx = g.left + g.width * 0.386, cy = g.top + g.height * 0.22   
  let q = 0
  if (mx > cx && my < cy) q = 0
  else if (mx > cx && my >= cy) q = 1
  else if (mx <= cx && my >= cy) q = 2
  else q = 3
  if (q == quad) return
  if (quad == -1) { quad = q; lastQtime = 0; return }   // just pressed down, dont time this one
  let step = (q - quad + 4) % 4   
  if (step == 2) return
  if (dir == 0) dir = step
  if (step != dir) return   
  let secs = 99
  if (lastQtime) secs = (Date.now() - lastQtime) / 1000
  quarterTurn(secs)
  quad = q
  lastQtime = Date.now()
}

function quarterTurn(secs) {
  turnCount += 0.25
  $("crank").style.transform = "scaleX(" + flipVals[turnCount * 4 % 4] + ")"
  blip(crunch)
  if (secs < 1.5) {
    let tps = 0.25 / secs
    stats.speeds.push(tps)
    $("speed").innerHTML = tps.toFixed(1) + " turns a second"
    if (tps > 2.2) {
      stats.fast++
      say("too fast! that's making dust", true)
      for (let i = 0; i < 3; i++) particles.push({ type: "dust", x: dustPos().x, y: dustPos().y, vx: Math.random() * 3 - 1.5, vy: -Math.random() * 2, life: 0 })
    } else say(hint_txt[1])
  }
  $("bar").style.width = Math.min(turnCount / 6, 1) * 100 + "%"
  if (turnCount >= 6) {
    scene = -1
    say("smells good already")
    setTimeout(function () { goScene(2) }, 1200)
  }
}
function dustPos() { let g = $("grinder").getBoundingClientRect(); return { x: g.left + g.width * 0.36, y: g.top + g.height * 0.3 } }

// Plate 3
let waterTemp = 72, time_in_range = 0

function heat(dt, t) {
  let f = dt * 60   
  if (mouseDown) waterTemp += 0.08 * f
  else if (waterTemp > chosenBean.hi) waterTemp -= 0.03 * f
  else if (waterTemp > 70) waterTemp -= 0.006 * f
  if (waterTemp > 100) { waterTemp = 100; say("it's boiling. way too hot for these beans", true) }
  if (waterTemp > chosenBean.hi) stats.over = Math.max(stats.over, waterTemp - chosenBean.hi)
  $("mercury").style.height = (waterTemp - 70) / 30 * 100 + "%"
  $("tempText").innerHTML = Math.round(waterTemp) + "°"
  if (mouseDown) $("glow").style.opacity = 1
  else $("glow").style.opacity = 0
  let k = $("kettleHeat")
  if (mouseDown && waterTemp > 90) k.style.transform = "translate(" + (Math.random() * 2 - 1) + "px, 0)"   // rattle
  else k.style.transform = ""
  let r = k.getBoundingClientRect()
  steam(r.left - 14, r.top + r.height * 0.22, (waterTemp - 78) / 18, t)
  // the hiss gets higher as it heats up (playbackRate)
  hiss.playbackRate = 0.6 + (waterTemp - 70) / 30
  if (mouseDown) play(hiss, Math.min(0.2 + (waterTemp - 70) / 40, 1))
  else hiss.pause()

  if (!mouseDown && waterTemp >= chosenBean.lo && waterTemp <= chosenBean.hi) {
    time_in_range += dt
    say("right there. leave it...")
    if (time_in_range > 1.2) {
      stats.temp = Math.round(waterTemp)
      scene = -1
      say(stats.temp + "°. perfect.")
      setTimeout(function () { goScene(3) }, 1000)
    }
  } else {
    time_in_range = 0
    if (!mouseDown && waterTemp > chosenBean.hi && waterTemp < 100) say("too hot. you have to wait for it to cool down", true)
  }
}

// Plates 4 n 5
let phase = "bloom", grams = 0, coneLvl = 0, spill = 0, holdTime = 0, bloom_left = 0
let waitTime = 0, drainSpeed = 0, slowTill = 0, lastFidg = 0, tTimer
const CONE_MAX = 60   

// TODO make the stream curve a bit, its just a straight line rn
function brew(dt, t) {
  let f = dt * 60
  let d = $("dripper").getBoundingClientRect()
  let st = $("pourStage").getBoundingClientRect(), kp = $("kettlePour")
  let spoutX = st.left + kp.offsetLeft + kp.offsetWidth * 0.03
  let spoutY = st.top + kp.offsetTop + kp.offsetHeight * 0.25
  if (mouseDown) {
    spoutX = st.left + kp.offsetLeft + kp.offsetWidth * 0.01
    spoutY = st.top + kp.offsetTop + kp.offsetHeight * 0.73
  }
  let overCone = spoutX > d.left + d.width * 0.08 && spoutX < d.left + d.width * 0.6
  let flow = 0

  if (scene == 3) {
    if (mouseDown) $("kettlePour").className = "pouring"
    else $("kettlePour").className = ""
    if (mouseDown) {
      holdTime += dt
      flow = Math.min(0.1 + holdTime * 0.08, 0.45) * f   // the longer you hold the more comes out
      if (phase == "rest") { stats.interrupt++; say("let it bloom. wait for the timer", true) }
      if (overCone) { coneLvl += flow; grams += flow }
      else { spill += flow; puddle(spoutX) }
    }
    let drain = 0.12
    if (phase == "rest") drain = 0.03
    if (coneLvl > 0) coneLvl -= Math.min(coneLvl, drain * f)
    if (coneLvl > CONE_MAX) {
      spill += coneLvl - CONE_MAX
      coneLvl = CONE_MAX
      particles.push({ type: "splash", x: d.left + d.width * 0.14, y: d.top + 6, vx: -1 - Math.random(), vy: -2, life: 0 })
      particles.push({ type: "splash", x: d.left + d.width * 0.55, y: d.top + 6, vx: 1 + Math.random(), vy: -2, life: 0 })
      puddle(d.left + d.width * 0.35)
      if (!stats.overflow) say("too fast! it's spilling over", true)
      stats.overflow = 1
    }
    if (phase == "rest") {
      bloom_left -= dt
      $("bloomTimer").innerHTML = Math.ceil(bloom_left) + " s"
      if (bloom_left <= 0) { phase = "main"; $("bloomTimer").innerHTML = ""; say("now the rest. slowly, up to 250 g, don't let it spill over") }
    }
    if (mouseDown && overCone && sound_on) play(pourSnd, Math.min(0.2 + flow, 1))
    else pourSnd.pause()
    $("scaleText").innerHTML = grams.toFixed(1) + " g"
  }

  if (scene == 4) {
    let slow = Date.now() < slowTill
    if (slow) {
      waitTime += dt * 0.3
      coneLvl -= Math.min(coneLvl, drainSpeed * 0.3 * dt)
    } else {
      waitTime += dt
      coneLvl -= Math.min(coneLvl, drainSpeed * dt)
    }
    if (!slow) say(hint_txt[4])
    if (Math.random() < 0.02) blip(drip)
    if (coneLvl <= 0.01 && waitTime >= 12) {
      scene = -1
      clearInterval(tTimer)
      $("thought").innerHTML = ""
      say("done.")
      setTimeout(function () { goScene(5) }, 1500)
    }
    let amount = 0.6
    if (wthr == "cold") amount = 0.9
    steam(d.left + d.width * 0.2, d.top - 4, amount, t)
  }

  $("coffee").style.height = Math.min((grams - coneLvl) / 260, 1) * 30 + "%"

  // water in the cone (a trapezoid, the cone is narrower at the bottom)
  let top = d.top, bottom = d.top + d.height * 0.21, p = Math.min(coneLvl / CONE_MAX, 1)
  if (p > 0) {
    let y = bottom - (bottom - top) * p
    let w = 0.095 + 0.12 * p   // half width at the water line, as a fraction of the dripper
    ctx.fillStyle = "rgba(153,90,43,.9)"
    if (phase == "bloom" && grams < 8) ctx.fillStyle = "rgba(140,190,210,.8)"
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
  if (scene == 3 && mouseDown) {
    let endY = $("pourStage").getBoundingClientRect().bottom
    if (overCone) endY = top + d.height * 0.06
    ctx.strokeStyle = "rgba(140,190,210,.9)"
    ctx.lineWidth = 2 + flow * 7
    ctx.beginPath()
    ctx.moveTo(spoutX, spoutY)
    ctx.lineTo(spoutX - 4, endY)
    ctx.stroke()
    if (Math.random() < 0.6) particles.push({ type: "splash", x: spoutX - 4, y: endY, vx: Math.random() * 3 - 1.5, vy: -1 - Math.random() * 2, life: 0 })
  }
}

function puddle(x) {
  let w = Math.min(10 + spill * 3, 260)
  $("puddle").style.width = w + "px"
  $("puddle").style.height = w / 6 + "px"
  $("puddle").style.left = x - w / 2 + "px"
}

function endOfPour() {
  if (phase == "bloom" && grams >= 30) {
    stats.bloom = Math.round(grams)
    phase = "rest"
    bloom_left = 15
    say("now wait. the coffee is letting out gas (the bubbles)")
  } else if (phase == "main" && grams >= 240) {
    stats.poured = Math.round(grams)
    $("kettlePour").className = "away"
    pourSnd.pause()
    goScene(4)
  }
}

function fidget() {
  if (waitTime < 1) return   // give them a second to let go of the mouse
  if (Date.now() - lastFidg > 1000) stats.fidgets++  
  lastFidg = Date.now()
  slowTill = Date.now() + 3000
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
let circleStart = 0

function taste() {
  let score = 100, problems = []
  let avg = 0, spread = 0, s = stats.speeds
  for (let i = 0; i < s.length; i++) avg += s[i]
  avg = avg / s.length
  for (let i = 0; i < s.length; i++) spread += Math.abs(s[i] - avg)
  spread = spread / s.length
  let even = 100
  if (s.length > 0) even = Math.max(0, Math.round((1 - spread / avg) * 100))
  if (even < 45) { score -= 12; problems.push("a bit bitter (uneven grind)") }
  if (stats.fast > 4) { score -= 10; problems.push("dusty and bitter (you rushed the grinder)") }
  if (stats.over > 2) { score -= 6; problems.push("a little harsh (the water was too hot)") }
  if (stats.interrupt > 10 || stats.bloom > 60) { score -= 10; problems.push("flat (the bloom got rushed)") }
  if (stats.overflow) { score -= 10; problems.push("muddy (it spilled over)") }
  if (spill > 15) { score -= 5; problems.push("also, you watered the table") }
  if (stats.poured > 275) { score -= 10; problems.push("thin and watery") }
  if (stats.fidgets > 3) { score -= 20; problems.push("rushed. you kept touching it") }
  score = Math.max(score, 20)
  console.log("score", score, problems)

  let n = chosenBean.notes, text
  if (score >= 85) text = "clean and sweet. you can actually taste the " + n[0] + ", " + n[1] + " and " + n[2] + "."
  else if (score >= 65) text = "pretty good. some " + n[0] + " and " + n[1] + ", but " + problems[0] + "."
  else text = "honestly? " + problems[0] + ", and " + problems[1] + ". try again tomorrow."

  let when = niceTime(new Date())
  if (new Date().getHours() >= 22) when += ". coffee this late? bold."
  if (wthr == "cold") when += " cold out, good day for it."
  $("cardBean").innerHTML = chosenBean.name
  $("cardWhen").innerHTML = chosenBean.roast + " roast, " + when
  let patience = "perfect"
  if (stats.fidgets == 1) patience = "1 fidget"
  if (stats.fidgets > 1) patience = stats.fidgets + " fidgets"
  $("cardList").innerHTML = "<li><b>grind</b>" + even + "% steady</li><li><b>water</b>" + stats.temp + "°</li><li><b>bloom</b>" + stats.bloom + " g, 15 s</li><li><b>ratio</b>1:" + (stats.poured / 15).toFixed(1) + "</li><li><b>patience</b>" + patience + "</li>"
  $("cardNotes").innerHTML = text   // ratio assumes 15g of coffee but i never actually ask for that lol
  $("cardScore").innerHTML = score
  setTimeout(function () { $("card").className = "tasting show"; circleStart = performance.now() }, 900)

  // history, only keeps the last 5
  let h = JSON.parse(localStorage.getItem("cups")) || []
  h.push(chosenBean.name.split(" ")[0] + ", " + score + "/100")
  if (h.length > 5) h.splice(0, 1)
  localStorage.setItem("cups", JSON.stringify(h))
  $("history").innerHTML = "earlier cups:<br>" + h.join("<br>")
}

// red circle around the score, drawn a bit more each frame
function circle(t) {
  if (!circleStart) return
  let r = $("cardScore").getBoundingClientRect()
  let end = Math.min((t - circleStart) / 1200, 1) * Math.PI * 2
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

function drawStuff() {
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i]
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
    if (p.life > 90 || (p.type != "bean" && p.life > 50) || (p.type == "splash" && p.life > 25)) particles.splice(i, 1)
  }
}

let prevT = 0
function loop(t) {
  let dt = (t - prevT) / 1000
  prevT = t
  if (dt > 0.1) dt = 0.016   // tab was hidden
  ctx.clearRect(0, 0, cnv.width, cnv.height)
  if (scene == 2) heat(dt, t)
  if (scene == 3 || scene == 4) brew(dt, t)
  if (scene == 5) circle(t)
  drawStuff()
  requestAnimationFrame(loop)
}

// mouse / finger
window.addEventListener("pointerdown", function (e) {
  mouseDown = true
  mx = e.clientX; my = e.clientY
  holdTime = 0
  quad = -1; dir = 0
  if (scene == 4) fidget()
})
window.addEventListener("pointermove", function (e) {
  mx = e.clientX; my = e.clientY
  if (dragBag) dragBag.style.transform = "translate(" + (mx - sx) + "px," + (my - sy) + "px) rotate(8deg)"
  if (scene == 1 && mouseDown) grind()
  if (scene == 3) $("kettlePour").style.left = mx - $("pourStage").getBoundingClientRect().left - $("kettlePour").offsetWidth * 0.03 + "px"
  if (scene == 4) fidget()
})
window.addEventListener("pointerup", function () {
  mouseDown = false
  if (dragBag) letGo()
  if (scene == 3) endOfPour()
})
// TODO tilt to pour on phones?

window.addEventListener("keydown", function (e) {
  if (scene == 4) { fidget(); return }
  if (e.key == " ") { mouseDown = true; e.preventDefault() }
  if (scene == 0 && e.key >= "1" && e.key <= "4") {
    dragBag = $("shelf").children[parseInt(e.key) - 1]
    bagNum = parseInt(e.key) - 1; sx = mx; sy = my
    pickBean()
  }
  if (scene == 1 && e.key == "ArrowRight") quarterTurn(0.6)
  if (scene == 3 && e.key == "ArrowLeft") $("kettlePour").style.left = $("kettlePour").offsetLeft - 20 + "px"
  if (scene == 3 && e.key == "ArrowRight") $("kettlePour").style.left = $("kettlePour").offsetLeft + 20 + "px"
})
window.addEventListener("keyup", function (e) {
  if (e.key == " ") { mouseDown = false; if (scene == 3) endOfPour() }
})

$("soundBtn").addEventListener("click", function (e) {
  e.preventDefault()
  sound_on = !sound_on
  if (sound_on) this.innerHTML = "sound: on"
  else this.innerHTML = "sound: off"
  hiss.pause(); pourSnd.pause()
})
$("againBtn").addEventListener("click", function (e) {
  e.preventDefault()
  $("card").className = "tasting"
  circleStart = 0
  stats = {}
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
    if (c < 5) wthr = "cold"
    else if (c > 22) wthr = "hot"
    else wthr = "mild"
    document.body.className += " " + wthr
  } catch (error) {
    console.log(error)
  }
}
getWeather()

window.onresize()
let jumpTo = parseInt(location.hash.replace("#", ""))
if (jumpTo > 0 && jumpTo < 6) {
  chosenBean = coffeeList[0]
  stats = { speeds: [1], fast: 0, temp: 94, over: 0, bloom: 40, poured: 250, interrupt: 0, overflow: 0, fidgets: 0 }
  if (jumpTo >= 4) { grams = 250; coneLvl = 50; $("kettlePour").className = "away" }
  curPlate = plate_for[jumpTo]
  $("world").style.transition = "none"
  moveCamera()
  setTimeout(function () { $("world").style.transition = "" }, 50)
  goScene(jumpTo)
} else goScene(0)
requestAnimationFrame(loop)
