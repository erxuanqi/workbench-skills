import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

export function check({stages, outcomes = []}) {
  assert(Array.isArray(stages) && stages.length >= 2 && Array.isArray(outcomes), '至少填写两个阶段')
  const counts = new Map(), ids = new Set()
  function validate({id, count}, max) {
    assert(typeof id === 'string' && id.trim() === id && id && !ids.has(id), '名称必须唯一且非空')
    ids.add(id)
    assert(Number.isSafeInteger(count) && count >= 0 && count <= max, '人数必须为不超过母群体的非负整数')
  }
  const rate = (n, d) => d ? n/d : null
  const funnel = stages.map((row,i) => {
    const prev = i ? stages[i-1].count : Infinity
    assert(!Object.hasOwn(row,'target'),'目标仅用于 outcomes，请用 base 指定分母')
    validate(row,prev)
    const {id,count} = row
    counts.set(id,count)
    return {id,count,lost:i?prev-count:null,fromPrevious:i?rate(count,prev):null,fromFirst:rate(count,stages[0].count)}
  })
  const measures = outcomes.map(row => {
    const {id,base,count,target} = row
    assert(counts.has(base),'base 必须引用已有阶段')
    const total = counts.get(base)
    validate(row,total)
    assert(target === undefined || (Number.isFinite(target) && target >= 0 && target <= 1),'目标必须在 0 到 1 之间')
    const ratio = rate(count,total)
    return {id,base,count,total,ratio,target,met:target === undefined || ratio === null ? null : ratio >= target}
  })
  return {funnel,measures}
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
