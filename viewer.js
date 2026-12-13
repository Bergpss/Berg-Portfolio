import { Renderer, Program, Camera, Transform, GLTFLoader } from './vendor/ogl.js?v=2'

// Tripo 输出的是带烘焙颜色的单网格。保持纹理本色，额外的光只用来突出转动时的体积。
const vertex = `
  attribute vec3 position, normal;
  attribute vec2 uv;
  uniform mat4 modelViewMatrix, projectionMatrix;
  uniform mat3 normalMatrix;
  varying vec2 texCoord;
  varying vec3 surface;
  void main() {
    texCoord = uv;
    surface = normalMatrix * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`
const fragment = `
  precision highp float;
  uniform sampler2D colorMap;
  uniform float night;
  varying vec2 texCoord;
  varying vec3 surface;
  void main() {
    vec3 n = normalize(surface);
    vec3 paint = texture2D(colorMap,texCoord).rgb;
    float light = max(0.,dot(n,normalize(vec3(-.55,.8,.6))));
    vec3 dayColor = paint * (.90 + .16 * light);
    vec3 nightColor = paint * (vec3(.44,.45,.59) + vec3(.24,.16,.07)*light);
    gl_FragColor = vec4(mix(dayColor,nightColor,night),1.);
  }
`

export async function createProjector(host, onLoss) {
  const renderer = new Renderer({
    alpha: true, antialias: true, dpr: Math.min(devicePixelRatio, 2),
    powerPreference: 'low-power'
  })
  const { gl } = renderer
  const model = await GLTFLoader.load(gl, 'images/projector.glb')
  try {
    await Promise.all(model.images.map(image => image.decode()))
    model.textures[0].image = model.images[0]
  } finally {
    for (const image of model.images) URL.revokeObjectURL(image.src)
  }
  const scene = new Transform()
  const camera = new Camera(gl)
  const uniforms = {
    colorMap: { value: model.textures[0] }, night: { value: 0 }
  }
  const program = new Program(gl, { vertex, fragment, uniforms })
  for (const node of model.scene) {
    node.setParent(scene)
    node.traverse(part => { if (part.geometry) part.program = program })
  }

  const canvas = gl.canvas
  host.replaceChildren(canvas)
  const limit = (v, max) => Math.max(-max, Math.min(max, v))
  let yaw = 0, tilt = 0, pending = 0
  function draw() {
    pending = 0
    if (host.hidden) return
    const a = yaw + 1.36
    const b = tilt + .09
    camera.position.set(3 * Math.sin(a) * Math.cos(b), 3 * Math.sin(b), 3 * Math.cos(a) * Math.cos(b))
    camera.lookAt([0,0,0])
    uniforms.night.value = document.documentElement.dataset.mode === 'dark' ? 1 : 0
    renderer.render({scene, camera})
  }

  // 静止时不循环渲染，隐藏后停止占用绘制时间。
  function requestDraw() {
    if (!host.hidden && !pending) pending = requestAnimationFrame(draw)
  }
  function resize() {
    if (host.hidden) return
    const width = host.clientWidth, height = host.clientHeight
    if (!width || !height) return
    const h = .62
    const w = h * width / height
    camera.orthographic({left:-w, right:w, top:h, bottom:-h})
    renderer.setSize(width, height)
    if (pending) cancelAnimationFrame(pending)
    draw()
  }

  // 模型加载期间鼠标可能已移出，只有再次显示时才开始监听和绘制。
  const observer = new ResizeObserver(() => {
    if (host.clientWidth !== renderer.width || host.clientHeight !== renderer.height) resize()
  })
  function show() {
    host.hidden = false
    yaw = tilt = 0
    resize()
    observer.observe(host)
  }
  function hide() {
    observer.disconnect()
    if (pending) cancelAnimationFrame(pending)
    pending = 0
    host.hidden = true
  }
  canvas.addEventListener('webglcontextlost', () => {
    hide()
    onLoss()
  }, {once:true})

  function rotate(x, y) {
    yaw = limit(x, .57)
    tilt = Math.max(-.12,Math.min(.31,y))
    requestDraw()
  }
  return { show, hide, rotate, requestDraw }
}
