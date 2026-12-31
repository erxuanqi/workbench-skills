import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('./skills/',import.meta.url))
const dest = resolve(process.env.CODEX_HOME || join(homedir(),'.codex'), 'skills')
const names = readdirSync(root,{withFileTypes:true})
  .filter(f=>f.isDirectory() && /^[a-z0-9-]+$/.test(f.name) && existsSync(join(root,f.name,'SKILL.md')))
  .map(f=>f.name).sort()
const args = process.argv.slice(2)
if (!args.length || args.includes('--help')) {
  console.log('node install.mjs --all | <name> [name...]\n'+names.join('\n')+'\n→ '+dest)
} else {
  const selected = args.length===1 && args[0]==='--all' ? names : [...new Set(args)]
  const invalid = selected.filter(n=>!names.includes(n))
  if(invalid.length) throw Error('未知技能 '+invalid.join(', '))
  mkdirSync(dest,{recursive:true})
  for(const n of selected){
    const dir = join(dest,n)
    if(existsSync(dir)){
      console.log('保留已有目录 '+dir)
      continue
    }
    mkdirSync(dir)
    for(const entry of readdirSync(join(root,n))){
      cpSync(join(root,n,entry),join(dir,entry),{recursive:true,force:false,errorOnExist:true})
    }
    cpSync(join(root,'..','LICENSE'),join(dir,'LICENSE'),{force:false,errorOnExist:true})
    console.log('已安装 '+dir)
  }
}
