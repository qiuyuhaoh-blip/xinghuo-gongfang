// Render all evidence as inert text. Never reuse page markup, embed an
// untrusted link destination or interpolate a template supplied by a website.
export function actionLines(actions,escape,t=key=>key){
  if(!actions?.length)return []
  return ['## '+t('优先行动'),...actions.flatMap(a=>[
    '### '+a.priority+' · '+escape(a.title)+' · '+escape(a.effort),
    [a.url,t('依据')+' · '+a.evidence,a.action,a.draft,t('复核方法')+' · '+a.metric,
      t('回退')+' · '+a.rollback].filter(Boolean).map(line=>'- '+escape(line)).join('\n')
  ])]
}
