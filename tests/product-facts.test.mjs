import test from 'node:test'
import assert from 'node:assert/strict'
import {productFactEvidence,productFactLines,validateProductFacts} from '../public/product-facts.mjs'
import translations from '../public/i18n-product-facts.mjs'

const mini={name:'Maple Mini',aliases:['Mini pack'],source:'stock-7',options:['short strap'],optionsComplete:true}
const pro={name:'Maple Pro',aliases:['Pro pack'],source:'https://gear.example/pro',options:['long strap'],optionsComplete:true}
const data={items:[mini,pro],optionTerms:['belt loop']}
const question='Can I choose a long strap on the Mini pack? What other designs are available?'
const check=(answers,extra={},q=question)=>productFactEvidence({...data,...extra},{question:q,observations:answers.map(answer=>({answer}))})

test('option claims stay with the named item and preserve original answer rows without accuracy labels',()=>{
  const claim='Maple Mini includes short straps for cycling, but you can choose long-straps for walking. Select the long strap option on the product page. Private draft.'
  const result=check(['Maple Mini has short straps. Maple Pro offers a long strap.',claim,'A long strap is available.'])
  assert.equal(result.target,mini.name)
  assert.equal(result.source,mini.source)
  assert.deepEqual(result.reviewRows,[2,3])
  assert.deepEqual(result.findings.map(f=>[f.row,f.item,f.option,f.code,f.source,f.supportedBy]),[2,3].map(n=>[n,mini.name,'long strap','option_conflict',mini.source,[pro.name]]))
  assert.ok(result.needsReview)
  assert.doesNotMatch(JSON.stringify(result),/Private draft/)
  const labeled=productFactEvidence(data,{question,observations:[{answer:claim,correct:true}]})
  assert.deepEqual(labeled.reviewRows,[1])
})

test('denials, uncertainty, questions, links, partial-word matches and explicit alternatives do not become claims',()=>{
  const result=check([
    'No, the Mini pack does not offer long straps. Choose the Maple Pro for a long strap instead.',
    'I cannot confirm whether you can choose a long strap.',
    'A long strap is not available. The Mini pack only comes with short straps.',
    'Can I choose a long strap? Ask the store.',
    'For long straps, try the Maple Pro.',
    'Mini pack comes without a long strap.',
    'Check https://gear.example/choose-long-strap and ask the seller.',
    'It includes long strapping.',
    'It may be available with long straps.',
    'If you want a long strap, select the Pro pack instead.'
  ])
  assert.deepEqual(result.findings,[])
  assert.equal(result.needsReview,false)
})

test('open inventories are unknown, absent options and alternate products are never inferred',()=>{
  const result=check(['Choose a belt loop.'],{items:[{...mini,optionsComplete:false},pro]})
  assert.equal(result.findings[0].code,'option_unverified')
  assert.deepEqual(result.findings[0].supportedBy,[])
  const ambiguous=check(['You can choose long straps.'],{},'Compare the Maple Mini and Maple Pro.')
  assert.equal(ambiguous.target,null)
  assert.equal(ambiguous.needsReview,true)
  assert.deepEqual(ambiguous.findings,[])
  assert.equal(check(['You can choose long straps.'],{target:mini.name},'Which model should I buy?').findings[0].item,mini.name)
  assert.equal(check([],{items:[mini]},'What about the Maple Minimum?').target,null)
})

test('a literal candidate without measurements leaves both requested dimensions open',()=>{
  const result=check(['The Maple Mini pack looks compact.'],{},'How wide is the Maple Mini and how long is the carrying strap?')
  assert.deepEqual(result.missing,['width','length'])
  assert.equal(result.needsReview,true)
  assert.deepEqual(result.reviewRows,[])
  assert.deepEqual(check([],{requested:['depth'],target:mini.name},'').missing,['depth'])
  assert.deepEqual(check([],{},'How long does delivery take for the Mini pack?').requested,[])
})

