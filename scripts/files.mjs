import {fileURLToPath} from 'node:url'
export const root=fileURLToPath(new URL('..',import.meta.url))
export const publicFiles=[
  '_headers','index.html','style.css','main.js','scene.js','album.js','album.css','gestures.js',
  'gestures-worker.js','icon.svg','tree.webp','social-card.jpg','Fantasy-on-Jupiter.mp3','NOTICE.txt',
  'fonts/cormorant-garamond.woff2','fonts/cormorant-garamond-LICENSE.txt',
  'vendor/Apache-2.0.txt','vendor/hand_landmarker.task','vendor/vision_bundle.mjs',
  ...['internal','nosimd_internal'].flatMap(name=>['js','wasm'].map(ext=>'vendor/wasm/vision_wasm_'+name+'.'+ext))
]
export const sourceFiles=[...publicFiles,'README.md','LICENSE','.gitignore','package.json',
  '.github/workflows/check.yml','.github/workflows/deploy-pages.yml','netlify.toml','docs/wide-tree.jpg','docs/phone-tree.jpg','docs/wide-galaxy.jpg','docs/goldline-entry.jpg',
  'tests/page.mjs','tests/album-browser.cjs','scripts/publish.sh','scripts/files.mjs','scripts/offline.mjs','scripts/site.mjs','scripts/preview.mjs',
  'scripts/finish.mjs','scripts/test-browser.sh','tests/check.mjs','tests/site.cjs',
  'tests/gestures-browser.cjs','tests/hand-ui.cjs','tests/session.mjs','tests/render.cjs']
