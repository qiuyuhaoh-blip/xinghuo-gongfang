// JSON.parse retains only the last of two identical keys. Check the original keys
// before a conflicting field can silently overwrite a user's exported material.
export function uniqueKeys(text){
  const seen=[]
  for(let i=0;i<text.length;i++){
    if(text[i]==='{'){seen.push(new Set());continue}
    if(text[i]==='}'){seen.pop();continue}
    if(text[i]!=='"')continue
    const start=i++
    while(i<text.length&&text[i]!=='"'){if(text[i]==='\\')i++;i++}
    let j=i+1
    while(j<text.length&&/\s/.test(text[j]))j++
    if(text[j]!==':')continue
    const key=JSON.parse(text.slice(start,i+1)),fields=seen.at(-1)
    if(!fields||fields.has(key))throw Error('输入 JSON 含重复字段，请检查原文件。')
    fields.add(key)
  }
}
