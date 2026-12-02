'use strict';
const T=require('./_h'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const site=await T.serve();let b;
 try{
  // Include generated handouts and protected teacher envelopes without touching their contents.
  const pages=fs.readdirSync(T.ROOT).filter(f=>f.endsWith('.html'));
  for(const f of pages){
    const html=fs.readFileSync(path.join(T.ROOT,f),'utf8');
    assert.match(html,f==='404.html'?/bench-footer\.js/:/src=["']domain-redirect\.js["']/,f+' uses shared footer branding');
  }
  b=await T.launch();const shots=process.env.BENCH_SCREENSHOTS;
  if(shots)fs.mkdirSync(shots,{recursive:true});
  for(const [width,dark] of [[390,true],[768,false],[1366,false],[1920,false]]){
   const ctx=await T.ctxFor(b,{width,height:950,dark,reduced:true});
   try{
    const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.route(/gc\.zgo\.at|fonts\.(?:googleapis|gstatic)\.com/,r=>r.fulfill({status:200,body:''}));
    await p.goto(site.url+'index.html');await p.evaluate(()=>localStorage.removeItem('aplab:pref:theme'));await p.reload();
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark',
      'fresh visitor starts in Dark even with a light OS');
    const homeTheme=p.getByRole('combobox',{name:'Theme',exact:true});
    const chooseWelcomeTheme=async name=>{
      await homeTheme.selectOption(name.toLowerCase());
      await p.evaluate(()=>window.scrollTo(0,0));
    };
    assert.equal(await homeTheme.count(),1);
    assert.equal(await homeTheme.locator('xpath=ancestor::footer').count(),1);
    assert.equal(await p.locator('.bench-welcome-brand [data-bench-theme], .bench-welcome-brand select').count(),0);
    assert.deepEqual(await homeTheme.locator('option').evaluateAll(options=>options.map(o=>o.value)),['light','dark','auto']);
    assert.equal(await homeTheme.inputValue(),'dark');
    assert((await homeTheme.boundingBox()).height>=44,'the footer theme control is easy to tap');
    if(width<=650){
      const row=await p.locator('.bench-welcome-brand').evaluate(header=>
        ['.bench-logo','.welcome-for-teachers'].map(s=>header.querySelector(s).getBoundingClientRect().toJSON()));
      assert(row[0].width>=190 && row[0].right<row[1].left && row[1].right<=width &&
        Math.abs((row[0].top+row[0].bottom)-(row[1].top+row[1].bottom))<3,
        'mobile header gives the wordmark and teacher link their own space: '+JSON.stringify(row));
    }
    await chooseWelcomeTheme('Auto');
    await p.reload();
    assert.deepEqual(await p.evaluate(()=>[document.documentElement.getAttribute('data-theme'),localStorage.getItem('aplab:pref:theme')]),[null,'auto']);
    if(width===1366){
      await p.goto(site.url+'ap-biology.html');
      assert.equal(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')),null,
        'explicit Auto survives a switch to AP Biology');
      await p.goto(site.url+'openscied-dashboard.html');
      assert.equal(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')),null,
        'explicit Auto survives a switch to OpenSciEd');
      await p.evaluate(()=>localStorage.removeItem('aplab:pref:theme'));
      await p.reload();
      assert.equal(await p.evaluate(()=>document.documentElement.getAttribute('data-theme')),'dark',
        'direct first visit to OpenSciEd also starts in Dark');
      await p.goto(site.url+'index.html');
    }
    // The 1366px course-switch case above explicitly clears the saved preference.
    assert.equal(await homeTheme.inputValue(),width===1366?'dark':'auto',
      'the footer selector follows the saved setting, or Dark after the reset');
    await chooseWelcomeTheme(dark?'Dark':'Light');
    const verifyFooter=async (darkExpected)=>{
     const mark=p.getByRole('link',{name:'Return to the Biology Lab Bench welcome page',exact:true});
     await mark.waitFor();
     assert.equal(await mark.count(),1);
     assert.equal(await mark.evaluate(el=>new URL(el.href).pathname),'/index.html');
     assert(await mark.evaluate(el=>!!el.closest('footer')));
     const picture=mark.locator('img:visible');
     assert.equal(await picture.count(),1);
     if(typeof darkExpected==='boolean')assert.match(await picture.getAttribute('class'),darkExpected?/dark/:/light/);
     await picture.scrollIntoViewIfNeeded();
     assert(await picture.evaluate(img=>img.decode().then(()=>img.naturalWidth===550)));
     await p.evaluate(()=>window.scrollTo(0,0));
    };
    const layout=async k=>{
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+k+' layout');
     const logo=p.locator('.bench-logo img:visible');assert.equal(await logo.count(),1);
     assert(await logo.evaluate(img=>img.decode().then(()=>img.naturalWidth>0)));
     const brand=await logo.boundingBox();
     const heading=await p.getByRole('heading',{level:1}).boundingBox();
     const min=k==='welcome'?(width>=1366?270:width<=650?190:195):(width>=1366?235:160);
     assert(brand.width>=min && brand.y+brand.height<=heading.y,
       width+' '+k+' logo and wordmark lead the page');
     if(shots)await p.screenshot({path:path.join(shots,width+'-'+k+'.png'),fullPage:k==='welcome',animations:'disabled'});
    };
    assert.match(await p.getByRole('heading',{level:1}).textContent(),/Choose your course/);
    const why=p.getByRole('region',{name:'Why these labs are different'});
    assert.equal(await why.locator('.bench-why-copy > ul > li').count(),3);
    assert.equal(await p.locator('.bench-data-note p').first().textContent(),"Use a virtual lab when a student misses class or you don’t have the equipment.");
    assert(await p.evaluate(()=>{
      const cards=document.querySelector('.bench-choices'),search=document.querySelector('.bench-search'),why=document.querySelector('.bench-why');
      return !!(cards.compareDocumentPosition(search)&Node.DOCUMENT_POSITION_FOLLOWING) &&
        !!(search.compareDocumentPosition(why)&Node.DOCUMENT_POSITION_FOLLOWING);
    }),'search comes after the course cards and before the showcase');
    const whyActions=why.locator('.bench-why-actions');
    const apBrowse=whyActions.getByRole('link',{name:'Browse the AP labs',exact:true});
    const oseBrowse=whyActions.getByRole('link',{name:'Browse OpenSciEd activities',exact:true});
    assert.equal(await apBrowse.getAttribute('href'),'ap-biology.html');
    assert.equal(await oseBrowse.getAttribute('href'),'openscied-dashboard.html');
    assert.equal(await oseBrowse.getAttribute('class'),await apBrowse.getAttribute('class'),
      'the lower landing section gives both courses equally styled links');
    assert.equal(await p.locator('.bench-choice').count(),2);assert.equal(await p.locator('.bench-choice-art').count(),2);
    const guides=await p.locator('.bench-guide').evaluateAll(l=>l.map(a=>a.getAttribute('href')));
    assert.deepEqual(guides,['teacher-hub.html','openscied-teacher-guide.html']); // owner decision: the AP teacher link goes to the Teacher Hub
    const art=await p.locator('.bench-choice-art').evaluateAll(list=>Promise.all(list.map(async img=>{
      await img.decode();
      // Width-descriptor srcsets expose density-corrected, rounded natural dimensions.
      // Decode the selected file without srcset to measure its actual pixel dimensions.
      const asset=new Image();
      asset.src=img.currentSrc;
      await asset.decode();
      const box=img.getBoundingClientRect(), css=getComputedStyle(img);
      const contentHeight=box.height-parseFloat(css.borderTopWidth)-parseFloat(css.borderBottomWidth);
      return {src:img.getAttribute('src'),current:new URL(img.currentSrc).pathname,
        intrinsic:asset.naturalWidth/asset.naturalHeight, rendered:box.width/contentHeight,
        width:box.width, top:box.top, fit:css.objectFit, alt:img.getAttribute('alt')};
    })));
    for(const [i,course] of ['ap','cell'].entries()){
      const stem='assets/bench-welcome-'+course+'-illustration';
      assert.equal(art[i].src,stem+'.webp');
      assert([stem+'.webp',stem+'-small.webp'].includes(art[i].current.slice(1)));
      assert(Math.abs(art[i].intrinsic-960/364)<0.01 && Math.abs(art[i].rendered-960/364)<0.04,
        width+'px '+course+' artwork preserves its full panoramic composition: '+JSON.stringify(art[i]));
      assert.equal(art[i].fit,'contain','the artwork must not crop at narrow widths');
      assert.equal(art[i].alt,'','course title already identifies the decorative artwork');
    }
    assert(Math.abs(art[0].width-art[1].width)<1,'both course illustrations have equal prominence');
    assert.equal(art[1].top>art[0].top+1,width<=650,'course artwork stacks only at phone widths');
    // A short browser window must show both real course controls at the initial scroll position.
    await p.setViewportSize({width,height:width<=390?568:600});
    await p.evaluate(()=>window.scrollTo(0,0));
    const quick=p.getByRole('navigation',{name:'Choose a course',exact:true});
    const quickLinks=await quick.getByRole('link').evaluateAll(links=>links.map(a=>{
      const {top,bottom,height,left,right}=a.getBoundingClientRect();
      return {href:a.getAttribute('href'),top,bottom,height,left,right};
    }));
    assert.deepEqual(quickLinks.map(x=>x.href),['ap-biology.html','openscied-dashboard.html']);
    const fold=await p.evaluate(()=>({width:innerWidth,height:innerHeight,scroll:scrollY}));
    assert.equal(fold.scroll,0);
    const headerGap=await p.evaluate(()=>document.querySelector('.bench-welcome-hero').getBoundingClientRect().top-
      document.querySelector('.bench-welcome-brand').getBoundingClientRect().bottom);
    assert(Math.abs(headerGap)<=1,width+'px: the hero starts directly below the masthead');
    for(const link of quickLinks)assert(link.top>=0&&link.bottom<=fold.height&&link.height>=44&&link.left>=0&&link.right<=fold.width,
      width+'px: both initial course links are fully visible and tappable: '+JSON.stringify({fold,link}));
    if(shots)await p.screenshot({path:path.join(shots,width+'-welcome-first-screen.png'),animations:'disabled'});
    await p.setViewportSize({width,height:950});
    await verifyFooter(dark);await layout('welcome');
    const map=why.locator('.bench-why-overview img');
    await map.scrollIntoViewIfNeeded();
    assert(await map.evaluate(img=>img.decode().then(()=>img.naturalWidth===1000 && img.naturalHeight===660)));
    assert.equal(await why.getByRole('link',{name:'Try the migration map'}).getAttribute('href'),'openscied-b1-migration.html');
    const report=why.locator('.bench-why-report');
    assert.equal(await report.getByRole('table',{name:'Average water lost in two hours'}).count(),1);
    assert.deepEqual(await report.locator('td').allTextContents(),['4.3 g','1.1 g']);
    assert.match(await report.locator('blockquote').innerText(),/slows net evaporation/);
    const reportPanels=await report.locator('.bench-report-columns > div').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    if(width>=1366)assert(reportPanels[0].right<reportPanels[1].left,'the results and reasoning sit side by side on desktop');
    if(width<=390)assert(reportPanels[0].bottom<reportPanels[1].top,'the report stacks for readable phone text');
    const showcase=await why.evaluate(el=>{
      const box=sel=>el.querySelector(sel).getBoundingClientRect().toJSON();
      return {copy:box('.bench-why-copy'),report:box('.bench-why-report'),
        overview:box('.bench-why-overview'),video:box('.bench-why-walkthrough')};
    });
    assert(showcase.report.top>=showcase.copy.bottom,'report follows the introduction');
    assert(showcase.video.top>=showcase.overview.bottom,'walkthrough follows the lab overview');
    if(width>=900){
      assert(Math.abs(showcase.report.left-showcase.copy.left)<1&&showcase.overview.left>showcase.report.right,
        'the report fills the left column and the landscape previews sit to its right');
      assert(Math.abs(showcase.copy.top-showcase.overview.top)<1,'both showcase columns start at the same height');
    }else{
      assert(showcase.overview.top>=showcase.report.bottom&&Math.abs(showcase.overview.left-showcase.copy.left)<1,
        'the showcase reads in one column on narrow screens');
    }
    if(width===390){
      const search=p.getByRole('searchbox',{name:'Find an activity'});
      for(const [term,href] of [['osmosis','lab04.html'],['cancer','openscied-b3-cancer-rates.html']]){
        await search.fill(term);
        await p.locator('#home-search-results a[href="'+href+'"]').waitFor({state:'visible'});
      }
      await search.fill('');
    }
    if(width===1366){
      for(const [saved,expected] of [['dark','dark'],['auto',null],['light','light']]){
        const restored=await p.evaluate(saved=>{
          const previous=document.documentElement.getAttribute('data-theme');
          // A same-document write deliberately bypasses the storage listener.
          localStorage.setItem('aplab:pref:theme',saved);
          window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
          return {previous,mode:document.documentElement.getAttribute('data-theme'),
            selected:document.querySelector('.bench-home-theme')?.value};
        },saved);
        assert.notEqual(restored.previous,expected);
        assert.equal(restored.mode,expected,'the cached welcome page picks up the course theme on Back');
        assert.equal(restored.selected,saved);
      }
    }
    const theme=dark?'Light':'Dark';
    await chooseWelcomeTheme(theme);
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme.toLowerCase());
    await p.keyboard.press('Tab');
    const ap=quick.getByRole('link',{name:'AP Biology',exact:true});await ap.focus();await ap.press('Enter');
    await p.waitForURL('**/ap-biology.html');assert.equal(await p.locator('main#labs .card').count(),13);
    await p.locator('#home-identity .id-box').waitFor({state:'attached'});await verifyFooter(!dark);await layout('ap');
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme.toLowerCase());
    const headerAppearance=p.locator('.bench-brandbar').getByRole('group',{name:'Color theme',exact:true});
    assert.equal(await headerAppearance.getByRole('button',{name:theme,exact:true}).getAttribute('aria-pressed'),'true');
    if(width<=580){
      const heights=await headerAppearance.getByRole('button').evaluateAll(buttons=>buttons.map(button=>button.getBoundingClientRect().height));
      assert.equal(heights.length,3,'AP renders all three appearance choices');
      assert(heights.every(height=>height>=44),`AP's phone theme buttons meet the 44px tap target: ${heights.join(', ')}`);
    }
    const courseType=await p.locator('.bench-ap-hero h1').evaluate(el=>getComputedStyle(el).fontFamily);
    assert(await p.locator('.bench-brandbar .bench-route-nav [aria-current=page]').evaluate(el=>{
      const peer=el.parentElement.querySelector('a:not([aria-current])');
      return getComputedStyle(el).backgroundColor!==getComputedStyle(peer).backgroundColor &&
        getComputedStyle(el).borderTopColor!=='rgba(0, 0, 0, 0)';
    }), 'the current course, not the other course, has the filled pill treatment');
    assert.equal(await p.locator('.card .thumb').first().evaluate(el=>getComputedStyle(el).filter.startsWith('brightness')),theme==='Dark');
    await p.getByRole('navigation',{name:'Course collections'}).getByRole('link',{name:'OpenSciEd',exact:true}).click();await p.waitForURL('**/openscied-dashboard.html');
    assert.equal(await p.locator('.dashboard-unit.current').count(),5);
    assert.equal(await p.locator('.dashboard-title').evaluate(el=>getComputedStyle(el).fontFamily),courseType);
    assert(await p.locator('#download-openscied-results').evaluate(el=>{
      const css=getComputedStyle(el);
      return el.disabled && css.opacity==='1' && css.borderTopStyle==='solid' &&
        css.backgroundColor!=='rgba(0, 0, 0, 0)';
    }),'disabled dashboard controls use a legible solid surface');
    assert.equal(await p.locator('.bench-dashboard-actions .bench-dashboard-browse').innerText(), 'Browse activities ↓');
    assert.equal(await p.locator('.bench-dashboard-actions .bench-dashboard-teachers').getAttribute('href'), 'teacher-hub.html');
    assert.equal(await p.locator('.dashboard-activity .dashboard-open').count(),25);
    const atlas=p.locator('.dashboard-hero-art');
    assert.equal(await atlas.getAttribute('src'),'assets/bench-field-atlas-desktop.webp');
    const banner = await atlas.evaluate(async img=>{
      await img.decode();
      const {width,height}=img.getBoundingClientRect();
      return {width,height,src:new URL(img.currentSrc).pathname};
    });
    if(width<=580){
      assert.equal(banner.src,'/assets/bench-field-atlas-mobile.webp');
      assert.ok(banner.height>=140 && banner.height<250 && Math.abs(banner.height-banner.width*272/600)<=1,
        'the phone atlas is tall enough to read without taking over the screen');
    }else{
      assert.equal(banner.src,'/assets/bench-field-atlas-desktop.webp');
      assert.ok(banner.width/banner.height>=5 && banner.height<220,
        'tablet and desktop retain the compact panoramic atlas');
    }
    await verifyFooter(!dark);await layout('openscied');assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme.toLowerCase());
    await p.getByRole('link',{name:'Biology Lab Bench home'}).click();await p.waitForURL('**/index.html');
    const ose=quick.getByRole('link',{name:'OpenSciEd',exact:true});await ose.click();await p.waitForURL('**/openscied-dashboard.html');
    await p.goto(site.url+'index.html#bi2');await p.waitForURL('**/ap-biology.html#bi2');
    assert.equal(await p.locator('#bi2').count(),1);
    await p.goto(site.url+'lab01.html');assert.equal(await p.getByRole('navigation',{name:'Breadcrumb'}).getByRole('link',{name:'All labs',exact:true}).getAttribute('href'),'ap-biology.html');
    if(width===390||width===1366){
      await p.goto(site.url+'index.html');await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      const v=await p.evaluate(async()=> (await axe.run(document,{runOnly:['wcag2a','wcag2aa']})).violations.map(x=>x.id));
      assert.deepEqual(v,[],'welcome accessibility');
    }
    if(width===1366){
      await p.goto(site.url+"lab01.html");
      const labTabs=await p.locator('nav[aria-label="Lab steps"] ol>li').evaluateAll(items=>
        items.map(item=>Math.round(item.getBoundingClientRect().top)));
      assert.equal(labTabs.length,10);
      assert.equal(new Set(labTabs).size,1,'all ten Lab 1 step labels fit in one row on a laptop');
      await p.locator('.step-nav .pause-btn:not([data-ph])').click();
      const pause=p.getByRole('dialog').filter({has:p.locator('.pause-xfer')});
      assert(await pause.locator('.pause-xfer .transfer').evaluate(el=>{
        const css=getComputedStyle(el);
        return css.backgroundColor==='rgba(0, 0, 0, 0)' && css.paddingTop==='0px';
      }),'no empty full-size transfer panel before a code is generated');
      await p.keyboard.press('Escape');
      await p.goto(site.url+'openscied-b5-hybrid.html');
      const writing=p.locator('#hy-prediction');
      const before=await writing.boundingBox();
      await writing.fill(Array.from({length:6},(_,i)=>'Evidence line '+(i+1)).join('\n'));
      if(await p.evaluate(()=>CSS.supports('field-sizing','content'))){
        const after=await writing.boundingBox();
        assert(after.height>before.height+6,'a multi-line evidence response expands its writing field');
        assert(await writing.evaluate(el=>el.scrollHeight<=el.clientHeight+1),
          'all six response lines fit before inner scrolling is needed');
      }
      for(const f of ['lab01.html','directions-lab01.html','teachers.html','teacher-notes.html','projector.html','404.html']){
        await p.goto(site.url+f);await verifyFooter();
        await p.emulateMedia({media:'print'});
        assert.equal(await p.locator('.bench-footer-home').isVisible(),false,f+' print layout remains unchanged');
        await p.emulateMedia({media:'screen'});
      }
    }
    assert.deepEqual(errors,[]);
   }finally{await ctx.close();}
  }
  console.log('Welcome, AP and OpenSciEd navigation, logos, theme continuity and old AP bookmarks passed at four widths.');
 }finally{await b?.close();await site.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
