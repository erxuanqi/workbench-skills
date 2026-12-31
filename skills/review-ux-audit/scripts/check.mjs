import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

export function check({reviews}) {
  assert(Array.isArray(reviews) && reviews.length,'请输入已完成标注的记录')
  const ids=new Set(), names=new Set()
  const groups=['low','neutral','high'].map(group=>({group,n:0,unclassified:0,counts:new Map()}))
  for(const {id,rating,labels} of reviews){
    assert(Number.isSafeInteger(id) && id>=0 && !ids.has(id),'行号须为唯一非负整数')
    ids.add(id)
    assert(Number.isInteger(rating) && rating>=1 && rating<=5,'评分超出 1–5')
    assert(Array.isArray(labels) && labels.every(x=>typeof x==='string' && x.trim()),'标签应为非空字符串列表，未分类用 []')
    const g=groups[rating<=2?0:rating===3?1:2]
    g.n++
    if(!labels.length) g.unclassified++
    for(const label of new Set(labels.map(s=>s.trim()))){
      names.add(label)
      g.counts.set(label,(g.counts.get(label)??0)+1)
    }
  }
  const topics=Array.from(names).sort().map(label=>{
    const stats=groups.map(({group,n,counts})=>{
      const hits=counts.get(label)??0
      return {group,hits,prevalence:n ? hits/n : null}
    })
    const lo=stats[0].prevalence, hi=stats[2].prevalence
    return {label,stats,gapPoints:lo===null||hi===null?null:Number(((lo-hi)*100).toFixed(2))}
  })
  return {groups:groups.map(({group,n,unclassified})=>({group,n,unclassified})),topics}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let input
  try {
    input = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    console.error('请提供有效的本地 JSON 文件。')
    process.exitCode = 2
  }
  if (!process.exitCode) {
    try {
      const result = check(input)
      console.log(JSON.stringify(result, null, 2))
      if (result.ok === false) process.exitCode = 1
    } catch (e) {
      console.error(e.code === 'ERR_ASSERTION' ? e.message : '输入格式错误，请参考示例。')
      process.exitCode = 2
    }
  }
}
