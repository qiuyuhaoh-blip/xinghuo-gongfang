// The method a card describes can be broader than its built-in analysis.
const dedicated=new Set(['seo-technical','seo-schema','seo-hreflang','seo-images','seo-ecommerce','seo-page', 'blog-analyze'])
export function capability(skill,caps={}){
  const external=['semrush','firecrawl'].includes(skill.provider)
  const math=skill.id==='ads-math'
  const mode=external?'file':math?'external':dedicated.has(skill.id)?'specialist':'method'
  const ready=external||!math||!!caps.ads
  return {mode,ready,quick:!math,model:!!caps.codex&&!skill.internal&&skill.available!==false,
    label:({file:'导入报表或快照',external:caps.ads?'外部工具可用':'需外部工具',specialist:'本机专项检查',method:'方法指南 · 通用快检'})[mode]}
}
