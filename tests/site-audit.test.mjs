import test from 'node:test'
import assert from 'node:assert/strict'
import {auditSite, AuditError} from '../site/audit.mjs'
import {publicAddress} from '../site/url.mjs'
import {parseRobots} from '../site/robots.mjs'

const root='https://store.example/'
const endpoint={family:4,address:'93.184.216.34'}
const allow=body=>({status:200,headers:{'content-type':'text/plain'},body})
const html=(body,headers={})=>({status:200,headers:{'content-type':'text/html; charset=utf-8',...headers},body})
const anchor=path=>'<a href="'+path+'">View</a>'
const code=value=>error=>error instanceof AuditError&&error.code===value&&error.message===value

// A host lookup and all requests are in-memory doubles. No external services.
function fixture(routes={},deps={}){
  const requests=[],waits=[],lookups=[]
  const io={
    lookup:async host=>{lookups.push(host);return [endpoint]},
    sleep:async ms=>{waits.push(ms)},
    request:async (url,{address,signal})=>{
      requests.push(url.pathname)
      assert.equal(url.origin,new URL(root).origin)
      assert.deepEqual(address,endpoint)
      assert.ok(!signal.aborted)
      const response=routes[url.pathname]??{status:404}
      return typeof response==='function'?response():response
    },...deps
  }
  return {requests,waits,lookups,run:(args={})=>auditSite({url:root,...args},io)}
}

test('input validation happens before DNS and never echoes a rejected private string',async()=>{
  const f=fixture()
  for(const url of ['','store.example','//store.example','http://store.example/','https:///abc/',
    'https://localhost','https://192.168.1.1','https://[::1]','https://2130706433','https://x.local/',
    'https://store.example:9443/','https://pass@bookshop.example/','https://store.example./',
    root+'?session=demo',root+'p/%3Fx',root+'p%2fcheckout',root+'cart/add/4',root+'%6Cogin',
    root+'oauth/callback',root+'%252fcheckout',root+'admin/',root+'assets/file.svg',root+'pay',
    root+'foo\\bar',root+'a\\n',root+'path%00.pdf',root+'products/../checkout']){
    await assert.rejects(f.run({url}),e=>['invalid_url','unsafe_url'].includes(e.code)&&!e.message.includes(url||'demo'))
  }
  for(const limit of [0,7,1.5,'3',null,{},NaN])await assert.rejects(f.run({limit}),code('invalid_limit'))
  await assert.rejects(f.run({headers:{}}),code('invalid_url'))
  assert.deepEqual(f.lookups,[])
})

test('refuses IP literals, local networks, special ranges and mixed DNS answers',async()=>{
  for(const ip of ['','bad','10.0.0.8','127.0.0.2','169.254.10.1','172.31.7.2','192.0.2.8',
    '100.66.0.1','192.168.2.55','198.18.4.2','203.0.113.5','224.2.2.2','255.255.255.255',
    '::','::1','::ffff:7f00:1','fe80::3','fc00::2','2001:db8::1','2002:7f00:1::','3fff::1','64:ff9b::1']){
    assert.equal(publicAddress(ip),false,ip)
  }
  for(const ip of [endpoint.address,'2606:4700:4700::1111'])assert.equal(publicAddress(ip),true)
  for(const answers of [[endpoint,{address:'::1',family:6}],[{...endpoint,family:6}],[]]){
    const f=fixture({},{lookup:async()=>answers})
    await assert.rejects(f.run(),code('unsafe_url'))
    assert.deepEqual(f.requests,[])
  }
})

test('robots groups, longest path, wildcard, tie, end anchor, UTF-8 and crawl delay',()=>{
  const policy=parseRobots([
    'User-agent: *','Disallow: /','User-Agent: other','User-agent: XINGHUOAUDIT','Disallow: /staff',
    'Disallow: /sale/*/end$','Allow: /staff/books','Disallow: /staff/books','Crawl-delay: 2.5',
    'User-Agent: XinghuoAudit','Disallow: /%7Eteam','Disallow: /书单 # note'
  ].join('\r\n'))
  for(const path of ['/staff','/staff/notes','/sale/winter/end','/~team','/%E4%B9%A6%E5%8D%95'])assert.ok(!policy.allows(path),path)
  for(const path of ['/','/staff/books','/sale/winter/endings'])assert.ok(policy.allows(path),path)
  assert.equal(policy.delay,2500)
  assert.ok(!parseRobots('User-agent: *\nDisallow: /*.html$').allows('/guide/a.html'))
})