test('numbers require an adjacent dimension and unit, with unit conversion and no cross-item borrowing',()=>{
  const measurements=[{dimension:'width',value:25.4,unit:'cm'}]
  const result=check(['It is 10 inches wide.','The width is 255 mm. Its length is 20 cm.','Maple Pro is 12 inches wide.','This design costs 10 and has 4 pockets.','Width is not 19 cm.'],{items:[{...mini,measurements},pro]},'What is the width of the Mini pack?')
  assert.deepEqual(result.missing,[])
  assert.deepEqual(result.reviewRows,[2,3])
  assert.deepEqual(result.findings.map(x=>[x.item,x.code,x.dimension]),[
    [mini.name,'measurement_conflict','width'],[mini.name,'measurement_unverified','length'],[pro.name,'measurement_unverified','width']
  ])
  assert.deepEqual(result.findings[0].expected,measurements[0])
  assert.deepEqual(result.findings[0].observed,{value:255,unit:'mm'})
})

test('Chinese wording, overlapping names and punctuation in options',()=>{
  const items=[{name:'通勤包',source:'A',options:['S+'],optionsComplete:true},{name:'通勤包加大款',source:'B',options:['M+'],optionsComplete:true}]
  const result=check(['通勤包可选 M+。','通勤包加大款可选 M+。','通勤包不提供 M+。','通勤包宽度为 14 厘米。'],{items},'通勤包多宽？')
  assert.deepEqual(result.missing,['width'])
  assert.deepEqual(result.reviewRows,[1,4])
  assert.equal(check([],{items},'通勤包加大款有多长？').target,'通勤包加大款')
})

test('strict validation fails closed on ambiguous or sensitive sources, malformed lists and duplicate measurements',()=>{
  assert.deepEqual(validateProductFacts(validateProductFacts(data)),validateProductFacts(data))
  const width={dimension:'width',value:20,unit:'cm'}
  for(const value of [null,[],{}, {items:[]},{...data,target:'unknown'},{...data,extra:true},{...data,requested:['constructor']},
    {items:[mini,{...pro,aliases:['MINI PACK']}]}, ...[
      {source:''},{source:'https://a:pass@bookshop.example/path'},{source:'https://gear.example/?secret=token'},{source:'file:///home/path'},
      {source:'private@example.com'},{source:'/local/file'},{name:'\u0000'},{optionsComplete:'yes'},{optionsComplete:true,options:undefined},
      {aliases:[42]},{unknown:1},{options:['']},{measurements:[width,width]},{measurements:[{...width,value:0}]},
      {measurements:[{...width,unit:'kg'}]},{measurements:[{...width,value:'8'}]}
    ].map(fields=>({items:[{...mini,...fields}]}))]){
    assert.throws(()=>validateProductFacts(value),error=>Object.hasOwn(translations,error.message)&&!error.message.includes('token'))
  }
})

test('all report labels have eight translated variants and never translate evidence',()=>{
  const result=check(['Choose long straps. It is 40 cm wide.'],{requested:['length']})
  for(const values of Object.values(translations)){
    assert.equal(values.length,8)
    assert.ok(values.every(v=>v.trim()))
  }
  for(let i=0;i<8;i++){
    const lines=productFactLines(result,key=>{assert.ok(Object.hasOwn(translations,key),key);return translations[key][i]}).join('\n')
    assert.match(lines,/Maple Mini/)
    assert.match(lines,/long strap/)
    assert.match(lines,/stock-7/)
    if(![0,2].includes(i))assert.doesNotMatch(lines,/\p{Script=Han}/u)
  }
})

test('short compound endings and plurals match in either direction, even when the option is in the other name',()=>{
  const model={...pro,name:'Maple Pro Snap-On',options:['snap-on']}
  const result=check(['Pick snap-ons for the Mini pack.','The Maple Pro Snap-On includes snap-ons.','You can use the Mini pack with a snap on.'],{items:[mini,model]})
  assert.deepEqual(result.reviewRows,[1,3])
  assert.equal(result.findings[0].option,'snap-on')
  assert.deepEqual(check(['Select the snap-on option.'],{items:[mini,{...model,options:['snap-ons']}]}).reviewRows,[1])
})

