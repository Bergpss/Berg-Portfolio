const study = document.querySelector('.study')
const theme = document.querySelector('#theme')
const lamp = document.querySelector('.lamp')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const bubble = document.querySelector('.bubble')
const movie = document.querySelector('.movie')
const projector = document.querySelector('.projector')
let greetingTimer, movieView

function setMode(mode) {
  root.dataset.mode = mode
  const dark = mode === 'dark'
  document.querySelector('#night').media = dark ? 'all' : 'not all'
  theme.title = dark ? '切换到白天' : '切换到夜晚'
  theme.setAttribute('aria-label', theme.title)
  lamp.setAttribute('aria-label', '台灯，' + theme.title)
  bubble.classList.remove('show')
  if (projector.classList.contains('is-live')) movieView?.requestDraw()
}
function toggleMode() {
  const mode = root.dataset.mode === 'dark' ? 'light' : 'dark'
  setMode(mode)
  try {
    if (mode === preferredMode()) localStorage.removeItem('berg-theme')
    else localStorage.setItem('berg-theme', mode)
  } catch {}
}
setMode(root.dataset.mode)
systemTheme.addEventListener('change', () => {
  try { localStorage.removeItem('berg-theme') } catch {}
  setMode(preferredMode())
})
theme.onclick = lamp.onclick = toggleMode

function greet(who) {
  bubble.dataset.who = who
  const night = root.dataset.mode === 'dark'
  clearTimeout(greetingTimer)
  bubble.textContent = who === 'cat' ? (night ? '呼噜噜…' : '喵，我是小咪！') :
    (night ? '今晚看什么电影？' : '来杯咖啡吗？')
  bubble.classList.add('show')
  greetingTimer = setTimeout(() => bubble.classList.remove('show'), 2300)
}
document.querySelector('.cat').onclick = () => greet('cat')
document.querySelector('.berg').onclick = () => greet('berg')
document.querySelector('.paw').onclick = () => {
  study.scrollIntoView({behavior: reducedMotion.matches ? 'instant' : 'smooth'})
  document.querySelector('.cat').focus({preventScroll:true})
  greet('cat')
}

// 放映机由用户悬停触发。触屏、节流量和减少动态效果时只使用静态海报。
let loading, hovering = false
function stopMovie() {
  hovering = false
  projector.classList.remove('is-live')
}
movie.onpointerenter = async e => {
  if (e.pointerType !== 'mouse' || reducedMotion.matches || navigator.connection?.saveData) return
  hovering = true
  if (loading) return
  loading = true
  try {
    const { createProjector } = await import('./viewer.js')
    movieView ??= await createProjector(projector.querySelector('.model'), () => {
      movieView = null
      stopMovie()
    })
    if (hovering) {
      movieView.rotate(0,0)
      movieView.resize()
      projector.classList.add('is-live')
    }
  } catch {
    stopMovie()
  } finally {
    loading = false
  }
}
movie.onpointermove = e => {
  if (!hovering || !movieView) return
  const rect = movie.getBoundingClientRect()
  movieView.rotate(((e.clientX - rect.left)/rect.width - .5)*.6, ((e.clientY-rect.top)/rect.height - .5)*.22)
}
movie.onpointerleave = stopMovie
reducedMotion.addEventListener('change', stopMovie)

for (const element of document.querySelectorAll('#theme, .hotspot, .paw')) element.hidden = false
