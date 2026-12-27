// Search evidence can only be reused on an exact, unchanged page binding.
// The caller confirms before replacing any destination. Keep the original
// draft untouched so choosing Cancel also works for unfinished JSON editors.
export function prepareZipDraft(previous,proposal,language){
  const {workflow,input}=proposal
  const page=['search','seo'].includes(workflow)
  if((!page&&workflow!=='queries')||page!==!!input.url)throw Error('invalid_target')
  const old=previous?.input||{}
  const reuse=page&&!!input.gsc&&old.url===input.url&&
    (!previous.binding?.url||previous.binding.url===input.url)&&!old.sample
  const preserved=reuse?{...old}:{}
  for(const key of ['gsc','scope','keyword','business'])delete preserved[key]
  const next={input:{...preserved,...input},language,edited:true}
  if(reuse){
    if(previous.editors){
      next.editors={...previous.editors}
      delete next.editors.business
    }
    if(previous.binding)next.binding={...previous.binding}
    next.proposed=previous.proposed
  }
  const confirm=!!(previous?.edited||previous?.result||previous?.editors||Object.keys(old).length)
  return {next,confirm,reuse}
}
