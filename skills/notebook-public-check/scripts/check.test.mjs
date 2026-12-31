import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from './check.mjs'

const demo = () => JSON.parse(readFileSync(new URL('../examples/demo.json', import.meta.url), 'utf8'))
test('干净副本与错误结构',()=>{
  assert.equal(check(demo()).ok,true)
  assert.throws(()=>check({cells:[]}))
})
test('识别富文本，不打印实际内容',()=>{
  const b=demo()
  b.cells[0].outputs=[{data:{'text/html':'<th>UID</th><td>sample-only</td>'}}]
  const r=check(b)
  assert.deepEqual(r.findings.map(f=>f.reason),['saved-output','row-preview'])
  assert.ok(!JSON.stringify(r).includes('sample-only'))
})
test('检查附件、控件和拆行源码',()=>{
  const b=demo()
  b.metadata.widgets={}
  b.cells.push({cell_type:'markdown',source:['/ho','me/mock'],attachments:{fig:{}}})
  const r=check(b)
  assert.deepEqual(r.findings.map(f=>f.cell),[0,2,2])
})
test('元数据只报告种类',()=>{
  const b=demo()
  b.metadata.owner='mock@example.invalid'
  b.cells[0].source='token = "demo-value"'
  assert.deepEqual(check(b).findings.map(f=>f.reason),['author-metadata','possible-email','possible-credential'])
})

test('Colab 和 Jupyter 作者信息仅报告位置',()=>{
  for(const metadata of [{authors:[{name:'fictional'}]},{colab:{authorship_tag:'fictional'}}]){
    const b=demo()
    b.metadata=metadata
    const r=check(b)
    assert.equal(r.ok,false)
    assert.deepEqual(r.findings,[{cell:0,area:'metadata',reason:'author-metadata'}])
  }
})
