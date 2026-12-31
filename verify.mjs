import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('./skills/',import.meta.url))
const tests = []
for(const skill of readdirSync(root)){
  const cwd=join(root,skill)
  const r=spawnSync(process.execPath,['scripts/check.mjs','examples/demo.json'],{cwd,encoding:'utf8'})
  if(r.status!==0) throw Error(skill+' '+(r.stderr||r.error||r.stdout))
  JSON.parse(r.stdout)
  console.log('✓ '+skill)
  tests.push(join(cwd,'scripts','check.test.mjs'))
}
const result=spawnSync(process.execPath,['--test',...tests],{stdio:'inherit'})
process.exitCode=result.status??1
