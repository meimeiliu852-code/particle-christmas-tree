// Run with Node + Playwright and system Chrome. No camera device is used.
// The page receives only synthetic frames from Chrome's fake media source.
const {chromium} = require('playwright')
const {createServer} = require('node:http')
const {readFile} = require('node:fs/promises')
const {once} = require('node:events')
const {strict: assert} = require('node:assert')
const path = require('node:path')

async function main() {
  const server = createServer(async (req, res) => {
    if (req.url === '/') {
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; media-src 'self' blob:"
      })
      return res.end('<!DOCTYPE html><title>Gestures test</title><body></body>')
    }
    if (!/^\/(gestures(-worker)?\.js|vendor\/(wasm\/)?[\w_-]+\.(js|mjs|wasm|task))$/.test(req.url)) {
      res.writeHead(404)
      return res.end()
    }
    const mime = {'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}
    try {
      const buffer = await readFile(path.join(__dirname,'..',req.url))
      res.writeHead(200, {'content-type':mime[path.extname(req.url)] || 'application/octet-stream'})
      res.end(buffer)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  let browser
  try {
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    browser = await chromium.launch({channel:'chrome',headless:true,args:[
      '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
      '--enable-unsafe-swiftshader'
    ]})
    for (const fallback of [false,true]) {
      const page = await browser.newPage()
      page.on('pageerror', e => console.error(e))
      if (process.env.DEBUG_GESTURES) page.on('console', e => console.log(e.text()))
      await page.goto('http://127.0.0.1:' + server.address().port)
      await page.evaluate(async fallback => {
        if (fallback) window.Worker = null
        const {createGestures,createHandTracker} = await import('/gestures.js')
        window.events = []
        window.inferred = 0
        // Instrument requestAnimationFrame path on the fallback, worker results otherwise.
        if (!fallback) {
          const NativeWorker = window.Worker
          window.Worker = class extends NativeWorker {
            constructor(...args) {
              super(...args)
              this.addEventListener('message', event => {
                if (event.data.result?.landmarks) window.inferred++
              })
            }
          }
        } else {
          const {HandLandmarker} = await import('/vendor/vision_bundle.mjs')
          const detect = HandLandmarker.prototype.detectForVideo
          HandLandmarker.prototype.detectForVideo = function(...args) {
            const result = detect.apply(this,args)
            if (result.landmarks) window.inferred++
            return result
          }
        }
        window.controller = createGestures({
          onStatus: (s,m) => {events.push([s,m]); console.log(s,m)},
          onMode() {}, onRotate() {}, onPinch() {}
        })
        await controller.start()
      },fallback)
      await page.waitForFunction(() => inferred >= 3 || events.some(([s])=>s==='error'),null,{timeout:10000})
      const report = await page.evaluate(() => {
        const tracks = [...document.querySelectorAll('video')].flatMap(v => v.srcObject.getTracks())
        controller.stop()
        return {events, inferred, stopped: tracks.map(t => t.readyState)}
      })
      console.log(fallback ? 'Main thread' : 'Worker',report)
      assert.ok(report.inferred>=3)
      assert.deepEqual(report.stopped,['ended'])
      assert.equal(report.events.at(-1)[0],'off')
      await page.close()
    }
  } finally {
    await browser?.close()
    server.close()
  }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
