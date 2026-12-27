import {copyFileSync,mkdirSync,writeFileSync,existsSync,renameSync,readdirSync,lstatSync,rmdirSync,unlinkSync} from 'node:fs'
import {dirname} from 'node:path'
import {root,publicFiles} from './files.mjs'
process.chdir(root)
const staging='dist-build-'+process.pid
mkdirSync(staging)
for(const file of publicFiles){
  if(!lstatSync(file).isFile())throw Error('Expected regular file '+file)
  mkdirSync(dirname(staging+'/'+file),{recursive:true})
  copyFileSync(file,staging+'/'+file)
}
writeFileSync(staging+'/.nojekyll','')
if(existsSync('dist')){
  // Only replace known build output. Preserve all unexpected files outside the public directory.
  const previous='artifacts/previous-'+Date.now()
  mkdirSync('artifacts',{recursive:true})
  renameSync('dist',previous)
  try {renameSync(staging,'dist')}catch(e){renameSync(previous,'dist');throw e}
  const known=new Set([...publicFiles,'.nojekyll'])
  function clean(folder,rel=''){
    for(const item of readdirSync(folder,{withFileTypes:true})){
      const full=folder+'/'+item.name,key=rel+item.name
      if(item.isDirectory())clean(full,key+'/')
      else if(item.isFile()&&known.has(key))unlinkSync(full)
    }
    if(!readdirSync(folder).length)rmdirSync(folder)
  }
  if(lstatSync(previous).isDirectory())clean(previous)
  if(existsSync(previous))console.warn('Preserved extra files at '+previous)
}else renameSync(staging,'dist')