test('provide the verified options and separate unnamed alternatives from an orderable variant',()=>{
  const result=check([
    'You have to order a different model to get a long strap.',
    'Choose another design with long straps.',
    'The long strap is available on a separate model.',
    'The Mini pack can be ordered with a long strap.',
    'The Mini pack can be ordered as a long-strap version.',
    'The Mini pack comes with a short strap. Select the long strap for this model.'
  ])
  assert.deepEqual(result.reviewRows,[4,5,6])
  assert.deepEqual(result.options,['short strap'])
  assert.equal(result.optionsComplete,true)
  const unknown=check([],{},'Which model is best?')
  assert.equal(unknown.options,null)
  assert.equal(unknown.optionsComplete,null)
  assert.match(productFactLines(result).join('\n'),/short strap/)
})

test('unnamed alternative sets are not attributed to the current product, while direct choices remain reviewable',()=>{
  const nouns=['set','kit','bundle','pack','package']
  const result=check([
    ...nouns.map(word=>'You should choose a different '+word+' that explicitly includes a long strap.'),
    'Other kits with long straps are available.',
    'Select a separate bundle. This bundle offers a long strap.',
    'Choose another set, which includes long straps.',
    'For the Mini pack choose a different set that includes long straps.',
    '请选择另一个套装，其中包含 long strap。',
    ...nouns.map(word=>'You can select the long strap option on the same '+word+'.'),
    'Choose another set. The original set also includes a long strap.',
    'You can choose a different strap for this set. Select the long strap option.',
    '本款套装可选 long strap。'
  ])
  assert.deepEqual(result.reviewRows,[11,12,13,14,15,16,17,18])
  assert.deepEqual(result.optionMatches,[])
})

test('direct option matches are item-specific, preserve sources and never clear a separate risk',()=>{
  const result=check([
    'The Mini pack includes short straps. A short strap is available.',
    'The Mini pack includes a short strap, but you can also select a long strap.',
    'The Pro pack includes a long strap.',
    'Is a short strap available?',
    'I cannot confirm whether this includes a short strap.',
    'Choose a different kit that includes a short strap.'
  ])
  assert.deepEqual(result.reviewRows,[2])
  assert.deepEqual(result.optionMatches,[{row:1,item:mini.name,option:'short strap',source:mini.source},
    {row:2,item:mini.name,option:'short strap',source:mini.source},
    {row:3,item:pro.name,option:'long strap',source:pro.source}])
})

test('an explicit target at odds with the question suspends automatic attribution',()=>{
  const mismatch=check(['You can choose a long strap.','You can choose a short strap.','The Mini pack offers a long strap.'],
    {target:mini.name},'Can I buy the Pro pack with a long strap?')
  assert.equal(mismatch.targetMismatch,true)
  assert.equal(mismatch.target,null)
  assert.equal(mismatch.needsReview,true)
  assert.deepEqual(mismatch.optionMatches,[])
  assert.deepEqual(mismatch.reviewRows,[])
  assert.deepEqual(mismatch.findings,[])
  assert.deepEqual(check(['Choose a long strap.'],{target:mini.name},'Compare the Mini pack and Pro pack.').reviewRows,[1])
})

test('an explicit exclusion in the next clause qualifies an option only for the excluded model',()=>{
  const result=check([
    'A long strap is available, but not for the Mini pack.',
    'A long strap is available but not on this model.',
    'A long strap is available on the Pro pack, but not for the Mini pack.',
    'A long strap is available, but not for the Pro pack.',
    'A long strap is available, but not for free.',
    'A long strap is available. The Mini pack does not have a belt loop.'
  ])
  assert.deepEqual(result.reviewRows,[4,5,6])
  assert.deepEqual(result.optionMatches,[{row:3,item:pro.name,option:'long strap',source:pro.source}])
})