test('honors site policies and refuses unavailable or invalid robots responses',async()=>{
  for(const [response,key] of [[{status:403},'robots'],[{status:503},'robots'],[{status:429},'rate_limited'],
    [allow('User-agent: *\nDisallow: /'),'robots'],[html('<p>Consent required.</p>'),'robots']]){
    const f=fixture({'/robots.txt':response})
    await assert.rejects(f.run(),code(key))
    assert.deepEqual(f.requests,['/robots.txt'])
  }
})

test('one lookup, same-origin pages, bounded sampling, no actions, scripts or private query strings',async()=>{
  const paths=['/history','/products/one','/products/two','/collections/desk','/guides/use']
  const f=fixture({
    '/robots.txt':allow('User-agent: *\nDisallow: /products/two\nCrawl-delay: 1.2'),
    '/':html('<script>'+anchor('/script')+'</script><a rel="nofollow" href="/private">skip</a>'+
      ['https://other.example/','/login','/add-to-cart','/orders/1','/newsletter/unsubscribe',
        '/page?session=demo','/banner.png','/checkout','/download/1',...paths,'/products/one#see'].map(anchor).join('')),
    ...Object.fromEntries(paths.map(path=>[path,html('<p>Product facts</p>')]))
  })
  const result=await f.run({url:root+'#start'})
  assert.deepEqual(f.lookups,['store.example'])
  assert.deepEqual(f.requests.slice(0,2),['/robots.txt','/'])
  assert.deepEqual(f.requests.slice(2).sort(),['/collections/desk','/guides/use','/products/one'])
  assert.equal(result.pages.length,4)
  assert.equal(result.url,root)
  assert.equal(result.coverage.attempted,4)
  assert.equal(result.coverage.bytes,result.pages.reduce((n,p)=>n+p.bytes,0))
  assert.ok(f.waits.every(ms=>ms>=1200))
  assert.equal(result.stop,null)
  assert.deepEqual(result.errors,[])
})

test('strict redirect policy applies before every fetch and respects robots',async()=>{
  const move=location=>({status:302,headers:{location}})
  for(const [location,key] of [['http://store.example/','redirect'],['//other.example/','redirect'],
    ['/login','redirect'],['/','redirect'],['/hidden','robots'],['/r?session=demo','redirect']]){
    const f=fixture({'/robots.txt':allow('User-agent: *\nDisallow: /hidden'),'/':move(location)})
    await assert.rejects(f.run(),code(key))
    assert.deepEqual(f.requests,['/robots.txt','/'])
  }
  const f=fixture({'/':move('/home'),'/home':html('Welcome')})
  assert.equal((await f.run()).pages[0].url,root+'home')
})

test('stops after 429, preserves previous successful pages, skips ordinary missing links',async()=>{
  const f=fixture({'/':html(['/first','/second','/third'].map(anchor).join('')),'/second':{status:429}})
  const data=await f.run()
  assert.deepEqual(f.requests,['/robots.txt','/','/first','/second'])
  assert.equal(data.stop,'rate_limited')
  assert.deepEqual(data.errors,[{code:'http',status:404},{code:'rate_limited',status:429}])
  assert.equal(data.pages.length,1)
  await assert.rejects(fixture({'/':{status:429}}).run(),code('rate_limited'))
})

test('honors base, nofollow and generic indexing response directives without claiming bot-specific ones',async()=>{
  for(const [source,headers,noindex] of [
    ['<base href="https://other.example/">'+anchor('/skip'),{'x-robots-tag':'noindex'},true],
    ['<meta name="robots" content="nofollow">'+anchor('/skip'),{'x-robots-tag':'bot: noindex'},false],
    [anchor('/skip'),{'x-robots-tag':'none'},true]
  ]){
    const f=fixture({'/':html(source,headers)})
    const result=await f.run()
    assert.equal(result.pages[0].headerNoindex,noindex)
    assert.deepEqual(f.requests,['/robots.txt','/'])
  }
})

test('rejects large or non-document replies and propagates cancellation even during resolution',async()=>{
  for(const [reply,key] of [[html('z'.repeat(1_000_001)),'too_large'],[allow('not a page'),'not_html'],
    [html(''),'not_html'],[html('x',{ 'content-disposition':'attachment' }),'not_html'],
    [()=>{throw Error('private failure message')},'network']]){
    await assert.rejects(fixture({'/':reply}).run(),code(key))
  }
  const ctrl=new AbortController()
  const pending=fixture({},{lookup:()=>new Promise(()=>{}),signal:ctrl.signal}).run()
  ctrl.abort()
  await assert.rejects(pending,code('aborted'))
})


