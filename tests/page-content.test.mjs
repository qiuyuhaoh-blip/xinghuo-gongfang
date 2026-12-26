import test from 'node:test'
import assert from 'node:assert/strict'
import {readPage} from '../public/lab.mjs'
import {runWorkflow} from '../public/workflow.mjs'

const url='https://desk.example/guide'
const guide='Adjust the desk height until your forearms rest parallel to the floor.'
const html=body=>'<!doctype html><html><head><title>Guide</title><link rel="canonical" href="/guide"></head><body>'+body+'</body></html>'
const description=page=>runWorkflow('seo',{url,page}).facts.page.changes.find(c=>c.field==='description')

test('the proposed description and answer cite extracted content, not the consent dialog',()=>{
  const page=html('<div role="dialog"><p>We use cookies to improve your experience.</p></div>'+
    '<main><h1>How to adjust desk height</h1><p>'+guide+'</p></main>')
  assert.deepEqual(readPage(page).paragraphs,[guide])
  assert.equal(description(page).after,guide)
  const r=runWorkflow('geo',{url,page,question:'How do I adjust desk height?'})
  assert.equal(r.facts.answer.source.paragraph,1)
  assert.equal(r.facts.answer.source.excerpt,guide)
})

test('main and article regions take precedence while technical checks retain page-wide evidence',()=>{
  const source=html('<header><h1><a href="/home">Desk setup</a></h1><p>Free shipping.</p></header>'+
    '<nav><a href="/archive">All guides</a></nav><article><p>Promoted post</p></article>'+
    '<div role="main"><div class="CookieBanner"><p>Manage consent.</p></div>'+
    '<article><p>See the <a href="/chart">phone chart</a> for sizes.</p><p>'+guide+'</p></article></div>'+
    '<footer><img src="icon.png"><a href="https://other.example/">Contact</a></footer>')
  const page=readPage(source)
  assert.deepEqual(page.paragraphs,['See the phone chart for sizes.',guide])
  assert.deepEqual(page.headings,[{level:1,text:'Desk setup'}])
  assert.deepEqual(page.links,['/home','/archive','/chart','https://other.example/'])
  assert.equal(page.images.length,1)
  assert.deepEqual(page.canonical,['/guide'])
  const facts=runWorkflow('seo',{url,page:source}).facts.page
  assert.equal(facts.gate,null)
  assert.equal(facts.missingAlt,1)
  assert.equal(facts.links.internal,3)
  assert.equal(facts.links.external,1)
  assert.deepEqual(readPage('<p>Site intro</p><article><p>Actual post.</p></article>').paragraphs,['Actual post.'])
})

test('unmarked cookie banners in nine locales do not become a snippet',()=>{
  for(const banner of [
    'We use cookies to improve your experience.',
    '我们使用 Cookie 优化您的浏览体验。',
    '我們使用 Cookie 改善您的瀏覽體驗。',
    '当サイトでは利便性向上のために Cookie を使用します。',
    '이 사이트는 사용자 경험 향상을 위해 쿠키를 사용합니다.',
    'Usamos cookies para mejorar tu experiencia.',
    'Nous utilisons des cookies pour améliorer votre expérience.',
    'Wir verwenden Cookies, um Ihr Erlebnis zu verbessern.',
    'Utilizamos cookies para melhorar a sua experiência.'
  ]){
    const page=html('<main><p>'+banner+'</p><p>'+guide+'</p></main>')
    assert.deepEqual(readPage(page).paragraphs,[guide],banner)
    assert.equal(description(page).after,guide,banner)
  }
})

test('cookie guides and substantive discussions of privacy remain evidence',()=>{
  const intro='We use cookies to improve your experience.'
  const notes='A cookie banner is a notice, not proof of consent.'
  const page=html('<main><h1>Cookie policy</h1><p>'+intro+'</p><p>'+notes+'</p></main>')
  assert.deepEqual(readPage(page).paragraphs,[intro,notes])
  assert.deepEqual(readPage('<p>'+notes+'</p>').paragraphs,[notes])
  assert.deepEqual(readPage('# Cookies\n\n'+intro).paragraphs,[intro])
})

test('a page of navigation, hidden content or controls has no reliable snippet to copy',()=>{
  const body='<header>News</header><nav><a href="/help">Help</a></nav><main><div hidden><p>Stale product.</p></div>'+
    '<dialog open><p>Sign in</p></dialog><aside><p>Another story.</p></aside>'+
    '<div aria-hidden="true">Mobile copy</div><div style="display: none !important">Old copy</div>'+
    '<div class="subscription cookie-consent"><p>Accept all</p></div>'+
    '<div role="navigation">Home</div><a href="/buy">Buy now</a><button>Pay</button></main><footer>Details</footer>'
  const page=html(body)
  assert.deepEqual(readPage(page).paragraphs,[])
  assert.equal(description(page),undefined)
  assert.equal(runWorkflow('geo',{url,page,question:'What do I buy?'}).status,'waiting')
  assert.equal(description(html('<p>We use cookies to improve your experience.</p>')),undefined)
})

test('inline icons keep a sentence intact and the doctype does not turn a link into prose',()=>{
  const page=html('<article><header><h1>Desk guide</h1><p>Adjust the <span aria-hidden="true">!</span>desk.</p></header>'+
    '<div class="newsletter-popup">Subscribe!</div><section popover>Check our offers</section>'+
    '<div aria-modal="true">Sign in to read</div><label>Get emails</label><p>'+guide+'</p></article>')
  assert.deepEqual(readPage(page).paragraphs,['Adjust the desk.',guide])
  assert.deepEqual(readPage(html('<a href="/">Home</a>')).paragraphs,[])
  assert.deepEqual(readPage('# Desk guide\n\nWe use cookies to improve your experience.\n\n'+guide).paragraphs,[guide])
})

test('excluded content cannot shift a later paragraph number in the answer evidence',()=>{
  const page=html('<main><p>Install all of the supplied parts.</p>'+
    '<div class="modal"><div><p>Adjust the desk height</p></div></div><p>'+guide+'</p></main>')
  const r=runWorkflow('geo',{url,page,question:'How do I adjust desk height?'})
  assert.equal(r.facts.answer.source.paragraph,2)
  assert.equal(r.facts.answer.source.excerpt,guide)
})
