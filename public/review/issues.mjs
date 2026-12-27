// Attach a stable, one-based data record number, never a raw cell or file path.
export function atRecord(source,index,fn){
  try{return fn()}
  catch(error){
    if(error instanceof Error)error.issue={source,record:index+1}
    throw error
  }
}
export function describeIssue(error,t){
  const {source,record}=error.issue||{}
  const label={orders:'归因订单',search:'Google Search Console',geo:'GEO 引用'}[source]
  const text=t(error.message)
  return label&&record?t('{0} · 第 {1} 条数据',t(label),record)+' · '+text:text
}
