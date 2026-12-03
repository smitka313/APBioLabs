'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const script=fs.readFileSync(path.join(root,'bench-footer.js'),'utf8');
function draw(page, initial, tracking=true, bodyContact=false, staticFooterContact=false) {
 const create=tag=>({
  tag, children:[], attrs:{}, parent:null, _text:'',
  set textContent(value){this._text=value;},
  get textContent(){return this._text+this.children.map(n=>n.textContent??n).join('');},
  get parentElement(){return this.parent;},
  get nextElementSibling(){return this.parent?.children[this.parent.children.indexOf(this)+1]||null;},
  get classList(){return {contains:value=>(this.className||'').split(' ').includes(value)};},
  get nodeValue(){return this._text;},
  set nodeValue(value){this._text=value;},
  setAttribute(k,v){this.attrs[k]=v;},
  matches(sel){return this.tag==='a'&&sel.includes('skip-link')&&this.className==='skip-link';},
  querySelector(sel){
   if(sel==='a[href^="mailto:hello@biologylabbench.com"]')return this.children.flatMap(n=>n.children||[]).find(n=>n.href?.startsWith('mailto:hello@biologylabbench.com'))||null;
   return null;
  },
  querySelectorAll(sel){return this.children.filter(n=>n.tag===sel);},
  appendChild(el){this.append(el);return el;},
  append(...els){els.forEach(el=>{if(typeof el==='object')el.parent=this;this.children.push(el);});},
  prepend(el){el.parent=this;this.children.unshift(el);},
  after(el){el.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this)+1,0,el);},
  remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
 });
 const body=create('body'),head=create('head'),footer=create('footer');
 const skip=create('a');skip.className='skip-link';
 const link=create('a');link.href='https://creativecommons.org/licenses/by-nc/4.0/';link.textContent='Source license';
 const credit=create('p');credit.append(link);footer.append(credit);
 if(initial){const p=create('p');p.textContent=initial;footer.append(p);}
 if(staticFooterContact){
  const line=create('p'), email=create('a'), note=create('p');
  email.href='mailto:hello@biologylabbench.com';
  line.append(email);
  note.className='bench-contact-note';
  footer.append(line,note);
 }
 const main=create('main');
 if(bodyContact){
  const line=create('p'), email=create('a');
  email.href='mailto:hello@biologylabbench.com?subject=Teacher%20notes';
  line.append(email); main.append(line);
 }
 body.append(skip,main,footer);
 const documentElement={attrs:{},hasAttribute(k){return k in this.attrs;},setAttribute(k,v){this.attrs[k]=String(v);},removeAttribute(k){delete this.attrs[k];},toggleAttribute(k,on){if(on)this.attrs[k]=''; else delete this.attrs[k];}};
 const document={
  readyState:'complete',currentScript:{src:'https://example.test/course/bench-footer.js'},
  documentElement,
  body,head,createElement:create,
  querySelectorAll(sel){
   if(sel!=='p > a[href^="mailto:hello@biologylabbench.com"]')return [];
   return [main,footer].flatMap(el=>el.querySelectorAll('p')).flatMap(p=>p.querySelectorAll('a')).filter(a=>a.href?.startsWith('mailto:hello@biologylabbench.com'));
  },
  createTreeWalker(p){let once=false;return {nextNode(){if(once||!p.nodeValue)return null;once=true;return p;}};},
  querySelector(sel){
   if(sel==='footer.site-footer')return footer;
   if(sel==='script[data-goatcounter]')return tracking?{}:null;
   return null;
  }
 };
 // A browser-only shim for the scroll tracker added to bench-footer.js: the sandbox has no window.
 const window={scrollY:0,addEventListener(){}};
 vm.runInNewContext(script,{document,window,requestAnimationFrame:f=>f(),location:{pathname:'/course/'+page},URL,NodeFilter:{SHOW_TEXT:4}});
 return {body,footer,link};
}
const privacy='This site counts page visits without cookies. Student names and answers stay in this browser unless you choose to share them.';
test('brand routes include both activities with and without .html, and leave the skip link first',()=>{
 for(const [slug,label] of [['lab01.html','AP Biology labs'],['openscied-b1-serengeti','Unit 1'],['openscied-b4-junco.html','Unit 4']]){
  const {body}=draw(slug,null);
  assert.equal(body.children[0].className,'skip-link');
  const masthead=body.children[1];
  assert.equal(masthead.className,'bench-activity-bar');
  const [,course,help]=masthead.children[0].children;
  assert.ok(course.textContent.endsWith(label));
  assert.equal(course.tag,'a');
  assert.equal(course.href,'https://example.test/course/'+(slug.startsWith('lab')?'ap-biology.html':'openscied-dashboard.html'));
  assert.equal(help.tag,'a');
  assert.equal(help.textContent,'Saving & help');
  assert.equal(help.href,'https://example.test/course/privacy-help.html#saving');
  assert.equal(masthead.children[0].children[0].href,'https://example.test/course/index.html');
  assert.equal(masthead.children[0].children[0].children.length,2);
 }
 for(const slug of ['ap-biology.html','openscied-dashboard','teacher-lab01.html','directions-lab01.html']){
  assert.equal(draw(slug,null).body.children[1].tag,'main');
 }
});
test('privacy statement is consistent, never added to an untracked page, and preserves source credit links',()=>{
 for(const old of [null,privacy,'Analytics count page visits only.','This site counts anonymous page visits with GoatCounter (no cookies). Nothing you type, including your name and answers, is sent anywhere.']){
  const {footer,link}=draw('lab01.html',old);
  assert.equal(footer.textContent.split(privacy).length-1,1);
  assert.ok(!/GoatCounter/i.test(footer.textContent));
  assert.equal(footer.querySelectorAll('p')[0].children[0],link);
 }
 assert.ok(!draw('lab01.html',null,false).footer.textContent.includes(privacy));
});

