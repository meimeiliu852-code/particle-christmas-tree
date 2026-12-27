// Kept as a classic worker for the WASM loader's importScripts call.
;(async () => {
  try {
    const {createDetector} = await import('./gestures.js')
    const detector = await createDetector()
    self.onmessage = ({data: {frame, time}}) => {
      try {
        const {landmarks} = detector.detectForVideo(frame, time)
        self.postMessage({result: {landmarks}, time})
      } catch (error) {
        self.postMessage({error: error?.message || true})
      } finally {
        frame.close()
      }
    }
    self.postMessage({ready: true})
  } catch (error) {
    self.postMessage({error: error?.message || true})
  }
})()
