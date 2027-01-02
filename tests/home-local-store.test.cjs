const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { createHash,randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const restore = require('../scripts/import-home-store.cjs');
const store = require('../lib/home-local-store.cjs');

test('isolated laptop store — concurrent clients, retry, moderation, reopen and restore',async t=>{
  const dir=fs.mkdtempSync(path.join(tmpdir(),'home-local-test-'));
  process.env.HOME_TRUST_DIRECTORY=dir;
  process.env.HOME_TRUST_STORAGE='local';
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  assert.throws(()=>store.counters());
  assert(!fs.existsSync(path.join(dir,'home.sqlite')));
  const epoch='home-20261108-v2',now=new Date().toISOString(),event_id=randomUUID();
  const text=[
    {id:'home',epoch,agree_count:0,disagree_count:0,view_count:1,revision:1,updated_at:now},
    {epoch,event_id,kind:'view',created_at:now},
  ].map(r=>JSON.stringify(r)).join('\n');
  const hash=createHash('sha256').update(text).digest('hex');
  assert.throws(()=>restore(text+' ',hash,dir));
  restore(text,hash,dir);
  assert.throws(()=>restore(text,hash,dir));
  assert.equal(store.counters('view',event_id).applied,false);
  assert.throws(()=>store.counters('agree',event_id));
  const shared=randomUUID();
  await Promise.all(Array.from({length:4},()=>new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,['-e',`
      const s=require('./lib/home-local-store.cjs');
      s.counters('agree','${shared}');
      for(let i=0;i<25;i++)s.counters('view',require('crypto').randomUUID());
      s.add('測試','fixture',3,require('crypto').randomUUID());
    `],{stdio:'ignore'});
    p.on('error',reject);
    p.on('exit',code=>code===0?resolve():reject(Error('client '+code)));
  })));
  const c=store.counters();
  assert.deepEqual([c.revision,c.view_count,c.agree_count,c.disagree_count],[102,101,1,0]);
  assert.equal(store.messages(false).length,3);
  const id=store.messages(false)[0].id;
  assert.equal(store.add('測試','fixture',3,id),true);
  assert.throws(()=>store.add('其他','fixture',3,id));
  assert.equal(store.add('額外','fixture',3,randomUUID()),false);
  assert(store.moderate(id,'removed'));
  assert.equal(store.messages(false).length,2);
  assert.equal(store.messages(true).length,3);
  assert(store.moderate(id,'visible'));
  const copy=fs.mkdtempSync(path.join(dir,'restore-'));
  fs.copyFileSync(path.join(dir,'home.sqlite'),path.join(copy,'home.sqlite'));
  process.env.HOME_TRUST_DIRECTORY=copy;
  assert.deepEqual(store.counters(),c);
  assert.equal(store.messages(false).length,3);
  assert.equal(store.counters('agree',shared).applied,false);
  assert.equal(store.counters('disagree',randomUUID()).disagree_count,1);
  assert.equal(store.counters().revision,103);
});

// Execute the real route handlers against a separate guest database, never .env.local.
test('two devices share confirmed totals, access checks and moderation survive retries',async t=>{
  const dir=fs.mkdtempSync(path.join(tmpdir(),'home-routes-'));
  process.env.HOME_TRUST_DIRECTORY=dir;
  process.env.HOME_TRUST_STORAGE='local';
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const epoch='home-20261108-v2',created_at=new Date().toISOString();
  const text=[{id:'home',epoch,agree_count:0,disagree_count:0,view_count:1,revision:1,updated_at:created_at},
    {epoch,event_id:randomUUID(),kind:'view',created_at}].map(r=>JSON.stringify(r)).join('\n');
  restore(text,createHash('sha256').update(text).digest('hex'),dir);
  const ts=require('typescript'),modules=new Map();
  function load(file){
    if(modules.has(file))return modules.get(file);
    const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    const mod={exports:{}};
    const resolve=id=>{
      if(id==='server-only')return {};
      if(id==='./home-local-store.cjs')return store;
      if(id==='@supabase/supabase-js')return {createClient(){throw Error('Unexpected cloud use')}};
      if(id.startsWith('@/'))return load(id.slice(2)+'.ts');
      return require(id);
    };
    new Function('exports','module','require','process',code)(mod.exports,mod,resolve,{env:{GUESTBOOK_HASH_SECRET:randomUUID()}});
    modules.set(file,mod.exports);
    return mod.exports;
  }
  const counter=load('lib/home-trust-counters.ts'),guest=load('app/api/guestbook/route.ts'),admin=load('lib/guestbook-store.ts');
  const req=(device,body,origin='https://local.test')=>new Request('https://local.test/api/guestbook',{
    method:body?'POST':'GET',headers:{origin,'x-real-ip':device},body:body?JSON.stringify(body):undefined});
  const event={epoch,eventId:randomUUID()};
  assert.equal((await counter.handleHomeTrustIncrement('agree',req('a',event,'https://other.test'))).status,403);
  await counter.handleHomeTrustIncrement('agree',req('a',event));
  const duplicate=await counter.handleHomeTrustIncrement('agree',req('a',event));
  assert.equal((await duplicate.json()).applied,false);
  assert.equal((await (await counter.handleHomeTrustRead()).json()).agreeCount,1);
  const post={body:'測試留言',requestId:randomUUID()};
  assert.equal((await guest.POST(req('a',post,'https://other.test'))).status,403);
  for(let i=0;i<2;i++)assert.equal((await guest.POST(req('a',post))).status,201);
  const read=async device=>(await (await guest.GET(req(device))).json()).messages;
  const list=await read('b');
  assert.equal(list.length,1);
  assert.equal(list[0].mine,false);
  assert.equal((await read('a'))[0].mine,true);
  assert(!('author_key' in list[0]));
  assert(await admin.setMessageStatus(list[0].id,'removed'));
  assert.equal((await read('b')).length,0);
  assert.equal((await admin.listAllMessagesForAdmin())[0].status,'removed');
  assert(await admin.setMessageStatus(list[0].id,'visible'));
  assert.equal((await read('a'))[0].id,list[0].id);
  process.env.HOME_TRUST_DIRECTORY=path.join(dir,'absent');
  assert.equal((await counter.handleHomeTrustRead()).status,503);
  assert(!(await guest.GET(req('b'))).ok);
});
