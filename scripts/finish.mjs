import {execFileSync} from 'node:child_process'
import {renameSync,readdirSync,readFileSync,lstatSync} from 'node:fs'
import assert from 'node:assert/strict'
import {root,publicFiles,sourceFiles} from './files.mjs'
process.chdir(root)
for(const script of ['scripts/offline.mjs','tests/check.mjs','tests/session.mjs','scripts/site.mjs']){
  execFileSync(process.execPath,[script],{stdio:'inherit'})
}
// Catch missing documentation and deployment files before replacing either ZIP.
const links=readFileSync('README.md','utf8').matchAll(/\]\((docs\/[^)]+)\)/g)
for(const [,file] of links)assert.ok(sourceFiles.includes(file),'Missing README asset '+file)
for(const file of ['netlify.toml','.github/workflows/check.yml'])assert.ok(sourceFiles.includes(file),file)
const deployed=readdirSync('dist',{recursive:true}).filter(f=>lstatSync('dist/'+f).isFile())
assert.deepEqual(deployed.sort(),[...publicFiles,'.nojekyll'].sort())
for(const file of publicFiles)assert.ok(readFileSync(file).equals(readFileSync('dist/'+file)),file)
for(const [name,files,dir] of [['Merry-Christmas-source',sourceFiles,'.'],['Merry-Christmas-site',deployed,'dist']]){
  for(const file of files)assert.ok(lstatSync(dir+'/'+file).isFile())
  const tmp=root+name+'-'+process.pid+'.zip'
  execFileSync('zip',['-X','-q',tmp,...files],{cwd:dir})
  execFileSync('unzip',['-tq',tmp])
  const entries=execFileSync('unzip',['-Z1',tmp],{encoding:'utf8'}).trim().split('\n')
  assert.deepEqual(entries.sort(),[...files].sort())
  renameSync(tmp,name+'.zip')
  console.log('PASS  '+name+'.zip ('+entries.length+' files)')
}
