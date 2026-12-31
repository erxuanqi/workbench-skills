import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

export function check(book) {
  assert(book?.nbformat===4 && Array.isArray(book.cells),'需要 nbformat 4 笔记本')
  const findings=[]
  const flag=(cell,area,reason)=>findings.push({cell,area,reason})
  function inspect(cell,area,text){
    if(area==='metadata' && /"(?:authors?|authorship_tag|owner|user_name)"\s*:/i.test(text)){
      flag(cell,area,'author-metadata')
    }
    for(const [reason,re] of [
      ['local-path',/(?:[A-Z]:[\\/]+Users[\\/]+|\/(?:Users|home|content\/drive)\/)/i],
      ['possible-email',/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i],
      ['possible-credential',/(?:api[_-]?key|token|password|secret)["']?\s*[:=]\s*["']?[^\s"']{6,}|BEGIN [A-Z ]*PRIVATE KEY/i],
      ['row-preview',/\b(?:uid|user_id|review|clean_text|participant_id)\b|\.(?:head|tail|sample)\s*\(/i]
    ]) if(re.test(text))flag(cell,area,reason)
  }
  if(book.metadata?.widgets)flag(0,'metadata','widget-state')
  inspect(0,'metadata',JSON.stringify(book.metadata??{}))
  book.cells.forEach((c,i)=>{
    const n=i+1
    assert(['markdown','code','raw'].includes(c.cell_type) &&
      (typeof c.source==='string'||Array.isArray(c.source)&&c.source.every(s=>typeof s==='string')),'单元类型或内容错误')
    inspect(n,'source',Array.isArray(c.source)?c.source.join(''):c.source)
    inspect(n,'metadata',JSON.stringify(c.metadata??{}))
    if(Object.keys(c.attachments??{}).length)flag(n,'attachments','attachment')
    if(c.cell_type==='code')assert(Array.isArray(c.outputs),'代码单元须有 outputs 数组')
    if(c.outputs?.length){
      flag(n,'outputs','saved-output')
      inspect(n,'outputs',JSON.stringify(c.outputs))
    }
  })
  return {ok:findings.length===0,cells:book.cells.length,findings}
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
