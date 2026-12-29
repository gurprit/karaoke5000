const test = require('node:test')
const assert = require('node:assert/strict')
const {query,search} = require('../search')
test('suffix once',()=>{
  assert.equal(query(' Queen '),'Queen karaoke')
  assert.equal(query('KARAOKE Queen'),'KARAOKE Queen')
  assert.throws(()=>query(' '))
})
test('video filter, paging and details',async()=>{
  const data = await search('a','p','key', async url=>{
    const params = new URL(url).searchParams
    if (params.has('q')) {
      assert.equal(params.get('type'),'video')
      assert.equal(params.get('pageToken'),'p')
      assert.equal(params.get('videoEmbeddable'),'true')
      return {ok:true,json:()=>({items:[{id:{videoId:'abc'}}],nextPageToken:'next'})}
    }
    return {ok:true,json:()=>({items:[{id:'abc',snippet:{title:'a',channelTitle:'b',thumbnails:{medium:{url:'img'}}},contentDetails:{duration:'PT3M12S'}}]})}
  })
  assert.deepEqual(data,{next:'next',items:[{id:'abc',title:'a',channel:'b',thumbnail:'img',duration:'3m 12s'}]})
})
test('quota, empty and missing key',async()=>{
  await assert.rejects(search('x','','key',async()=>({json:()=>({error:'quotaExceeded'})})),/quota/)
  await assert.rejects(search('x','',''),/KEY/)
  assert.deepEqual(await search('x','','key',async()=>({ok:true,json:()=>({items:[]})})),{items:[]})
})