test('payment actions inside ordinary product slugs never consume sampling slots',async()=>{
  const blocked=['custom-payment','customer_pay-now','more.CHECKOUT.html','special-invoice-link',
    'pro%2Dpayment%2Dpage','extra%20pay%20now','client-check-out','quote_invoices']
  const f=fixture({'/':html([...blocked,'repayment-guide'].map(slug=>anchor('/products/'+slug)).join('')),
    '/products/repayment-guide':html('Public guide')})
  const result=await f.run()
  assert.deepEqual(f.requests,['/robots.txt','/','/products/repayment-guide'])
  assert.equal(result.coverage.discovered,2)
  for(const slug of blocked)await assert.rejects(f.run({url:root+'products/'+slug}),code('unsafe_url'))
  assert.equal(f.lookups.length,1)
})

test('samples a representative mix from the content before repeated menu items',async()=>{
  const menu=Array.from({length:120},(_,i)=>anchor('/products/menu-'+i)).join('')
  const paths=['/products/desk','/collections/tables','/guides/choosing']
  const f=fixture({
    '/':html('<header>'+menu+anchor('/guides/list')+'</header>'+anchor('/collections/all')+
      '<main><nav>'+anchor('/collections/nav')+'</nav>'+paths.map(anchor).join('')+
      anchor('/products/stool')+'</main><footer>'+anchor('/products/chair')+'</footer>'),
    ...Object.fromEntries(paths.map(path=>[path,html('<p>Content</p>')]))
  })
  const result=await f.run()
  assert.deepEqual(f.requests.slice(2),paths)
  assert.equal(result.pages.length,4)
})

test('site byte budget includes all sampled documents, retaining complete pages only',async()=>{
  const page='p'.repeat(1_000_000)
  const f=fixture({'/':html((['/a','/b','/c'].map(anchor).join('')).padEnd(1_000_000,' ')),
    '/a':html(page),'/b':html(page),'/c':html(page)})
  const result=await f.run()
  assert.equal(result.stop,'too_large')
  assert.equal(result.coverage.bytes,3_000_000)
  assert.deepEqual(f.requests,['/robots.txt','/','/a','/b'])
  assert.equal(result.pages.length,3)
  assert.equal(result.coverage.skipped,1)
})

test('an article beats its blog index even if the index has a more prominent link',async()=>{
  const page='/en/blogs/notebooks/writing-tips'
  const index='/en/blogs/notebooks'
  const f=fixture({'/':html('<main>'+anchor(index)+'</main><footer>'+anchor(page)+'</footer>'),
    [page]:html('Writing tips'),[index]:html('All posts')})
  const result=await f.run({limit:2})
  assert.equal(result.pages[1].url,new URL(page,root).href)
  const fallback=fixture({'/':html(anchor(index)),[index]:html('All posts')})
  assert.equal((await fallback.run()).pages[1].url,new URL(index,root).href)
})

test('stops on explicit verification interstitials including HTTP 200, leaving previous pages intact',async()=>{
  for(const response of [html('Hold on',{'cf-mitigated':'challenge'}),
    html('Verify',{'x-amzn-waf-action':'captcha'}),
    html('<title>Just a moment...</title><script src="/cdn-cgi/challenge-platform/script.js"></script>')]){
    await assert.rejects(fixture({'/':response}).run(),code('not_html'))
    const f=fixture({'/':html(anchor('/gate')+anchor('/more')),'/gate':response})
    const result=await f.run()
    assert.deepEqual(f.requests,['/robots.txt','/','/gate'])
    assert.equal(result.stop,'not_html')
    assert.equal(result.pages.length,1)
    assert.deepEqual(result.errors,[{code:'not_html'}])
  }
  const f=fixture({'/':html('<title>Security check</title>'+anchor('/binary')+anchor('/more')),
    '/binary':allow('Unsupported document'),'/more':html('More')})
  assert.equal((await f.run()).pages.length,2)
})

test('generic indexing directives survive preview settings and agent-specific fields',async()=>{
  for(const value of ['max-snippet:50, noindex','*: noindex',['specialbot: index','none']]){
    const f=fixture({'/':html('Demo',{'x-robots-tag':value})})
    assert.equal((await f.run()).pages[0].headerNoindex,true)
  }
})
