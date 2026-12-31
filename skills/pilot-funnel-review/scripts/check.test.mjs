import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from './check.mjs'

const demo = () => JSON.parse(readFileSync(new URL('../examples/demo.json', import.meta.url), 'utf8'))
test('同时保留阶段和全程分母',()=>{
  const r=check(demo())
  assert.equal(r.funnel[3].fromPrevious,8/9)
  assert.equal(r.funnel[3].fromFirst,8/12)
  assert.deepEqual(r.measures.map(x=>x.met),[false,null])
})
test('无观察不能视为失败或成功',()=>{
  const a=demo()
  for(const s of [...a.stages,...a.outcomes]) s.count=0
  assert.equal(check(a).measures[0].met,null)
  assert.equal(check(a).funnel[1].fromPrevious,null)
})
test('拒绝错分母、重复和缺失',()=>{
  for(const patch of [{count:12},{id:'邀请'},{base:'其他'},{count:null},{target:'80%'}]){
    const a=demo()
    Object.assign(a.outcomes[0],patch)
    assert.throws(()=>check(a))
  }
})
test('阶段不能回升，边界恰好达标',()=>{
  const a=demo()
  a.outcomes[0].target=.75
  assert.equal(check(a).measures[0].met,true)
  a.stages[1].count=13
  assert.throws(()=>check(a))
})

test('阶段目标须指定明确分母',()=>{
  const d=demo()
  d.stages[1].target=.7
  assert.throws(()=>check(d),/base/)
})
