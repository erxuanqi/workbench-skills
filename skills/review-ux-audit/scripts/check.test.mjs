import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from './check.mjs'

const demo = () => JSON.parse(readFileSync(new URL('../examples/demo.json', import.meta.url), 'utf8'))
test('同条去重并保留未分类分母',()=>{
  const r=check(demo())
  assert.deepEqual(r.groups[0],{group:'low',n:3,unclassified:1})
  assert.equal(r.topics.find(t=>t.label==='订阅').gapPoints,66.67)
  assert.equal(r.topics.find(t=>t.label==='登录').gapPoints,-16.67)
})
test('缺对照组时不补零',()=>{
  const r=check({reviews:demo().reviews.slice(0,1)})
  assert.equal(r.topics[0].gapPoints,null)
  assert.equal(r.topics.length,2)
})
test('拒绝重复行号、缺失标注和错误星级',()=>{
  for(const patch of [{id:2},{labels:null},{rating:0},{rating:3.5},{labels:[' ']}]){
    const d=demo()
    Object.assign(d.reviews[0],patch)
    assert.throws(()=>check(d))
  }
})
test('不回显附带原文',()=>{
  const d=demo()
  d.reviews[0].text='synthetic-private'
  assert.ok(!JSON.stringify(check(d)).includes('synthetic-private'))
})