test('shared footer exposes the Biology Lab Bench contact, even without analytics',()=>{
 for(const page of ['index.html','ap-biology.html','openscied-dashboard','teacher-notes.html','lab01.html']){
  const {footer}=draw(page,null,false);
  const contacts=footer.querySelectorAll('p').flatMap(p=>p.children).filter(el=>el.href==='mailto:hello@biologylabbench.com');
  assert.equal(contacts.length,1,page);
  assert.equal(contacts[0].textContent,'Contact: hello@biologylabbench.com');
 }
});
test('feedback and both teacher lock families use the Lab Bench address',()=>{
 for(const page of ['feedback.html','teachers.html','teacher-notes.html','openscied-teacher-notes.html',...Array.from({length:13},(_,i)=>'teacher-lab'+String(i+1).padStart(2,'0')+'.html')]){
  const source=fs.readFileSync(path.join(root,page),'utf8');
  assert.match(source,/href="mailto:hello@biologylabbench\.com\?subject=/,page);
  assert.doesNotMatch(source,/@roseville\.k12\.mi\.us/i,page);
 }
 assert.match(fs.readFileSync(path.join(root,'tools/encrypt-notes.js'),'utf8'),/const CONTACT = 'hello@biologylabbench\.com'/);
});

test('reply guidance sits directly below the footer and teacher contact links',()=>{
 const {body,footer}=draw('teacher-notes.html',null,false,true);
 for(const area of [body.children.find(el=>el.tag==='main'),footer]){
  const lines=area.querySelectorAll('p');
  const position=lines.findIndex(p=>p.children.some(el=>el.href?.startsWith('mailto:hello@biologylabbench.com')));
  assert.ok(position>=0);
  const notes=lines.filter(p=>p.className==='bench-contact-note');
  assert.equal(notes.length,1);
  assert.equal(lines[position+1],notes[0]);
  assert.equal(notes[0].textContent,'Waiting for a reply? Please check your spam or junk folder for a message from hello@biologylabbench.com.');
 }
});

test('homepage and feedback contact notes are visible without scripts',()=>{
 for(const page of ['index.html','feedback.html']){
  const source=fs.readFileSync(path.join(root,page),'utf8');
  const footer=source.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] || '';
  assert.match(footer,/<a href="mailto:hello@biologylabbench\.com">Contact: hello@biologylabbench\.com<\/a><\/p>\s*<p class="bench-contact-note">Waiting for a reply\? Please check your spam or junk folder/,page);
 }
 const feedback=fs.readFileSync(path.join(root,'feedback.html'),'utf8');
 assert.match(feedback,/<p>Send your feedback to [^\n]*<\/p>\s*<p class="bench-contact-note">Waiting for a reply\?/);
});

test('shared branding does not duplicate a hard-coded footer contact or note',()=>{
 const {footer}=draw('index.html',null,false,false,true);
 const paragraphs=footer.querySelectorAll('p');
 assert.equal(paragraphs.flatMap(p=>p.children).filter(el=>el.href==='mailto:hello@biologylabbench.com').length,1);
 assert.equal(paragraphs.filter(p=>p.className==='bench-contact-note').length,1);
});
