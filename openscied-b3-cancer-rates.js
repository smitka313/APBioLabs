/* Local, source-linked investigation. No student work leaves the device. */
(()=>{
  'use strict';
  const D=window.CancerRatesData,L=window.CancerRatesLogic,KEY='aplab:openscied:b3-cancer-rates:v1';
  const saveScope = 'b3-cancer-rates', saveAPI = window.OpenSciEdSaveSession;
  const saveSession = (() => {
    try { return saveAPI?.open(window.localStorage, saveScope, [KEY]); }
    catch (_) { return null; }
  })();
  const reportStudent = saveAPI?.reportIdentity?.(saveSession, [KEY], () => window.Lab?.identity?.get?.() ?? null);
  const unavailableSave = { ok:false, reason:'unavailable' };
  function showSaveProblem(result, focus = false) {
    const message = (result?.reason === 'erased' ? 'Saved work was cleared in another tab.' :
      result?.reason === 'changed' ? 'This activity changed in another tab.' : 'This browser could not save your work.') +
      ' This tab has not overwritten the saved work. Download a copy of your work here before reopening the activity.';
    const notice = document.getElementById('ose-save-protection');
    if (notice) {
      if (notice.firstElementChild.textContent !== message) notice.firstElementChild.textContent = message;
      notice.hidden = false;
      if (focus) notice.focus();
    }
    return message;
  }
  function clearSaveProblem() {
    const notice = document.getElementById('ose-save-protection');
    if (notice) notice.hidden = true;
  }
  function watchSaveChanges(event) {
    if (event?.type === 'storage' && event.key !== null &&
        ![KEY, saveAPI?.globalKey, saveAPI?.scopeKey(saveScope), saveAPI?.resetKey(KEY)].includes(event.key)) return;
    const result = saveSession?.check(KEY);
    if (result && !result.ok && result.reason !== 'unavailable') showSaveProblem(result);
  }
  window.addEventListener('storage', watchSaveChanges);
  window.addEventListener('pageshow', watchSaveChanges);

  const steps=['predict','explore','explain'], views=Object.keys(D), svgNS='http://www.w3.org/2000/svg';
  const $=id=>document.getElementById('cr-'+id), all=selector=>[...document.querySelectorAll(selector)], finite=Number.isFinite;
  const spec={
    types:{title:'Published U.S. cancer rankings',caption:'2021 U.S. Cancer Statistics, from OpenSciEd’s two published Top 10 charts. Female- and male-specific rates use their respective populations. “Not in top 10” does not mean zero. NOS means “not otherwise specified.”',pair:['breast','lung'],measures:['incidence','mortality']},
    states:{title:'New cancer diagnoses by state',caption:'2019–2023 average annual counts and age-adjusted diagnosis rates. All cancer sites, ages, races and ethnicities, and both sexes.',pair:['CA','KY'],measures:['incidence','count']},
    poverty:{title:'Cancer rates and socioeconomic data',caption:'Each point is a state or D.C. Diagnosis rates are from 2019–2023; poverty and income are Census estimates for 2023. A pattern across states does not establish a cause or describe any individual.',pair:['KY','NM'],measures:['incidence','poverty','income']},
    michigan:{title:'Michigan: screening and diagnosis',caption:'County types use the NCHS 2023 urban–rural codes: suburban means the outer counties of a metro area of 1 million or more; urban means the other metro counties; rural means nonmetro. County mammography estimates describe women ages 50–74 who reported a mammogram in the past two years. Cancer rates cover females of all ages. These are different populations, not matched patient records.',pair:['26125','26163'],measures:['late-rate','late-share','screening','incidence','income']},
    stage:{title:'Early-stage diagnosis by neighborhood',caption:'Exhibit E · California Cancer Registry, 2006–2020. Percent of all diagnosed patients in each group, including unknown stage. These two groups do not measure individual income or show cause.',pair:['persistent','other'],measures:['early-share','diagnosed']},
    race:{title:'Cancer rates by race and ethnicity',caption:'2018–2022, U.S. registries, age-adjusted annual rates. These are reporting groups, not genetic categories. The American Indian / Alaska Native diagnosis rate covers designated counties, while its death rate has nationwide coverage and a correction for misclassification.',pair:['white','black'],measures:['incidence','mortality']}
  };
  const labels={incidence:'Diagnosis rate',mortality:'Death rate',count:'Avg. annual diagnoses',poverty:'Poverty rate',income:'Median household income','late-rate':'Late-stage rate','late-share':'Share diagnosed late',screening:'Mammography use','early-share':'Diagnosed at an early stage',diagnosed:'All diagnosed patients'};
  const unit={incidence:'per 100,000',mortality:'per 100,000',count:'diagnoses per year',poverty:'of people below poverty',income:'2023 dollars','late-rate':'per 100,000 females','late-share':'of diagnosed cases',screening:'of women ages 50–74','early-share':'of diagnosed patients',diagnosed:'patients'};
  const predictions={same:'I predicted the same cancer would lead both rankings.',different:'I predicted different cancers would lead.',unsure:'I was not sure whether the rankings would match.'};
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const number=(v,precision=0)=>v.toLocaleString('en-US',{minimumFractionDigits:precision,maximumFractionDigits:precision});
  const value=(v,key)=>!finite(v)?(['late-rate','late-share','screening','income','incidence'].includes(key)&&state.view==='michigan'?'Unavailable':'Not in top 10'):['poverty','early-share','late-share','screening'].includes(key)?number(v,1)+'%':key==='income'?'$'+number(v):number(v,['count','diagnosed'].includes(key)?0:1);
  const full=(v,key)=>!finite(v)?value(v,key):value(v,key)+' '+unit[key];
  const rowBatch=()=>window.matchMedia('(max-width: 600px)').matches?6:12;
  const newSetting=view=>({measure:view==='stage'?'early-share':view==='michigan'?'late-rate':'incidence',a:spec[view].pair[0],b:spec[view].pair[1],sort:view==='stage'?'early-share':view==='michigan'?'late-rate':'incidence',dir:'desc',query:'',rows:rowBatch(),region:'all',x:'screening'});
  const defaults={both:true,all:false,labels:true,marks:true,benchmark:true,'pair-only':false,trend:false,typical:true};
  // One plain sentence per view: what pattern to look for in the chart.
  const lookFor={
    types:'Look for: cancers with a long diagnosis bar (solid) but a short death bar (striped), and cancers where the two bars are closer in length.',
    states:'Look for: the highest and lowest states, and how far each one is from the dashed U.S. line. Turn on “All rows” to see every state.',
    poverty:'Look for: as you move right, do the dots drift up, drift down, or stay level? Read the trend summary under the chart, then find states that do not fit the pattern.',
    race:'Look for: groups with similar diagnosis rates (solid bars) but different death rates (striped bars).',
    michigan:'Look for: do counties where more women get mammograms have fewer cancers found late? Each mark is one county: circles are urban, triangles are suburban, squares are rural.',
    stage:'Look for: how much more often cancer was found early in one group than in the other.'
  };
  // Guided questions computed from the data (see L.trendClues).
  const clues=L.trendClues(D), clueAt={};
  const designItems={access:'Access evidence',cost:'Prototype cost ($)',visible:'Trials with visible target',trials:'Total trials',quality:'Image quality',durability:'Durability',recommendation:'Design recommendation and remaining evidence'};
  const lessonNotes=['diagnoses','deaths','map'];
  const exhibits=['access','diagnosis','test-cost'];
  // Exhibit G (mammogram use by family income) is optional: it is saved and reported but does not count toward the six required exhibits.
  const optionalExhibits=['mammogram'], checkable=[...exhibits,...optionalExhibits];
  const exhibitValues=Object.fromEntries(checkable.map(k=>[k,[...$('income-'+k).querySelectorAll('.cr-income-bar')].map(row=>Number(row.dataset.value))]));
  const testCostRows=[...$('income-test-cost').querySelectorAll('.cr-income-bar')].map(row=>({
    group:row.dataset.group,label:row.querySelector('.cr-group-name').textContent,value:Number(row.dataset.value)
  }));
  const testCostValue=group=>testCostRows.find(row=>row.group===group).value;
  const directions={
    access:L.exhibitTrend(exhibitValues.access),
    diagnosis:L.exhibitTrend(exhibitValues.diagnosis),
    mammogram:L.exhibitTrend(exhibitValues.mammogram),
    'test-cost':testCostRows.every(row=>row.value>0)?'longer':'shorter'
  };
  const fresh=()=>({casework:{notes:{diagnoses:'',deaths:'',map:''},access:'',diagnosis:'','test-cost':'',mammogram:'',question:'',questionDraft:null,opened:false},design:Object.fromEntries(Object.keys(designItems).map(k=>[k,''])),step:'predict',view:'types',slot:'a',socio:'poverty',prediction:{choice:'',reason:'',locked:false},evidence:[],claim:'',limits:'',completed:false,person:{name:'',period:''},layer:{...defaults},settings:Object.fromEntries(views.map(v=>[v,newSetting(v)])),clues:{},lastVisitedAt:0});
  let state=fresh(), invalid=false, blocked=false;
  function clean(raw){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid record');
    const next=fresh();
    if(views.includes(raw.view))next.view=raw.view;
    if(raw.slot==='b')next.slot='b';
    if(raw.socio==='income')next.socio='income';
    const pr=raw.prediction;
    if(Object.hasOwn(predictions,pr?.choice)){next.prediction.choice=pr.choice;next.prediction.locked=pr.locked===true;}
    next.prediction.reason=str(pr?.reason,1200);
    for(const k of lessonNotes)next.casework.notes[k]=str(raw.casework?.notes?.[k],500).trim();
    for(const k of checkable)if(directions[k]&&raw.casework?.[k]===directions[k])next.casework[k]=directions[k];
    next.casework.question=str(raw.casework?.question,500);
    next.casework.questionDraft=typeof raw.casework?.questionDraft==='string'?str(raw.casework.questionDraft,500):null;
    next.casework.opened=raw.casework?.opened===true&&!!next.casework.question.trim();
    for(const k of Object.keys(designItems))next.design[k]=str((raw.design ?? raw.ret)?.[k],1600);
    next.claim=str(raw.claim,1600);next.limits=str(raw.limits,1600);
    for(const k of ['name','period'])next.person[k]=str(raw.person?.[k],k==='name'?100:24);
    for(const k of Object.keys(defaults))if(typeof raw.layer?.[k]==='boolean')next.layer[k]=raw.layer[k];
    for(const v of views){
      const s=raw.settings?.[v], dest=next.settings[v], rows=D[v].rows, measures=spec[v].measures;
      if(measures.includes(s?.measure))dest.measure=s.measure;
      if(['name',...measures].includes(s?.sort))dest.sort=s.sort;
      if(s?.dir==='asc')dest.dir='asc';
      for(const k of ['a','b'])if(rows.some(r=>r.id===s?.[k]))dest[k]=s[k];
      dest.query=str(s?.query,80);
      if(['urban','suburban','rural'].includes(s?.region))dest.region=s.region;
      if(s?.x==='income')dest.x='income';
      if(Number.isInteger(s?.rows))dest.rows=Math.max(6,Math.min(60,s.rows));
    }
    if(Array.isArray(raw.evidence))next.evidence=raw.evidence.filter(p=>L.comparison(D,p)).slice(0,8).map(p=>({view:p.view,measure:p.measure,a:p.a,b:p.b,context:cleanContext(p.context,p.view)}));
    // Keep previous work, including a recorded Finish, even if an older page let a student skip Predict.
    next.completed=raw.completed===true&&hasFinalResponses(next);
    if(available(raw.step,next))next.step=raw.step;
    // Trend detective answers: keep only answers to clues and options that still exist.
    if(raw.clues&&typeof raw.clues==='object')for(const c of clues)if(c.options.some(o=>o.id===raw.clues[c.id]))next.clues[c.id]=raw.clues[c.id];
    next.lastVisitedAt=finite(raw.lastVisitedAt)?raw.lastVisitedAt:0;
    return next;
  }
  function cleanContext(p,view){
    // The two Michigan-prefixed values identify new plot-aware pins. Earlier pins may
    // have inherited the national axis; don't retrospectively claim what was on that chart.
    const x=view==='michigan'?(['michigan:screening','michigan:income'].includes(p?.x)?p.x:''):
      p?.x==='income'?'income':'poverty';
    return {x,trend:p?.trend===true,pairOnly:p?.pairOnly===true,query:str(p?.query,80),region:['urban','suburban','rural'].includes(p?.region)?p.region:'all'};
  }
  function suggestedDataset(questionText){
    const q=questionText.toLowerCase();
    if (/\bearly.stage\b/.test(q)&&!/\b(michigan|rural|urban|suburb\w*|count(?:y|ies))\b/.test(q)) return {view:'stage'};
    if (/\b(michigan|count(?:y|ies)|mammogra\w*|rural|urban|suburb\w*|screening|late.stag\w*)\b/.test(q)) return {view:'michigan',x:/\bincome\b/.test(q)?'income':'screening'};
    if (/\b(poverty|income|socioeconomic)\b/.test(q)) return {view:'poverty',x:/\bincome\b/.test(q)&&!/\bpoverty\b/.test(q)?'income':'poverty'};
    if (/\b(race|racial|ethnic\w*)\b/.test(q)) return {view:'race'};
    if (/\b(states?|statewide)\b/.test(q)) return {view:'states'};
    if (/\b(rank\w*|cancer types?|top ten|top 10)\b/.test(q)) return {view:'types'};
    return null;
  }
  try{const saved=(saveSession?.read(KEY) ?? null);if(saved!==null){try{state=clean(JSON.parse(saved));}catch(_){invalid=true;}}}catch(_){blocked=true;}
  function save(){
    state.lastVisitedAt=Date.now();
    state.qualifyingPinCount=qualifyingPins().length;
    if(invalid){$('save').textContent='A previous record was preserved. Download this investigation before leaving.';return false;}
    const result=saveSession?.write(KEY,JSON.stringify(state)) ?? unavailableSave;
    blocked=!result.ok;
    if(result.ok)clearSaveProblem();
    $('save').textContent=result.ok?'Work saved on this device.':showSaveProblem(result);
    return result.ok;
  }
  const node=(tag,t,cl)=>{const el=document.createElement(tag);if(t!==undefined)el.textContent=t;if(cl)el.className=cl;return el;};
  const svg=(tag,attrs={},t)=>{const el=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(t!==undefined)el.textContent=t;return el;};
  const option=(v,t)=>{const el=node('option',t);el.value=v;return el;};
  const current=()=>state.settings[state.view];
  const isMI=()=>state.view==='michigan';
  const scatterView=()=>state.view==='poverty'||isMI();
  const miMeasures=()=>spec.michigan.measures.filter(k=>D.michigan.rows.some(r=>finite(r[k])));
  const inRegion=(rows,s)=>!isMI()||s.region==='all'?rows:rows.filter(r=>r.region?.toLowerCase()===s.region);
  const other=()=>({types:'mortality',states:'count',poverty:state.socio,race:'mortality',stage:'diagnosed'}[state.view]);
  const text=(id,s)=>{const e=$(id);if(e.textContent!==s)e.textContent=s;};
  const announce=s=>text('status',s);
  function source(el,prefix,links,suffix=''){
    el.replaceChildren(document.createTextNode(prefix));
    links.forEach(([t,url],i)=>{
      if(i)el.append(document.createTextNode(' · '));
      const a=node('a',t);a.href=url;el.append(a);
    });
    el.append(document.createTextNode(suffix));
  }
  source($('source-types'),'Type rankings (2021): ',[['OpenSciEd B.3 Student Edition',D.types.source]],' (printed p. '+D.types.sourcePrintedPage+'). U.S. Cancer Statistics (CDC and NCI), as shown in the lesson. Missing rates are not zero.');
  source($('source-states'),'State diagnoses (2019–2023): ',[['State Cancer Profiles (CDC and NCI)',D.states.source]],'. All cancer sites; rate per 100,000 uses the 2000 U.S. standard age distribution.');
  source($('source-poverty'),'State economic estimates (2023 ACS one-year): ',[['Poverty Appendix Table 1',D.poverty.source],['Household Income Table 1',D.poverty.incomeSource.source]],'. The Census estimates cover a different period than the diagnosis data. Both are estimates, not exact counts of personal circumstances.');
  source($('source-race'),'Race and ethnicity (2018–2022): ',[['ACS Cancer Facts & Figures 2026, Table 9 (diagnoses)',D.race.incidence.url],['2025, Table 9 (deaths)',D.race.mortality.url]],'. '+D.race.notes);
  source($('source-michigan'),'Michigan screening and diagnosis data: ',Object.entries(D.michigan.sources).map(([k,url])=>[k,url]),'. '+D.michigan.period);
  const rowTag=r=>r.group==='female'?' · female population':r.group==='male'?' · male population':'';
  const aiCaveat='Diagnosis data: designated counties only. Death data: nationwide, adjusted for race misclassification.';
  const badge=(r,s)=>(r.id===s.a?'● A · ':'')+(r.id===s.b?'◆ B · ':'');
  function firstResult(){
    const tops=['incidence','mortality'].map(k=>L.sortRows(D.types.rows,k)[0]);
    const [a,b]=tops;
    return 'The top cancers differ. '+a.name+' leads new diagnoses ('+full(a.incidence,'incidence')+rowTag(a)+'); '+b.name+' leads deaths ('+full(b.mortality,'mortality')+').';
  }
  function caseMarks(record){
    return [...lessonNotes.map(k=>Boolean(record.casework.notes[k]?.trim())),...exhibits.map(k=>Boolean(directions[k]&&record.casework[k]===directions[k]))];
  }
  function caseReady(record){return record.casework.opened&&caseMarks(record).every(Boolean);}
  function qualifyingPins(record=state){return record.evidence.filter(pin=>L.isNumericComparison(L.comparison(D,pin)));}
  // A response counts only when it has text and no sentence-starter blank (___) is left in it.
  // Declared as functions (hoisted): clean() calls hasFinalResponses while restoring saved work, before this line runs.
  function hasBlank(t){return /_{3,}/.test(t||'');}
  function written(t){return !!(t||'').trim()&&!hasBlank(t);}
  function hasFinalResponses(record){return qualifyingPins(record).length>0&&written(record.claim)&&written(record.limits);}
  // Owner decision: no locked sections. Students can open any step, exhibit or question in any order.
  // Finishing still requires the full investigation (see canFinish), and the report lists anything missing.
  function available(step){return steps.includes(step);}
  function canFinish(){return state.prediction.locked&&caseReady(state)&&hasFinalResponses(state)&&!L.hasPendingQuestion(state.casework);}
  function isComplete(){return state.completed&&canFinish();}
  function reviewReady(){return $('evidence-confirm').checked;}
  function resetEvidenceReview(){$('evidence-confirm').checked=false;}
  function renderSteps(){
    const locked=state.prediction.locked, ready=caseReady(state), pinned=qualifyingPins().length>0, finished=isComplete();
    const complete={predict:locked,explore:pinned,explain:finished};
    const hint={
      predict:locked?'Prediction saved.':'Save a prediction before you look at the evidence. It is a fairer test of your idea.',
      explore:pinned?'Evidence pinned.':'Pin one comparison with two reported values.',
      explain:finished?'Investigation complete.':'Write your claim and one limit, check your evidence, then select Finish investigation.'
    };
    for(const step of steps){
      const b=document.querySelector('[data-step="'+step+'"]');
      b.disabled=false;
      if(complete[step])b.dataset.oseComplete='true';else delete b.dataset.oseComplete;
      if(step===state.step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
      b.setAttribute('aria-description',hint[step]);
    }
    const remaining=caseMarks(state).filter(mark=>!mark).length;
    const next=$('next-required'), target=nextRequiredTask();
    next.hidden=!target;
    if(target)next.textContent=target.label;
    // Nothing is locked; the hint names the next thing still needed to finish.
    text('step-hint',finished?hint.explain:!locked?hint.predict:remaining?'Still to finish: '+remaining+' of 6 exhibits in the Evidence Folder. You can work in any order.':
      !state.casework.opened?'Still to finish: write and save a follow-up question in the Evidence Folder.':!pinned?'Still to finish: '+hint.explore:hint.explain);
  }
  function goto(step,focus=true){
    if(!steps.includes(step)||!available(step))return;
    state.step=step;
    try{history.replaceState(null,'',step==='predict'?location.pathname+location.search:'#'+step);}catch(_){}
    save();render();announce('');
    if(focus)$(step+'-title').focus();
  }
  function render(){
    for(const step of steps)document.getElementById(step).hidden=step!==state.step;
    renderSteps();
    casefile.hidden=false;
    $('prediction').value=state.prediction.choice;$('reason').value=state.prediction.reason;
    $('prediction').disabled=state.prediction.locked;$('reason').readOnly=state.prediction.locked;
    renderPredictionUnlock();
    $('lock').textContent=state.prediction.locked?'Open the Evidence Folder':'Save prediction & open the Evidence Folder';
    for(const where of ['explore','explain']){
      $('question-'+where).hidden=!state.casework.opened;
      text('question-'+where+'-text',state.casework.question);
    }
    if(state.step==='explore')renderExplore();
    if(state.step==='explain')renderExplain();
  }
  function renderSelect(el,items,selected){
    const signature=items.map(([k])=>k).join('|');
    if(el.dataset.options!==signature){el.replaceChildren(...items.map(([k,t])=>option(k,t)));el.dataset.options=signature;}
    el.value=selected;
  }
  function renderExplore(){
    const v=state.view,s=current(),rows=D[v].rows;const allowed=v==='poverty'?['incidence',state.socio]:isMI()?miMeasures():spec[v].measures;
    if(!allowed.includes(s.measure))s.measure=allowed[0];
    if(!['name',...allowed].includes(s.sort))s.sort=s.measure;
    $('view').value=v;$('search').value=s.query;$('socio').value=state.socio;
    $('socio-control').hidden=v!=='poverty';
    $('mi-context').hidden=$('mi-region-label').hidden=!isMI();$('mi-region').value=s.region;
    $('mi-x-label').hidden=!isMI()||!miMeasures().includes('income');$('mi-x').value=s.x;
    text('measure-label',v==='poverty'?'Rank and pin by':'Graph and rank by');
    for(const el of all('input[name="cr-slot"]'))el.checked=el.value===state.slot;
    text('slot-next','Next click on the chart or table fills '+(state.slot==='a'?'● A':'◆ B')+'.');
    renderSelect($('measure'),allowed.map(k=>[k,labels[k]]),s.measure);
    const opts=L.sortRows(rows,'name','asc').map(r=>[r.id,r.name]);
    renderSelect($('compare-a'),opts,s.a);renderSelect($('compare-b'),opts,s.b);
    $('verdict').hidden=!state.prediction.locked;if(state.prediction.locked)text('verdict',predictions[state.prediction.choice]+' '+firstResult());text('view-source',spec[v].caption+(isMI()?' '+D.michigan.period:''));if(/age-adjusted/i.test(spec[v].caption))$('view-source').append(' ',termButton('age','What is age-adjusted?'));
    const n=qualifyingPins().length, reference=state.evidence.length-n;
    text('pin-count',n+' comparison'+(n===1?'':'s')+' pinned'+(reference?' · '+reference+' older reference '+(reference===1?'pin':'pins'):''));
    const suggested=suggestedDataset(state.casework.question);
    text('view-help',(suggested ? 'Suggested starting view: '+spec[suggested.view].title+'. ' : '')+
      'Pick the data that can answer your question. You can switch views.');
    text('chart-title',spec[v].title);
    text('chart-unit',v==='poverty'?'Diagnosis rate per 100,000':unit[s.measure]);
    for(const k of Object.keys(defaults))$(k).checked=state.layer[k];
    $('trend').parentElement.hidden=!scatterView()||(isMI()&&s.measure===(miMeasures().includes('income')?s.x:'screening'));
    // Place averages can hide differences between people; say so where students read these charts.
    const levelNote={poverty:'Each dot is an average for a whole state, which mixes richer and poorer households. A difference between people can fade when whole places are averaged. Exhibits D–G compare people or neighborhoods grouped by income: lower income goes with less screening and later diagnosis.',
      michigan:'Each mark is an average for a whole county, which mixes richer and poorer households. County screening numbers are model estimates, and many counties have few cases. A difference between people can fade in these averages. Exhibits D–G compare people or neighborhoods grouped by income: lower income goes with less screening and later diagnosis.'}[v];
    $('level-note').hidden=!levelNote;text('level-note',levelNote||'');
    text('look',v==='states'&&s.measure==='count'?'Look for: big states have more cases mostly because they have more people. Switch to “Diagnosis rate” to compare states fairly.':lookFor[v]);
    $('both').parentElement.hidden=!['types','race'].includes(v);
    $('more-tools').hidden=['labels','marks','benchmark','pair-only'].every(k=>$(k).parentElement.hidden);
    $('typical').parentElement.hidden=!isMI()||s.measure===(miMeasures().includes('income')?s.x:'screening');
    $('all').parentElement.hidden=scatterView()||D[v].rows.length<=15;
    $('benchmark').parentElement.hidden=isMI()||v==='types'||v==='stage'||(v==='states'&&s.measure==='count');
    text('chart-key','● A and ◆ B are your picks. '+(v==='poverty'?'Use the table for exact values. A trend line summarizes the visible dots, not a cause.':'Bars start at zero. Your picks stay visible while you search.'+(D[v].rows.length>15&&!state.layer.all?' The chart shows the highest and lowest rows; use “All rows” or the table for the rest.':'')));
    renderChart();renderPair();renderTable();renderDetective();if(!$('worked-steps').children.length)renderWorked();
    $('to-explain').disabled=false;
    $('explain-unlock').hidden=state.evidence.length>0;
    if(!state.evidence.length)$('to-explain').setAttribute('aria-describedby','cr-explain-unlock');
    else $('to-explain').removeAttribute('aria-describedby');
  }
  // Trend detective: one clue at a time for the current view. Answers are checked against values computed from the
  // data; "Show me where to look" sets up the chart (measure, A and B, axis, trend line) but does not answer.
  const viewClues=()=>clues.filter(c=>c.view===state.view);
  // Warm-ups (read a value, compare two) build skills; only the trend questions are reported as findings.
  function trendClues(){return clues.filter(c=>(c.level||'trend')==='trend');}
  const solved=c=>state.clues[c.id]===c.answer;
  // The card has its own Data view menu so students can switch views without scrolling back to the top.
  const detectiveView=$('detective-view');
  detectiveView.replaceChildren(...[...$('view').children].map(n=>n.cloneNode(true)));   // keeps the Start here / Challenge groups
  detectiveView.addEventListener('change',()=>{state.view=detectiveView.value;save();renderExplore();announce('Now showing '+spec[state.view].title+'.');detectiveView.focus({preventScroll:true});});
  function renderDetective(){
    const list=viewClues(), host=$('clue');
    detectiveView.value=state.view;
    $('detective').hidden=!list.length;
    if(!list.length)return;
    if(!(state.view in clueAt)){const i=list.findIndex(c=>!solved(c));clueAt[state.view]=i<0?0:i;}
    const i=Math.min(clueAt[state.view],list.length-1), c=list[i], done=list.filter(solved).length, trendsFound=trendClues().filter(solved).length;
    text('detective-count',`${done} of ${list.length} answered in this view · ${trendsFound} of ${trendClues().length} trends found overall`);
    host.replaceChildren();
    const fs=node('fieldset',undefined,'cr-clue');
    // Level tag: read one value, compare two, then find the trend.
    const lv={read:'Warm-up: read the chart',compare:'Warm-up: compare',trend:'Find the trend'}[c.level]||'Find the trend';
    const lg=node('legend');lg.append(node('span',lv,'cr-clue-level cr-clue-level--'+(c.level||'trend')),document.createTextNode(` Question ${i+1} of ${list.length}: ${c.q}`));fs.append(lg);
    const show=node('button','Show me where to look','btn btn--sm cr-clue-show');show.type='button';
    show.addEventListener('click',()=>showClue(c));
    fs.append(show);
    const opts=node('div',undefined,'cr-clue-options');
    for(const o of c.options){
      const id='cr-clue-'+c.id+'-'+o.id.replace(/\W/g,'_'), lab=node('label',undefined,'cr-clue-opt'), inp=node('input');
      inp.type='radio';inp.name='cr-clue-'+c.id;inp.id=id;inp.value=o.id;inp.checked=state.clues[c.id]===o.id;
      inp.addEventListener('change',()=>{state.clues[c.id]=o.id;save();renderDetective();announce($('clue-feedback').textContent);$('clue').querySelector(`input[value="${CSS.escape(o.id)}"]`)?.focus({preventScroll:true});});
      lab.htmlFor=id;lab.append(inp,document.createTextNode(' '+o.text));opts.append(lab);
    }
    fs.append(opts);
    const a=state.clues[c.id], fb=node('p',undefined,'cr-clue-feedback');fb.id='cr-clue-feedback';
    if(a===c.answer){fb.classList.add('is-good');fb.append(node('strong','✓ You found it. '),document.createTextNode(c.found));}
    else if(a){fb.classList.add('is-bad');fb.append(node('strong','✗ Not quite. '),document.createTextNode('Hint: '+c.hint+' Try “Show me where to look,” then answer again.'));}
    fs.append(fb);host.append(fs);
    const nav=node('div',undefined,'cr-clue-nav');
    const prev=node('button','← Previous question','btn btn--sm');prev.type='button';prev.disabled=i===0;
    const next=node('button',i===list.length-1?'Last question in this view':'Next question →','btn btn--sm'+(solved(c)&&i<list.length-1?' btn--primary':''));next.type='button';next.disabled=i===list.length-1;
    prev.addEventListener('click',()=>{clueAt[state.view]=i-1;renderDetective();$('clue').querySelector('legend')?.scrollIntoView({block:'nearest'});});
    next.addEventListener('click',()=>{clueAt[state.view]=i+1;renderDetective();$('clue').querySelector('.cr-clue-show')?.focus({preventScroll:true});});
    nav.append(prev,next);
    if(done===list.length)nav.append(node('span','✓ All questions in this view found. Try another data view.','cr-clue-all'));
    host.append(nav);
  }
  function showClue(c){
    const s=current(), w=c.show;
    if(w.socio){state.socio=w.socio;if(state.view==='poverty'){s.measure='incidence';}}
    if(w.measure){s.measure=w.measure;s.sort=w.measure;s.dir='desc';}
    if(w.x)s.x=w.x;
    for(const k of ['a','b'])if(w[k]&&D[state.view].rows.some(r=>r.id===w[k]))s[k]=w[k];
    s.query='';if(isMI())s.region='all';
    state.layer['pair-only']=false;state.layer.all=false;if(w.trend)state.layer.trend=true;
    save();renderExplore();
    // The chart sits beside the question (wide screens) or just above it (phones). Scroll only if the chart is off screen.
    // On phones the question is under the chart, so line up the plot itself (not the chart heading) below the sticky header.
    const fig=$('chart').closest('figure'), plot=$('plot-scroll')||$('chart'), box=plot.getBoundingClientRect(), header=document.querySelector('.site-header, header')?.getBoundingClientRect().height||64;
    if(box.top<header||box.bottom>innerHeight)scrollTo({top:box.top+scrollY-header-8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    fig?.classList.remove('is-flash');void fig?.offsetWidth;fig?.classList.add('is-flash');setTimeout(()=>fig?.classList.remove('is-flash'),2400);
    announce('Chart set up for: '+c.q+' '+c.hint);
  }
  function pick(id,ref=null){
    const s=current(),r=D[state.view].rows.find(x=>x.id===id);
    if(!r)return;
    const filled=state.slot;
    s[filled]=id;
    // After a click on the chart or table fills A, switch to B so the next click fills B. The menus do not switch.
    if(ref&&ref!=='menu'&&filled==='a')state.slot='b';
    save();renderExplore();announce('Picked '+r.name+' for '+filled.toUpperCase()+'.'+(state.slot!==filled?' Next click fills B.':''));
    if(scatterView()){
      const summary=isMI()?[...new Set([s.x,s.measure])].map(k=>labels[k]+': '+full(r[k],k)).join('; '):labels[state.socio]+': '+full(r[state.socio],state.socio)+'; diagnosis rate: '+full(r.incidence,'incidence');
      text('inspect',r.name+' · '+summary);
    }
    if(ref==='table')$('table').querySelector('[data-pick="'+id+'"]')?.focus({preventScroll:true});
    if(ref==='bar')$('chart').querySelector('[data-chart-row="'+id+'"]')?.focus({preventScroll:true});
  }
  function plotRows(){
    const s=current(),v=state.view,rows=L.sortRows(inRegion(D[v].rows,s),s.measure,'desc',s.query);
    if(scatterView())return state.layer['pair-only']?rows.filter(r=>[s.a,s.b].includes(r.id)):rows;
    const picks=D[v].rows.filter(r=>[s.a,s.b].includes(r.id));
    if(state.layer['pair-only'])return picks;
    const ranked=rows.filter(r=>finite(r[s.measure]));
    // Few rows: show them all. Many rows (states): highest five and lowest five, so the spread is visible.
    if(ranked.length<=15||state.layer.all||s.query)return ranked.concat(picks.filter(r=>!ranked.includes(r)));
    const top=ranked.slice(0,5),bottom=ranked.slice(-5),middle=ranked.slice(5,-5);
    const pickedMiddle=middle.filter(r=>picks.includes(r));
    const gap={gap:middle.length-pickedMiddle.length};
    return [...top,...pickedMiddle,...(gap.gap?[gap]:[]),...bottom].concat(picks.filter(r=>!ranked.includes(r)));
  }
  function benchmark(){
    const v=state.view,k=current().measure;
    if(!state.layer.benchmark)return null;
    if(v==='race')return D.race.benchmark[k];
    if(v==='states'&&k==='incidence')return D.states.national.incidence;
    if(v==='poverty')return D.states.national.incidence;
    return null;
  }
  function renderChart(){
    const v=state.view,s=current(),rows=plotRows(),box=$('chart'),base=benchmark();
    text('inspect','');
    $('trend-words').hidden=true;
    if(!rows.length){box.replaceChildren(node('p','No points or bars match this search. Clear the search to see the data.','cr-chart-hint'));return;}
    if(scatterView()){scatter(box,rows,base);return;}
    const m=s.measure;
    // Diagnoses and deaths together (same unit), so students can see where the two rates differ.
    const dual=state.layer.both&&['types','race'].includes(v)?(m==='incidence'?'mortality':'incidence'):null;
    const max=Math.max(m==='early-share'?100:1,finite(base)?base:0,...D[v].rows.map(r=>Math.max(finite(r[m])?r[m]:0,dual&&finite(r[dual])?r[dual]:0)));
    const ul=node('ul',undefined,'cr-bars'+(dual?' cr-bars--dual':''));
    const parts=[];
    if(dual){
      const legend=node('p',undefined,'cr-legend');legend.setAttribute('aria-hidden','true');
      for(const k of ['incidence','mortality']){const item=node('span',undefined,'cr-legend-item');item.append(node('span',undefined,'cr-legend-swatch'+(k==='mortality'?' is-death':'')),document.createTextNode(k==='incidence'?'Diagnoses per 100,000':'Deaths per 100,000'));legend.append(item);}
      parts.push(legend);
    }
    for(const r of rows){
      if(r.gap){const li=node('li',undefined,'cr-bar-gap');li.textContent='⋯ '+r.gap+' more in between ⋯';ul.append(li);continue;}
      const li=node('li'),b=node('button',undefined,'cr-bar');b.type='button';b.dataset.chartRow=r.id;
      if(r.id===s.a)b.classList.add('is-selected','is-a');
      if(r.id===s.b)b.classList.add('is-selected','is-b');
      b.setAttribute('aria-label',badge(r,s)+r.name+': '+full(r[m],m)+(dual?'; '+labels[dual].toLowerCase()+' '+full(r[dual],dual):'')+'. Pick for '+state.slot.toUpperCase());
      const mark=node('span',undefined,'cr-bar-fill'),track=node('span',undefined,'cr-bar-track');
      if(dual&&m==='mortality')mark.classList.add('is-death');
      if(state.layer.marks&&finite(r[m])){mark.style.width=(100*r[m]/max)+'%';track.append(mark);}
      else if(dual)track.append(node('span',undefined,'cr-bar-empty'));
      if(dual){
        // No published value: draw no bar (an empty slot keeps the rows aligned), never a zero or a full-width bar.
        if(state.layer.marks&&finite(r[dual])){const second=node('span',undefined,'cr-bar-fill cr-bar-fill--second'+(dual==='mortality'?' is-death':''));second.style.width=(100*r[dual]/max)+'%';track.append(second);}
        else track.append(node('span',undefined,'cr-bar-empty'));
      }
      if(finite(base)){const line=node('span',undefined,'cr-baseline');line.style.left=(100*base/max)+'%';track.append(line);}
      track.setAttribute('aria-hidden','true');
      const label=node('span',badge(r,s)+r.name),num=node('span',state.layer.labels?value(r[m],m):'','cr-number');
      if(dual&&state.layer.labels){num.replaceChildren(node('span',value(r[m],m)),node('span',value(r[dual],dual),'cr-number-second'));}
      label.setAttribute('aria-hidden','true');num.setAttribute('aria-hidden','true');
      b.append(label,track,num);b.addEventListener('click',()=>pick(r.id,'bar'));li.append(b);ul.append(li);
    }
    box.replaceChildren(...parts,ul);
    if(finite(base))text('inspect','Dashed reference: U.S. overall '+full(base,m)+'.');
  }
  function scatter(box,rows,base){
    const s=current(),mi=isMI(),key=mi?(miMeasures().includes('income')?s.x:'screening'):state.socio;
    const yKey=mi?s.measure:'incidence';
    if(mi&&s.measure===key){renderMICounts(box,rows,key);return;}
    const matched=rows.filter(r=>finite(r[key])&&finite(r[yKey]));
    if(!matched.length){box.replaceChildren(node('p','No matching rows have both measures. Try another county or look at the table.','cr-chart-hint'));return;}
    const scale=(values,step)=>{const lo=Math.floor(Math.min(...values)/step)*step,hi=Math.ceil(Math.max(...values)/step)*step;return [lo,Math.max(lo+step*2,hi)];};
    const allRows=mi?D.michigan.rows:rows;
    const [xlo,xhi]=mi?scale(allRows.map(r=>r[key]).filter(finite),key==='income'?20000:5):(key==='income'?[50000,110000]:[5,20]);
    const yStep=yKey==='income'?20000:10;
    const [ylo,yhi]=mi?scale(allRows.map(r=>r[yKey]).filter(finite),yStep):[300,560];
    const [left,right,top,bottom]=[76,554,20,224];
    const x=n=>left+(n-xlo)/(xhi-xlo)*(right-left),y=n=>bottom-(n-ylo)/(yhi-ylo)*(bottom-top);
    const chart=svg('svg',{class:'cr-scatter',viewBox:'0 0 580 276',role:'img','aria-labelledby':'cr-scatter-title cr-scatter-description'});
    chart.append(svg('title',{id:'cr-scatter-title'},mi?'Michigan counties: '+labels[key]+' and '+labels[yKey]:('State '+(key==='income'?'household income':'poverty')+' and cancer diagnosis rates')));
    chart.append(svg('desc',{id:'cr-scatter-description'},matched.length+' points. Exact values and keyboard selection are in the table and A and B controls.'));
    const line=(x1,y1,x2,y2,cl)=>svg('line',{x1,y1,x2,y2,class:cl});
    const ticks=(lo,hi,step)=>Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step);
    const xTicks=mi?ticks(xlo,xhi,key==='income'?20000:5):key==='income'?[50000,65000,80000,95000,110000]:[5,10,15,20];
    const yTicks=mi?ticks(ylo,yhi,yStep):[300,350,400,450,500,550];
    for(const t of xTicks){
      chart.append(line(x(t),top,x(t),bottom,'cr-gridline'),svg('text',{x:x(t),y:247,'text-anchor':'middle'},key==='income'?'$'+t/1000+'k':t+'%'));
    }
    for(const t of yTicks){
      chart.append(line(left,y(t),right,y(t),'cr-gridline'),svg('text',{x:left-7,y:y(t)+4,'text-anchor':'end'},yKey==='income'?'$'+t/1000+'k':t));
    }
    chart.append(line(left,top,left,bottom,'cr-axis'),line(left,bottom,right,bottom,'cr-axis'));
    chart.append(svg('text',{x:(left+right)/2,y:272,'text-anchor':'middle',class:'cr-axis-title'},key==='income'?'Median household income (2023 $)':mi?'Mammogram in prior 2 years (%)':'People below poverty (%)'));
    chart.append(svg('text',{x:17,y:128,transform:'rotate(-90 17 128)','text-anchor':'middle',class:'cr-axis-title'},mi?(yKey==='late-share'?'Diagnosed late (%)':yKey==='late-rate'?'Late-stage cases per 100,000':yKey==='screening'?'Mammography use (%)':yKey==='income'?'Median income (2023 $)':'Diagnoses per 100,000'):'Diagnoses per 100,000'));
    if(finite(base))chart.append(line(left,y(base),right,y(base),'cr-reference'));
    const showFit=state.layer.trend;
    const fit=showFit?L.fitLine(matched,key,yKey):null;
    if(fit){
      const clip=svg('clipPath',{id:'cr-scatter-plot'});
      clip.append(svg('rect',{x:left,y:top,width:right-left,height:bottom-top}));
      chart.append(clip);
      const trend=line(x(fit.min),y(fit.intercept+fit.slope*fit.min),x(fit.max),y(fit.intercept+fit.slope*fit.max),'cr-fit');
      trend.setAttribute('clip-path','url(#cr-scatter-plot)');chart.append(trend);
    }
    // Michigan: 83 overlapping counties are hard to read. Draw each county lightly, and (Typical county layer) one large
    // marker per county type at the median x and median y of the counties shown, so students can compare three marks first.
    const types=mi?[['Urban','circle'],['Suburban','triangle'],['Rural','square']]:[];
    const median=v=>{v=v.slice().sort((p,q)=>p-q);return v.length?(v[(v.length-1)>>1]+v[v.length>>1])/2:null;};
    const typical=mi&&state.layer.typical?types.map(([g,sh])=>{const gr=matched.filter(r=>r.region===g);return gr.length?{g,sh,n:gr.length,mx:median(gr.map(r=>r[key])),my:median(gr.map(r=>r[yKey]))}:null;}).filter(Boolean):[];
    const mark=(sh,px,py,size,cls)=>{const k=size/5.8,el=sh==='square'?svg('rect',{x:px-5.5*k,y:py-5.5*k,width:11*k,height:11*k}):
      sh==='triangle'?svg('polygon',{points:[[px,py-7.5*k],[px+7*k,py+5.5*k],[px-7*k,py+5.5*k]].map(pair=>pair.join(',')).join(' ')}):svg('circle',{cx:px,cy:py,r:size});el.setAttribute('class',cls);return el;};
    for(const r of [...matched].sort((a,b)=>Number([s.a,s.b].includes(a.id))-Number([s.a,s.b].includes(b.id)))){
      if(!state.layer.marks)continue;
      const px=x(r[key]),py=y(r[yKey]),isA=r.id===s.a,isB=r.id===s.b;
      // County type by shape as well as color: circle = urban, triangle = suburban, square = rural (NCHS 2023 codes).
      const kind=mi?r.region?.toLowerCase():'', rural=kind==='rural', suburban=kind==='suburban';
      const shape=isB?svg('polygon',{points:[[px,py-8],[px+8,py],[px,py+8],[px-8,py]].map(pair=>pair.join(',')).join(' ')}):rural&&!isA?svg('rect',{x:px-5.5,y:py-5.5,width:11,height:11}):
        suburban&&!isA?svg('polygon',{points:[[px,py-7.5],[px+7,py+5.5],[px-7,py+5.5]].map(pair=>pair.join(',')).join(' ')}):svg('circle',{cx:px,cy:py,r:isA?7:5.8});
      shape.setAttribute('class','cr-point'+(isA?' is-a':'')+(isB?' is-b':'')+(rural?' cr-rural':'')+(suburban?' cr-suburban':'')+(mi&&!rural&&!suburban?' cr-urban':'')+(typical.length?' is-faded':''));shape.dataset.point=r.id;
      const hint=r.name+': '+full(r[key],key)+'; '+full(r[yKey],yKey)+(mi?' · '+r.region:'')+'.';
      shape.append(svg('title',{},hint));shape.addEventListener('pointerenter',()=>text('inspect',hint));shape.addEventListener('click',()=>pick(r.id,'point'));
      chart.append(shape);
      if(state.layer.labels&&(isA||isB))chart.append(svg('text',{x:px+(px>right-40?-8:9),y:py-9,'text-anchor':px>right-40?'end':'start',class:'cr-selected-label'},mi?r.name.replace(/ County$/,''):r.id));
    }
    // Typical-county markers. The medians often sit close together, so each marker carries a letter (U, S, R)
    // instead of a text label that could overlap; the legend explains the letters.
    for(const t of typical){
      const px=x(t.mx),py=y(t.my),m=mark(t.sh,px,py,11,'cr-typical cr-typical--'+t.g.toLowerCase());
      m.dataset.typical=t.g.toLowerCase();m.dataset.x=String(t.mx);m.dataset.y=String(t.my);
      m.append(svg('title',{},'Typical '+t.g.toLowerCase()+' county (median of '+t.n+'): '+full(t.mx,key)+'; '+full(t.my,yKey)+'.'));
      chart.append(m,svg('text',{x:px,y:py+(t.sh==='triangle'?6:5),'text-anchor':'middle',class:'cr-typical-letter','aria-hidden':'true'},t.g[0]));
    }
    // The typical counties can sit almost on top of each other (that closeness is the finding), so list their values too.
    const unitWord={screening:' mammograms',income:' income','late-rate':' late-stage per 100,000','late-share':' found late',incidence:' diagnoses per 100,000'};
    const short=(v,k)=>value(v,k)+(unitWord[k]||'');
    const overlap=typical.some((t,i)=>typical.some((u,j)=>j>i&&Math.hypot(x(t.mx)-x(u.mx),y(t.my)-y(u.my))<18));
    const typicalLine=typical.length?node('p','Typical county (middle county of each type shown): '+typical.map(t=>t.g+' ('+t.g[0]+') '+short(t.mx,key)+', '+short(t.my,yKey)).join(' · ')+'.'+(overlap?' Some large marks overlap because these typical counties are almost the same.':''),'cr-typical-values'):null;
    if(typical.length)chart.querySelector('desc').textContent+=' Typical counties (medians): '+typical.map(t=>t.g.toLowerCase()+' '+full(t.mx,key)+' and '+full(t.my,yKey)).join('; ')+'.';
    // Legend and a one-line guide to reading the axes, above the plot.
    const parts=[];
    if(mi){
      const legend=node('ul',undefined,'cr-legend cr-scatter-legend');legend.setAttribute('aria-label','Chart legend');
      for(const [g,sh] of types){const li=node('li'),icon=svg('svg',{viewBox:'-9 -9 18 18','aria-hidden':'true',class:'cr-legend-shape'});icon.append(mark(sh,0,0,5.8,'cr-point cr-'+g.toLowerCase()+' is-legend'));li.append(icon,document.createTextNode(' '+g));legend.append(li);}
      if(typical.length){const li=node('li'),icon=svg('svg',{viewBox:'-12 -12 24 24','aria-hidden':'true',class:'cr-legend-shape'});icon.append(mark('circle',0,0,9,'cr-typical cr-typical--legend'));li.append(icon,document.createTextNode(' Large marks: typical (median) urban (U), suburban (S) and rural (R) county'));legend.append(li);}
      const Y=yKey==='income'?'higher income':yKey==='late-rate'?'more late-stage cancers per 100,000':yKey==='late-share'?'a larger share found late':yKey==='screening'?'more mammograms':'more diagnoses per 100,000';
      const X=key==='income'?'higher income':'more women had a mammogram';
      parts.push(node('p','How to read: each small mark is one county. Farther right means '+X+'. Higher up means '+Y+'.'+(typical.length?' Compare the three large marks first.':''),'cr-how cr-scatter-how'),legend);
      if(typicalLine)parts.push(typicalLine);
    }
    box.replaceChildren(...parts,chart);
    trendWords(matched,key,yKey);
    $('trend-words').append(' ',termButton('r','What is r?'));
    if(typicalLine)typicalLine.append(' ',termButton('median','What is a median?'));
    const baseText=finite(base)?'Dashed amber: U.S. diagnosis-rate reference ('+value(base,'incidence')+'). ':'';
    const fitText=fit?'Dashed purple: straight-line fit for '+fit.n+(mi?' visible counties (':' visible states or D.C. (')+(Math.abs(fit.slope)<1e-12?'flat':fit.slope>0?'slopes up':'slopes down')+').':(showFit?'Trend line needs at least three visible locations with different x values.':'');
    text('chart-key','● A and ◆ B are your picks. '+baseText+fitText+(mi?' Circles are urban, triangles are suburban and squares are rural (except the A and B markers).'+(state.layer.typical?' Large outlined marks show the typical (median) county of each type.':''):'')+' A fitted line summarizes the points; it does not prove a cause.');
  }

  // Tap-to-define vocabulary. Plain definitions for words students meet in the charts.
  const glossary={
    rate:['Rate per 100,000','How many cases for every 100,000 people. It lets you compare places or groups of different sizes. Example: 20 cases among 200,000 people is 10 per 100,000.'],
    diagnosis:['Diagnosis rate','New cancer cases found in one year, per 100,000 people. It counts cancers that were found, so more testing can make it go up.'],
    death:['Death rate','People who died of that cancer in one year, per 100,000 people. It is a separate count from diagnoses and does not follow the same patients.'],
    age:['Age-adjusted','The rate is recalculated as if every place had the same mix of ages, so a place with many older people is compared fairly.'],
    median:['Median','The middle value when all the values are put in order. Half are above it and half are below it.'],
    r:['r (correlation)','A number from −1 to 1 that shows how closely two measures move together in a straight line. Close to 0 means no clear pattern. It does not show a cause.'],
    trend:['Trend line','A straight line that best fits the dots. It shows the overall direction of the points, not a cause.'],
    stage:['Early and late stage','Early stage: the cancer had not spread beyond where it started, so it is usually easier to treat. Late stage: it had spread to other parts of the body when it was found.']
  };
  // An inline term button that opens its own definition right after it.
  function termButton(key,label){
    const wrap=node('span',undefined,'cr-term-wrap'),b=node('button',label,'cr-term'),def=node('span',glossary[key][0]+': '+glossary[key][1],'cr-term-def');
    b.type='button';b.setAttribute('aria-expanded','false');def.hidden=true;
    b.addEventListener('click',()=>{const open=def.hidden;def.hidden=!open;b.setAttribute('aria-expanded',String(open));});
    b.addEventListener('keydown',e=>{if(e.key==='Escape'){def.hidden=true;b.setAttribute('aria-expanded','false');}});
    wrap.append(b,def);return wrap;
  }
  (function keywords(){
    const host=$('keywords'),out=$('keyword-def');let current=null;
    for(const key of ['rate','diagnosis','death','age','median','r','trend','stage']){
      const b=node('button',glossary[key][0],'cr-term');b.type='button';b.dataset.term=key;b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','cr-keyword-def');
      b.addEventListener('click',()=>{
        const same=current===key;current=same?null:key;
        for(const x of host.querySelectorAll('button'))x.setAttribute('aria-expanded',String(!same&&x===b));
        out.hidden=same;out.textContent=same?'':glossary[key][0]+': '+glossary[key][1];
      });
      host.append(b);
    }
  })();
  // Inline definitions where the words first appear in the exhibits.
  for(const slot of all('[data-term-slot]'))slot.replaceWith(termButton(slot.dataset.termSlot,slot.textContent));
  // Describe the pattern in the visible points in plain words (Pearson r), so students can name a trend and its strength.
  const plain={poverty:'the poverty rate',income:'median household income',incidence:'the cancer diagnosis rate',screening:'mammogram use','late-rate':'the late-stage cancer rate','late-share':'the share of cancers found late'};
  function trendWords(points,xKey,yKey){
    const el=$('trend-words');el.hidden=false;
    const n=points.length;
    if(n<5){el.textContent='Trend: too few points to describe a pattern. Clear the search or turn off “Only A & B” to see more.';return;}
    const mx=points.reduce((a,p)=>a+p[xKey],0)/n,my=points.reduce((a,p)=>a+p[yKey],0)/n;
    let sxy=0,sxx=0,syy=0;for(const p of points){const dx=p[xKey]-mx,dy=p[yKey]-my;sxy+=dx*dy;sxx+=dx*dx;syy+=dy*dy;}
    if(!sxx||!syy){el.textContent='Trend: the points do not vary enough to describe a pattern.';return;}
    const rv=sxy/Math.sqrt(sxx*syy),a=Math.abs(rv),rs=(rv<0?'−':'')+a.toFixed(2);
    const X=plain[xKey]||labels[xKey].toLowerCase(),Y=plain[yKey]||labels[yKey].toLowerCase();
    const where=isMI()?'counties':'states';
    if(a<0.2)el.textContent='Trend: little or no pattern. As '+X+' goes up, '+Y+' does not clearly rise or fall (r = '+rs+'). r runs from −1 to 1; close to 0 means no straight-line pattern.';
    else{
      const strength=a<0.4?'weak':a<0.7?'moderate':'strong';
      el.textContent='Trend: '+strength+' pattern. As '+X+' goes up, '+Y+' tends to go '+(rv>0?'up':'down')+' (r = '+rs+', from '+n+' '+where+').'+(strength==='strong'?'':' Many '+where+' do not follow it.')+' A pattern does not show a cause.';
    }
  }
  function renderMICounts(box,rows,key){
    const max=key==='screening'?100:Math.max(...D.michigan.rows.map(r=>r.income||0));
    const s=current(),ul=node('ul',undefined,'cr-bars');
    for(const r of rows.filter(r=>finite(r[key])).slice(0,12)){
      const li=node('li'),b=node('button',undefined,'cr-bar');b.type='button';b.dataset.chartRow=r.id;
      if(r.id===s.a)b.classList.add('is-selected','is-a');
      if(r.id===s.b)b.classList.add('is-selected','is-b');
      b.setAttribute('aria-label',r.name+': '+full(r[key],key)+'. Pick for '+state.slot.toUpperCase());
      const track=node('span',undefined,'cr-bar-track'),bar=node('span',undefined,'cr-bar-fill');
      bar.style.width=(100*r[key]/max)+'%';if(state.layer.marks)track.append(bar);
      b.append(node('span',badge(r,s)+r.name),track,node('span',state.layer.labels?value(r[key],key):'','cr-number'));
      b.addEventListener('click',()=>pick(r.id,'bar'));li.append(b);ul.append(li);
    }
    box.replaceChildren(ul.childElementCount?ul:node('p','No estimates match this filter.'));
    text('chart-key','Bars start at zero. '+(key==='screening'?'Estimates are for women ages 50–74 with a mammogram in the past two years.':'Estimated median household income in 2023 dollars.')+' Use the table for more rows.');
  }
  function formatPair(r,k,v){
    const out=full(r[k],k)+(k==='incidence'&&v==='poverty'?' diagnoses':k==='incidence'&&v==='michigan'&&finite(r[k])?' females':'');
    return out+((v==='types'&&finite(r[k]))?rowTag(r):'');
  }
  function renderPair(){
    const v=state.view,s=current(),holder=$('pair-values');
    const picks=['a','b'].map(k=>D[v].rows.find(r=>r.id===s[k]));
    const second=other();
    const cards=picks.map((r,i)=>{
      const el=node('div',undefined,'cr-pair-card'+(i?' is-b':''));
      el.append(node('strong',(i?'◆ B · ':'● A · ')+r.name+(isMI()?' · '+r.region:'')));
      if(isMI()){
        for(const k of miMeasures())el.append(node('p',labels[k]+': '+formatPair(r,k,v)));
        // Counts and uncertainty ranges matter, but they bury the main numbers: keep them one click away.
        const more=node('details',undefined,'cr-pair-more'),sum=node('summary','Case counts and likely ranges');more.append(sum);
        if(finite(r.annualAllCount))more.append(node('p','Average all-stage cases per year: '+r.annualAllCount+'.','cr-muted'));
        if(r.allCI?.every(finite))more.append(node('p','All-stage rate range (95% CI): '+r.allCI.map(n=>number(n,1)).join('–')+'.','cr-muted'));
        if(finite(r.annualLateCount))more.append(node('p','Average late-stage cases per year: '+r.annualLateCount+'.','cr-muted'));
        if(r.lateCI?.every(finite))more.append(node('p','Late-stage rate range (95% CI): '+r.lateCI.map(n=>number(n,1)).join('–')+'.','cr-muted'));
        if(r.incomeCI?.every(finite))more.append(node('p','Income estimate range (90% CI): $'+r.incomeCI.map(n=>number(n)).join('–$')+'.','cr-muted'));
        if(r.screeningCI?.every(finite))more.append(node('p','Mammography range (95% CI): '+r.screeningCI.map(n=>number(n,1)).join('–')+'%.','cr-muted'));
        if(more.children.length>1)el.append(more);
      }else if(v==='stage')el.append(...spec.stage.measures.map(k=>node('p',labels[k]+': '+formatPair(r,k,v))));
      else el.append(node('p',labels.incidence+': '+formatPair(r,'incidence',v)),node('p',labels[second]+': '+formatPair(r,second,v)));
      if(v==='poverty'){const margin=second==='income'?'$'+number(r.incomeMarginOfError):number(r.povertyMarginOfError,1)+' percentage points';el.append(node('p','Census margin of error: ±'+margin+'.','cr-muted'));}
      if(v==='race'&&r.id==='ai-an')el.append(node('p',aiCaveat,'cr-muted'));
      return el;
    });
    const comparison=L.comparison(D,{view:v,measure:s.measure,a:s.a,b:s.b});
    const gap=comparison?.difference;
    let msg=!comparison?'Choose two different rows to pin.':(gap===null?'At least one source value is missing. Do not treat the missing rate as zero.':'');
    if(finite(gap))msg=labels[s.measure]+' gap: '+(['poverty','early-share','late-share','screening'].includes(s.measure)?number(gap,1)+' percentage points':full(gap,s.measure))+'.';
    if(comparison&&v==='types'&&picks[0].group!==picks[1].group&&finite(gap))msg+=' Read the population labels before comparing rates.';
    holder.replaceChildren(...cards,node('p',msg,'cr-gap'));
    const duplicate=state.evidence.some(p=>p.view===v&&p.measure===s.measure&&[p.a,p.b].includes(s.a)&&[p.a,p.b].includes(s.b));
    const missingValue=!!comparison&&!L.isNumericComparison(comparison);
    $('pin').disabled=!comparison||missingValue||state.evidence.length>=8||duplicate;
    $('pin').textContent=missingValue?'Choose two reported values':duplicate?'Comparison already pinned':state.evidence.length>=8?'Notebook full (8 pins)':'Pin this comparison';
  }
  function renderTable(){
    const v=state.view,s=current(),rows=inRegion(D[v].rows,s),k=isMI()?'late-share':other(),first=isMI()?(['incidence','income'].includes(s.measure)?s.measure:'late-rate'):v==='stage'?'early-share':'incidence',ranks=L.rankRows(rows,s.measure);
    $('third-head').hidden=!isMI();$('first-sort').dataset.sort=first;text('first-label',labels[first]);
    $('other-sort').dataset.sort=k;text('other-label',labels[k]); 
    for(const b of all('#cr-table [data-sort]')){
      const active=b.dataset.sort===s.sort, th=b.closest('th');
      if(active)th.setAttribute('aria-sort',s.dir==='asc'?'ascending':'descending');else th.removeAttribute('aria-sort');
      b.lastElementChild.textContent=active?(s.dir==='asc'?' ↑':' ↓'):'';
    }
    const visible=L.sortRows(rows,s.sort,s.dir,s.query),tbody=$('table').tBodies[0];
    const rendered=visible.slice(0,s.rows).map(r=>{
      const tr=node('tr');tr.dataset.rowId=r.id;
      if(r.id===s.a)tr.classList.add('is-a'); if(r.id===s.b)tr.classList.add('is-b');
      const th=node('th');th.scope='row';const b=node('button',badge(r,s)+r.name);b.type='button';b.dataset.pick=r.id;b.addEventListener('click',()=>pick(r.id,'table'));th.append(b);
      if(v==='types'&&r.group!=='all')th.append(node('small',rowTag(r).slice(3),'cr-muted cr-row-note'));
      if(isMI())th.append(node('small',r.region,'cr-muted cr-row-note'));
      const dia=node('td',value(r[first],first));dia.dataset.value=first;
      const alt=node('td',value(r[k],k));alt.dataset.value=k;
      tr.append(node('td',ranks[r.id]===undefined?'—':String(ranks[r.id])),th,dia,alt);if(isMI())tr.append(node('td',value(r.screening,'screening')));return tr;
    });
    if(!rendered.length){const r=node('tr'),td=node('td','No rows match. Clear your search to see all rows.');td.colSpan=isMI()?5:4;r.append(td);rendered.push(r);}
    tbody.replaceChildren(...rendered);text('row-count','Showing '+Math.min(visible.length,s.rows)+' of '+visible.length+' matching rows');
    const remaining=visible.length-s.rows;
    $('more').hidden=remaining<=0;
    if(remaining>0)text('more','Show '+Math.min(remaining,rowBatch())+' more rows');
  }
  function evidenceText(p){
    const pair=L.comparison(D,p);
    if(!pair)return '';
    const pairStr=r=>r.name+': '+labels[p.measure].toLowerCase()+' '+formatPair(r,p.measure,p.view);
    const noPair=L.isNumericComparison(pair)?'':' Reference only: this measure does not have two reported values.';
    const outsideNote=(rows,chart)=> {
      const hidden=[pair.a,pair.b].filter(r=>!rows.some(shown=>shown.id===r.id)).map(r=>r.name);
      return hidden.length?' Not shown in this '+chart+': '+hidden.join(' and ')+'. The comparison still uses the source table.':'';
    };
    let extra='';
    if(p.view==='michigan'){
      const readings=r=>r.name+' ('+r.region+'): '+spec.michigan.measures.filter(k=>finite(r[k])).map(k=>labels[k]+' '+full(r[k],k)).join(', ')+(r.lateCI?.every(finite)?'; late-stage 95% CI '+r.lateCI.join('–'):'')+(r.screeningCI?.every(finite)?'; mammography 95% CI '+r.screeningCI.join('–')+'%':'');
      const ctx=cleanContext(p.context,p.view), x=ctx.x.split(':')[1];
      let viewNote='';
      if(x){
        const filtered=D.michigan.rows.filter(r=>ctx.region==='all'||r.region?.toLowerCase()===ctx.region);
        const matches=L.sortRows(filtered,p.measure,'desc',ctx.query)
          .filter(r=>finite(r[x])&&finite(r[p.measure])&&(!ctx.pairOnly||[p.a,p.b].includes(r.id)));
        const scope=(ctx.region==='all'?'all county types':ctx.region+' counties')+(ctx.query?' · search “'+ctx.query+'”':'');
        const fit=ctx.trend&&x!==p.measure?L.fitLine(matches,x,p.measure):null;
        const fitNote=ctx.trend&&x!==p.measure?(fit?' Trend line: '+fit.n+' counties, '+(Math.abs(fit.slope)<1e-12?'flat':fit.slope>0?'upward':'downward')+'.':' No line could be fitted from that filtered view.'):'';
        viewNote=x===p.measure?' Chart was a comparison by '+labels[x].toLowerCase()+' ('+scope+').':
          ' Scatterplot: '+labels[x]+' (x) and '+labels[p.measure]+' (y), '+scope+'.'+fitNote;
        viewNote+=outsideNote(matches,x===p.measure?'comparison chart':'scatterplot');
      }else viewNote=' This older pin did not record which horizontal axis was shown.';
      return spec.michigan.title+' · '+D.michigan.period+' Pinned by '+labels[p.measure].toLowerCase()+'. '+readings(pair.a)+' | '+readings(pair.b)+'.'+viewNote+noPair+' County comparisons cannot measure individual access or prove a cause.';
    }
    if(p.view==='stage')extra=' · Exhibit E uses all diagnosed patients, including unknown stage. This comparison does not show cause. Source: '+D.stage.source;
    if(p.view==='poverty'){
      const co=cleanContext(p.context,p.view),x=co.x;
      extra=' · Scatterplot: '+pair.a.name+' '+full(pair.a[x],x)+' and '+pair.b.name+' '+full(pair.b[x],x)+'; diagnoses '+full(pair.a.incidence,'incidence')+' and '+full(pair.b.incidence,'incidence')+'.';
      const rows=L.sortRows(D.poverty.rows,'incidence','desc',co.query)
        .filter(r=>finite(r[x])&&finite(r.incidence)&&(!co.pairOnly||[p.a,p.b].includes(r.id)));
      if(co.query)extra+=' Search: “'+co.query+'”.';
      extra+=outsideNote(rows,'scatterplot');
      if(co.trend){const fit=L.fitLine(rows,x);if(fit)extra+=' Trend fit on '+fit.n+' matching locations ('+(Math.abs(fit.slope)<1e-12?'flat':fit.slope>0?'upward':'downward')+'); not causal.';}
    }else if(p.view==='race'&&[p.a,p.b].includes('ai-an'))extra=' · '+aiCaveat;
    const period=p.view==='poverty'?'Cancer 2019–2023; Census 2023':D[p.view].period;
    return spec[p.view].title+' ('+period+') · '+pairStr(pair.a)+' | '+pairStr(pair.b)+extra+noPair;
  }
  const testCostEvidence=row=>row.label+': +'+row.value+' months';


  // Small drawings for the four worked-example cards (decorative; each card's text says the same). They use the chart's own colors and shapes:
  // solid = diagnoses, hatched = deaths, a circle marks pick A and a diamond marks pick B, so color is never the only cue.
  const wkArt={
    legend:'<svg viewBox="0 0 72 52" aria-hidden="true" focusable="false"><rect x="6" y="9" width="40" height="11" rx="2" class="wk-solid"/><rect x="6" y="30" width="26" height="11" rx="2" class="wk-hatch"/><path d="M6 30l11 11M13 30l11 11M20 30l11 11M27 30l5 5" class="wk-hatch-line"/></svg>',
    range:'<svg viewBox="0 0 72 52" aria-hidden="true" focusable="false"><rect x="6" y="5" width="56" height="8" rx="2" class="wk-solid"/><rect x="6" y="17" width="40" height="8" rx="2" class="wk-solid"/><rect x="6" y="29" width="28" height="8" rx="2" class="wk-solid"/><rect x="6" y="41" width="9" height="8" rx="2" class="wk-solid"/><circle cx="66" cy="9" r="3.2" class="wk-mark"/><circle cx="19" cy="45" r="3.2" class="wk-ring"/></svg>',
    pair:'<svg viewBox="0 0 72 52" aria-hidden="true" focusable="false"><rect x="6" y="9" width="56" height="10" rx="2" class="wk-solid"/><circle cx="12" cy="14" r="3.2" class="wk-dot"/><rect x="6" y="33" width="26" height="10" rx="2" class="wk-b"/><path d="M12 36.5l3 2.8-3 2.8-3-2.8z" class="wk-dia"/><path d="M62 24v14M32 38h30M62 38l-4-3M62 38l-4 3" class="wk-gap"/></svg>',
    why:'<svg viewBox="0 0 72 52" aria-hidden="true" focusable="false"><path d="M10 8h40a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5H28l-9 9v-9h-9a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5z" class="wk-bubble"/><path d="M26 17.5c0-6 14-6 14 1 0 5-7 5-7 10M33 34.5v.5" class="wk-q"/></svg>'
  };
  // Worked example for students new to graphs: four steps a scientist uses on any chart, shown on the cancer types chart.
  // Every number comes from the data; "Show on chart" sets up the chart and highlights the rows each step talks about.
  function renderWorked(){
    const rows=D.types.rows, inc=L.sortRows(rows.filter(r=>finite(r.incidence)),'incidence'), hi=inc[0], lo=inc.at(-1);
    const md=L.sortRows(rows.filter(r=>finite(r.mortality)),'mortality')[0], pop=r=>r.group==='female'?'women':r.group==='male'?'men':'people';
    if(!hi||!lo||!md)return;
    const steps=[
      {t:'Read the title and the units.',d:'Rates are per 100,000 people. Solid bar: diagnosed. Striped: died.',spot:[],legend:true,art:'legend'},
      {t:'Find the biggest and the smallest.',d:`Highest: ${hi.name}, ${number(hi.incidence,1)} per 100,000 ${pop(hi)}. Lowest: ${lo.name}, ${number(lo.incidence,1)}.`,spot:[hi.id,lo.id],art:'range'},
      {t:'Compare two.',d:`${md.name}: ${number(md.incidence,1)} diagnosed, ${number(md.mortality,1)} died per 100,000 ${pop(md)}. ${hi.name}: ${number(hi.incidence,1)} diagnosed, ${number(hi.mortality,1)} died per 100,000 ${pop(hi)}.`,spot:[md.id,hi.id],a:hi.id,b:md.id,art:'pair'},
      {t:'Ask what is surprising, and why.',d:`${md.name} has fewer diagnoses than ${hi.name} but more deaths. Why? Try Exhibit E (stage at diagnosis).`,spot:[md.id],art:'why'}
    ];
    const ol=$('worked-steps');ol.replaceChildren();
    steps.forEach((st,i)=>{
      const li=node('li'),b=node('button','Show on chart','btn btn--sm'),art=node('span',undefined,'cr-wk-art'),body=node('div',undefined,'cr-wk-body');b.type='button';
      art.innerHTML=wkArt[st.art]||'';art.setAttribute('aria-hidden','true');
      b.setAttribute('aria-label','Show on chart: step '+(i+1));
      b.addEventListener('click',()=>{
        state.view='types';const s=current();s.measure='incidence';s.sort='incidence';s.dir='desc';s.query='';
        if(st.a){s.a=st.a;s.b=st.b;}
        state.layer.both=true;state.layer['pair-only']=false;save();renderExplore();
        const fig=$('chart').closest('figure');
        fig.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
        const targets=[...st.spot.map(id=>$('chart').querySelector('[data-chart-row="'+id+'"]')),...(st.legend?[$('chart').querySelector('.cr-legend'),$('chart-unit')]:[])].filter(Boolean);
        for(const t of targets){t.classList.remove('is-spotlight');void t.offsetWidth;t.classList.add('is-spotlight');setTimeout(()=>t.classList.remove('is-spotlight'),3200);}
        announce('Step '+(i+1)+': '+st.t+' '+st.d);
      });
      const row=node('span',undefined,'cr-wk-actions');row.append(b);
      if(i===0)row.append(termButton('rate','What does “per 100,000” mean?'));
      body.append(node('strong',st.t),document.createTextNode(' '+st.d+' '),row);
      li.append(art,body);ol.append(li);
    });
  }
  // Sentence starters in Explain, filled from the student's first pinned comparison with two reported values.
  function renderFrames(){
    const host=$('frames');host.replaceChildren();
    const p=qualifyingPins()[0], pair=p&&L.comparison(D,p);
    host.append(node('p','Sentence starters','cr-frames-title'));
    if(!pair){host.append(node('p','Pin a comparison in Explore More Data to get sentence starters with your numbers.','cr-muted'));return;}
    // Sentence-ready values: name the population in words (per 100,000 women) instead of the chart tag.
    const rate=r=>p.view==='types'&&finite(r[p.measure])?full(r[p.measure],p.measure).replace('per 100,000','per 100,000 '+(r.group==='female'?'women':r.group==='male'?'men':'people')):formatPair(r,p.measure,p.view);
    const m=labels[p.measure].toLowerCase(), part=r=>r.name+' had a '+m+' of '+rate(r);
    const frames=[
      ['claim','Claim','In the “'+spec[p.view].title+'” data, '+part(pair.a)+', and '+part(pair.b)+'. This difference suggests ___ because ___.'],
      ['limits','Limit','This data can’t tell us ___ because it shows rates for whole groups, not individual people. To know more, I would want ___.']
    ];
    for(const [k,label,text] of frames){
      const box=node('div',undefined,'cr-frame'),b=node('button','Use this starter','btn btn--sm');b.type='button';
      b.setAttribute('aria-label','Use this starter for your '+label.toLowerCase());
      b.addEventListener('click',()=>{const t=$(k);t.value=t.value.trim()?t.value.trimEnd()+'\n'+text:text;t.dispatchEvent(new Event('input'));t.focus();const blank=t.value.indexOf('___');if(blank>=0)t.setSelectionRange(blank,blank+3);});
      box.append(node('p',label+': '+text),b);host.append(box);
    }
  }
  function renderExplain(){
    renderFrames();
    const observations=lessonNotes.map((key,i)=>state.casework.notes[key]?'Exhibit '+'ABC'[i]+': '+state.casework.notes[key]:'').filter(Boolean);
    $('lesson-observations').hidden=!observations.length;
    $('lesson-observation-list').replaceChildren(...observations.map(line=>node('li',line)));
    $('explain-test-cost').hidden=!state.casework['test-cost'];
    $('explain-test-cost-values').replaceChildren(...(state.casework['test-cost']?testCostRows.map(row=>node('li',testCostEvidence(row))):[]));
    $('claim').value=state.claim;$('limits').value=state.limits;
    $('explain-prediction').hidden=!state.prediction.locked;
    if(state.prediction.locked)text('explain-prediction',predictions[state.prediction.choice]+' '+(state.prediction.reason?'Reason: '+state.prediction.reason:'')+' '+firstResult());
    const list=$('evidence-list');
    list.replaceChildren(...state.evidence.map((p,i)=>{
      const li=node('li'),b=node('button','Remove pin','btn btn--sm');b.type='button';
      b.setAttribute('aria-label','Remove pin '+(i+1));
      b.addEventListener('click',()=>{
        state.evidence.splice(i,1);state.completed=false;resetEvidenceReview();
        if(!state.evidence.length)goto('explore');else{save();renderExplain();list.querySelector('button')?.focus();}
        announce('Removed the comparison.');
      });
      li.append(node('p',evidenceText(p)),b);return li;
    }));
    // Explain is open before any pin (no locked sections), so say where evidence comes from.
    if(!state.evidence.length)list.append(node('li','No comparisons pinned yet. In Explore More Data, choose A and B and select Pin this comparison to use it here.','cr-muted'));
    $('design-review').hidden=!state.evidence.some(p=>p.view==='michigan');
    for(const k of Object.keys(designItems))$('design-'+k).value=state.design[k];
    renderCompletion();
  }
  function renderCompletion(){
    const finished=isComplete(), claim=!!state.claim.trim(), limits=!!state.limits.trim(), claimBlank=hasBlank(state.claim), limitsBlank=hasBlank(state.limits);
    // Say which response still has a starter blank, beside the box and in the Finish hint.
    $('claim-blank').hidden=!claimBlank;$('limits-blank').hidden=!limitsBlank;
    for(const [k,bad,base] of [['claim',claimBlank,''],['limits',limitsBlank,'cr-limits-help']]){
      if(bad)$(k).setAttribute('aria-invalid','true');else $(k).removeAttribute('aria-invalid');
      const ids=[base,bad?'cr-'+k+'-blank':''].filter(Boolean).join(' ');
      if(ids)$(k).setAttribute('aria-describedby',ids);else $(k).removeAttribute('aria-describedby');
    }
    $('finish').disabled=finished||!canFinish()||!reviewReady();
    $('evidence-confirm').disabled=finished;
    $('evidence-review').hidden=finished;
    $('done').hidden=!finished;
    text('finish-hint',finished?'Finished. Preview your report before turning it in.':
      !state.prediction.locked?'To finish, save your prediction on the first page.':
      caseMarks(state).some(m=>!m)?'To finish, complete the six exhibits in the Evidence Folder.':
      !state.casework.opened?'To finish, write and save a follow-up question in the Evidence Folder.':
      L.hasPendingQuestion(state.casework)?'Save your revised question or restore your saved question before finishing.':
      !qualifyingPins().length?'Return to Explore and pin a comparison with two reported values.':!claim&&!limits?'Write both responses to finish.':!claim?'Add a claim to finish.':!limits?'Add a limit to finish.':
      claimBlank&&limitsBlank?'Replace every ___ in your claim and your limit with your own words to finish.':
      claimBlank?'Replace every ___ in your claim with your own words to finish.':limitsBlank?'Replace every ___ in your limit with your own words to finish.':!reviewReady()?'Check that your comparison answers your question and that you cited both values.':'Select Finish investigation to mark your work complete.');
    renderSteps();
  }
  function checkedCaseNotes(){
    return [['access','D','Delayed care by household income'],['diagnosis','E','Stage at diagnosis by neighborhood'],['test-cost','F','The cost of getting tested'],['mammogram','G','Mammogram use by family income (optional)']].flatMap(([key,letter,title])=>{
      const selected=state.casework[key];
      if(!selected)return [];
      const panel=$('income-'+key),select=$('income-'+key+'-answer');
      const answer=Array.from(select.options).find(option=>option.value===selected)?.textContent.trim();
      if(!answer)return [];
      const rows=[...panel.querySelectorAll('.cr-income-bar')].map(row=>[
        row.querySelector('span').textContent.trim(),row.querySelector('strong').textContent.trim()
      ]);
      return [{letter,title,answer,rows,source:panel.querySelector('.cr-source')?.textContent.trim()||''}];
    });
  }
  function report(){
    const person=displayIdentity();
    const lines=['Cancer Rates Data Dive — Investigation','Name: '+person.name,'Class period: '+person.period,'Status: '+(isComplete()?'Complete':'In progress'),'','PREDICTION',predictions[state.prediction.choice]||'Not recorded',state.prediction.reason,state.prediction.locked?firstResult():'',...(state.casework.opened?['','INVESTIGATION QUESTION',state.casework.question]:[]),...(L.hasPendingQuestion(state.casework)?['','QUESTION DRAFT (NOT SUBMITTED)',state.casework.questionDraft || '(blank)']:[]),...(lessonNotes.some(k=>state.casework.notes[k])?[
      '','LESSON 1 EVIDENCE OBSERVATIONS',...lessonNotes.flatMap((key,i)=>state.casework.notes[key]?['Exhibit '+'ABC'[i]+': '+state.casework.notes[key]]:[])
    ]:[]),...checkedCaseNotes().flatMap(note=>[
      '', 'Exhibit '+note.letter+': '+note.title, 'My checked answer: '+note.answer,
      ...(note.letter==='F'?[]:note.rows.map(([group,amount])=>group+': '+amount)),note.source
    ]),...(state.casework['test-cost']?[
      '','EXHIBIT F: THE COST OF GETTING TESTED',
      'Estimated extra months after a switch to higher deductibles versus matched women staying on lower-deductible plans; higher-poverty U.S. neighborhoods, 2004–2014.',
      ...testCostRows.map(testCostEvidence),
      'Source: '+$('test-cost-source').href
    ]:[]),...(trendClues().some(solved)?['','TRENDS I FOUND (Trend detective)',...trendClues().filter(solved).map(c=>c.q+' '+c.found)]:[]),'','PINNED EVIDENCE',...state.evidence.map((p,i)=>(i+1)+'. '+evidenceText(p)),'','CLAIM',state.claim,'','LIMITS AND NEXT EVIDENCE',state.limits,'',...(state.evidence.some(p=>p.view==='michigan')?['ULTRASOUND DESIGN REVIEW (classroom testing, not clinical validation)',...Object.entries(designItems).filter(([k])=>state.design[k].trim()).map(([k,title])=>title+': '+state.design[k]),'','MICHIGAN EVIDENCE SOURCES',...Object.entries(D.michigan.sources).map(([k,url])=>k+': '+url),'']:[]),'SOURCES','Type rankings: '+D.types.source+' (printed p. 65)','States: '+D.states.source,'Census poverty: '+D.poverty.source,'Census household income: '+D.poverty.incomeSource.source,'Race and ethnicity diagnosis rates: '+D.race.incidence.url,'Race and ethnicity death rates: '+D.race.mortality.url,'','Population averages are not individual predictions or explanations of cause.'];
    return lines.join('\n')+'\n';
  }
  function displayIdentity(){
    const shared=reportStudent?.() ?? {};
    return Object.fromEntries(['name','period'].map(k=>[k,state.person[k].trim() || str(shared[k],k==='name'?100:24)]));
  }
  function syncIdentity(){
    const person=displayIdentity();
    for(const k of ['name','period'])if(document.activeElement!==$(k))$(k).value=person[k];
  }
  window.addEventListener('storage',event=>{if(event.key===null||event.key==='aplab:student')syncIdentity();});
  window.addEventListener('pageshow',syncIdentity);
  for(const b of all('[data-step]'))b.addEventListener('click',()=>goto(b.dataset.step));
  function renderPredictionUnlock(){
    $('lock').disabled=!state.prediction.choice;
    $('prediction-unlock').hidden=!$('lock').disabled;
    if($('lock').disabled)$('lock').setAttribute('aria-describedby','cr-prediction-unlock');
    else $('lock').removeAttribute('aria-describedby');
  }
  $('prediction').addEventListener('change',()=>{state.prediction.choice=$('prediction').value;save();renderPredictionUnlock();renderSteps();});
  $('reason').addEventListener('input',()=>{if(!state.prediction.locked){state.prediction.reason=$('reason').value;save();}});
  $('lock').addEventListener('click',()=>{if(state.prediction.choice){state.prediction.locked=true;save();updateFollowup();render();casefile.open=true;casefile.querySelector('summary').focus();}});
  $('view').addEventListener('change',()=>{state.view=$('view').value;save();renderExplore();announce('Now showing '+spec[state.view].title+'.');});
  $('mi-x').addEventListener('change',()=>{current().x=$('mi-x').value;save();renderExplore();announce('Michigan scatterplot x-axis updated.');});
  $('mi-region').addEventListener('change',()=>{current().region=$('mi-region').value;current().rows=rowBatch();save();renderExplore();announce('County filter updated.');});
  $('socio').addEventListener('change',()=>{state.socio=$('socio').value;if(current().measure!=='incidence')current().measure=state.socio;if(current().sort!=='name'&&current().sort!=='incidence')current().sort=state.socio;save();renderExplore();announce('Scatterplot now uses '+labels[state.socio].toLowerCase()+'.');});
  $('measure').addEventListener('change',()=>{const s=current();s.measure=$('measure').value;s.sort=s.measure;s.dir='desc';save();renderExplore();announce('Ranking by '+labels[s.measure].toLowerCase()+'.');});
  $('search').addEventListener('input',()=>{current().query=$('search').value;current().rows=rowBatch();save();renderChart();renderTable();});
  for(const k of Object.keys(defaults))$(k).addEventListener('change',()=>{state.layer[k]=$(k).checked;save();renderChart();if(k==='trend')announce(state.layer.trend?'Trend line requested. Read the chart caption for its fit.':'Trend line hidden.');});
  for(const el of all('input[name="cr-slot"]'))el.addEventListener('change',()=>{state.slot=el.value;save();renderChart();text('slot-next','Next click on the chart or table fills '+(state.slot==='a'?'● A':'◆ B')+'.');});
  for(const k of ['a','b'])$('compare-'+k).addEventListener('change',()=>{state.slot=k;pick($('compare-'+k).value,'menu');});
  for(const b of all('#cr-table [data-sort]'))b.addEventListener('click',()=>{
    const s=current(),k=b.dataset.sort;
    s.dir=s.sort===k?(s.dir==='asc'?'desc':'asc'):(k==='name'?'asc':'desc');s.sort=k;save();renderTable();announce('Table sorted '+(s.dir==='asc'?'ascending':'descending')+' by '+(labels[k]||'name')+'.');
  });
  $('more').addEventListener('click',()=>{
    const s=current(),next=s.rows;s.rows+=rowBatch();save();renderTable();
    $('table').tBodies[0].rows[next]?.querySelector('button')?.focus();
  });
  $('pin').addEventListener('click',()=>{
    const s=current(),view=state.view;
    const plotX=view==='michigan'?(miMeasures().includes('income')?s.x:'screening'):state.socio;
    const p={view,measure:s.measure,a:s.a,b:s.b,context:{x:view==='michigan'?'michigan:'+plotX:plotX,trend:scatterView()&&state.layer.trend&&!state.layer['pair-only'],pairOnly:state.layer['pair-only'],query:s.query,region:s.region}};
    if($('pin').disabled||!L.isNumericComparison(L.comparison(D,p)))return;
    state.evidence.push(p);state.completed=false;resetEvidenceReview();save();renderExplore();renderSteps();announce('Comparison pinned. You can now use it in Explain.');
    $('to-explain').focus({preventScroll:true});
  });
  $('to-explain').addEventListener('click',()=>goto('explain'));
  for(const k of ['claim','limits'])$(k).addEventListener('input',()=>{state[k]=$(k).value;state.completed=false;resetEvidenceReview();save();renderCompletion();});
  $('evidence-confirm').addEventListener('change',renderCompletion);
  $('finish').addEventListener('click',()=>{if(canFinish()&&reviewReady()&&!isComplete()){state.completed=true;save();renderCompletion();announce('Investigation complete. Preview your report before turning it in.');
    requestAnimationFrame(() => (document.querySelector('[data-ose-report-final] .osr-actions button') ||
      document.querySelector('#ose-submission-report .osr-actions button') || $('explain-title')).focus());}});
  for(const k of Object.keys(designItems))$('design-'+k).addEventListener('input',()=>{state.design[k]=$('design-'+k).value;save();});
  for(const k of ['name','period']){
    $(k).addEventListener('input',()=>{state.person[k]=$(k).value;save();});
    $(k).addEventListener('blur',syncIdentity);
  }
  $('download').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([report()],{type:'text/plain;charset=utf-8'})),a=node('a');
    a.href=url;a.download='cancer-rates-investigation.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);announce('Investigation downloaded.');
  });
  $('reset').addEventListener('click',()=>$('reset-dialog').showModal());
  $('reset-confirm').addEventListener('click',()=>{
    const result=saveSession?.reset(KEY) ?? unavailableSave;
    if(!result.ok){$('reset-dialog').close();$('save').textContent=showSaveProblem(result,true);return;}
    invalid=false;blocked=false;clearSaveProblem();
    state=fresh();resetEvidenceReview();syncCasefile();syncIdentity();$('reset-dialog').close();
    try{history.replaceState(null,'',location.pathname+location.search);}catch(_){}
    text('save','Work stays on this device unless you download it.');render();announce('Investigation reset.');$('predict-title').focus();
  });
  const figure=$('chart').closest('figure'),home=document.createComment('Interactive chart position'),dialog=$('chart-dialog');
  figure.before(home);
  $('enlarge').addEventListener('click',()=>{
    $('chart-host').append(figure);
    $('enlarge').hidden=true;$('zoom').value='1';$('chart').style.removeProperty('width');
    $('plot-scroll').tabIndex=0;dialog.showModal();
  });
  $('zoom').addEventListener('change',()=>{
    const zoom=Number($('zoom').value);$('chart').style.width=(zoom*100)+'%';$('plot-scroll').scrollLeft=0;
  });
  $('chart-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    home.after(figure);$('plot-scroll').removeAttribute('tabindex');$('enlarge').hidden=false;$('chart').style.removeProperty('width');
    $('enlarge').focus({preventScroll:true});
  });
  // Supplemental evidence cards leave the existing prediction and explorer state intact.
  const casefile=$('income-cards'), question=$('income-question'), followup=$('income-followup');
  const caseDialog=$('case-dialog'), questionJump=$('case-question-jump');
  const mapWindow=$('lesson1-map-scroll'), mapZoom=$('lesson1-map-zoom');
  let caseOpener=null, focusQuestion=false;
  const caseTabs=['lesson1-diagnoses','lesson1-deaths','lesson1-map',...exhibits.map(k=>'income-'+k)];
  const allTabs=[...caseTabs,...optionalExhibits.map(k=>'income-'+k)];
  const mayWriteQuestion=()=>true;   // open at any time (no locked sections)
  function nextRequiredTask(){
    if(!state.prediction.locked)return state.prediction.choice?
      {label:'Go to Save prediction',id:'lock'}:{label:'Go to My prediction',id:'prediction'};
    if(!caseReady(state)){
      const i=caseMarks(state).indexOf(false);
      return i<0?{label:'Go to my follow-up question',id:'income-question',folder:true}:
        {label:'Go to Exhibit '+'ABCDEF'[i],id:caseTabs[i]+'-tab',folder:true};
    }
    return !state.evidence.length&&state.step==='predict'?{label:'Go to Explore More Data',page:'explore'}:null;
  }
  $('next-required').onclick=()=>{
    const target=nextRequiredTask();
    if(!target)return;
    if(target.page){goto(target.page);return;}
    if(target.folder)casefile.open=true;
    $(target.id).focus();
  };
  function updateFollowup(){
    const marks=caseMarks(state), count=marks.filter(Boolean).length, ready=mayWriteQuestion();
    const remaining=marks.flatMap((mark,i)=>mark?[]:['ABCDEF'[i]]);
    followup.hidden=!ready;
    $('income-explore').disabled=!ready||!question.value.trim();
    $('question-unlock').hidden=!$('income-explore').disabled;
    if($('income-explore').disabled)$('income-explore').setAttribute('aria-describedby','cr-question-unlock');
    else $('income-explore').removeAttribute('aria-describedby');
    questionJump.disabled=!ready;
    $('restore-question').hidden=!state.casework.opened||!L.hasPendingQuestion(state.casework);
    for(const next of all('[data-case-next]')){
      const i=caseTabs.indexOf(next.dataset.caseNext)-1;
      next.disabled=false;
      text('next-'+next.dataset.caseNext+'-hint',marks[i]?'':i<lessonNotes.length?
        'You can come back to save an observation here.':'You can come back to check this exhibit.');
    }
    text('income-progress',count+' of 6 exhibits complete. '+(remaining.length
      ?'Still needed to finish: '+remaining.join(', ')+'. You can open them in any order.':'Write or revise your follow-up question to explore the data.'));
    caseTabs.forEach((id,i)=>{
      const cover=$(id+'-tab'),checked=marks[i];
      cover.dataset.checked=String(checked);
      cover.dataset.resume=String(count>0&&!checked&&!caseReady(state));
      cover.querySelector('.cr-dossier-link').textContent=checked?'✓ Complete · reopen':'Open required exhibit ↗';
    });
    for(const k of optionalExhibits){
      const cover=$('income-'+k+'-tab'),checked=!!state.casework[k];
      cover.dataset.checked=String(checked);cover.dataset.resume='false';
      cover.querySelector('.cr-dossier-link').textContent=checked?'✓ Complete · reopen':'Optional exhibit ↗';
    }
  }
  function setMapZoom(zoomed){
    mapWindow.dataset.zoomed=String(zoomed);
    mapZoom.setAttribute('aria-pressed',String(zoomed));
    mapZoom.textContent=zoomed?'Fit map to window':'Zoom map';
    if(zoomed)mapWindow.tabIndex=0;
    else{mapWindow.removeAttribute('tabindex');mapWindow.scrollLeft=0;}
  }
  function showExhibit(k,opener){
    if(!allTabs.includes(k))return;
    for(const id of allTabs)$(id).hidden=id!==k;
    const title=$(k+'-title');
    caseDialog.setAttribute('aria-labelledby',title.id);
    text('case-position',caseTabs.includes(k)?'Exhibit '+(caseTabs.indexOf(k)+1)+' of '+caseTabs.length:'Optional exhibit');
    text('case-live','');
    setMapZoom(false);
    if(!caseDialog.open){
      caseOpener=opener??$(k+'-tab');focusQuestion=false;
      caseDialog.showModal();
    }
    caseDialog.scrollTop=0;
    title.focus({preventScroll:true});
  }
  $('case-close').addEventListener('click',()=>caseDialog.close());
  caseDialog.addEventListener('close',()=>{
    if(caseDialog.open)return;
    const opener=caseOpener, target=focusQuestion?question:opener;
    const active=document.activeElement;
    caseOpener=null;focusQuestion=false;text('case-live','');
    // Native close already restores focus on many browsers. Do not steal it from a newer action.
    if(target?.isConnected && (!active || active===document.body || active===opener || caseDialog.contains(active)))
      target.focus(target===question?{}:{preventScroll:true});
  });
  mapZoom.addEventListener('click',()=>setMapZoom(mapZoom.getAttribute('aria-pressed')!=='true'));
  questionJump.addEventListener('click',()=>{
    if(!mayWriteQuestion())return;
    focusQuestion=true;caseDialog.close();
  });
  function feedbackFor(k,right,guess){
    if(k==='test-cost'){
      const reason='Compared with similar women staying on lower-deductible plans, the higher-deductible group reached the diagnostic imaging benchmark '+testCostValue('imaging')+' months later, the biopsy benchmark '+testCostValue('biopsy')+' months later, and the early-stage diagnosis benchmark '+testCostValue('diagnosis')+' months later.';
      return right?'That matches the graph. '+reason+' Lowering what patients pay could remove one barrier to timely testing.'
        :guess==='accuracy'?'Not quite. The study compared how soon people received care, not which test was more accurate. Try again.'
        :'Not quite. The bars show extra months, not months saved. Try again.';
    }
    const values=exhibitValues[k],direction=directions[k];
    const from=number(values[0],1)+'%', to=number(values.at(-1),1)+'%';
    if(k==='diagnosis'){
      const reason='Early-stage diagnosis was less common in neighborhoods with persistent poverty ('+from+') than in other neighborhoods ('+to+'), a gap of '+number(Math.abs(values[0]-values.at(-1)),1)+' percentage points. This comparison does not tell us why.';
      return right?'That matches the graph. '+reason:'Not quite. Compare the two labeled percentages. '+reason+' Try again.';
    }
    const movement=direction==='rising'?'rises':direction==='falling'?'falls':'stays level';
    const reason='From the lowest to the highest income group shown, the percentage '+movement+' from '+from+' to '+to+'.'+
      (k==='mammogram'?' Women in higher-income families were more likely to have a recent mammogram, the test that can find breast cancer early. Compare with Exhibit E: cancer was found early less often in neighborhoods with persistent poverty.':'');
    return right?'That matches the graph. '+reason:'Not quite. Compare the first and last bars. '+reason+' Try again.';
  }
  function syncCasefile(){
    question.value=state.casework.questionDraft??state.casework.question;
    for(const k of lessonNotes){
      $('lesson1-'+k+'-observation').value=state.casework.notes[k];
      $('lesson1-'+k+'-save').disabled=true;
      $('lesson1-'+k+'-save').textContent=state.casework.notes[k]?'Observation saved':'Save observation';
    }
    for(const k of checkable){
      const id='income-'+k,fb=$(id+'-feedback'),correct=!!state.casework[k];
      $(id+'-answer').value=state.casework[k];$(id+'-answer').disabled=correct;$(id+'-check').disabled=true;
      fb.hidden=!correct;fb.textContent=correct?feedbackFor(k,true):'';
      if(correct)fb.dataset.result='correct';else delete fb.dataset.result;
    }
    updateFollowup();
  }
  for(const k of lessonNotes){
    const input=$('lesson1-'+k+'-observation'), button=$('lesson1-'+k+'-save');
    input.addEventListener('input',()=>{button.disabled=!input.value.trim()||input.value.trim()===state.casework.notes[k];});
    button.addEventListener('click',()=>{
      const note=str(input.value,500).trim();
      if(!note)return;
      state.casework.notes[k]=note;
      button.disabled=true;const saved=save();updateFollowup();render();
      text('case-live',(saved?'Observation saved. ':$('save').textContent+' ')+$('income-progress').textContent);
      button.textContent=saved?'Observation saved':'Observation kept in this tab';
    });
    input.addEventListener('input',()=>{button.textContent='Save observation';});
  }
  for(const id of allTabs)$(id+'-tab').addEventListener('click',event=>showExhibit(id,event.currentTarget));
  for(const b of all('[data-case-next]'))b.addEventListener('click',()=>{
    showExhibit(b.dataset.caseNext);
  });
  $('revise-question').addEventListener('click',()=>{casefile.open=true;updateFollowup();question.focus();});
  question.addEventListener('input',()=>{
    state.casework.questionDraft=str(question.value,500);resetEvidenceReview();save();updateFollowup();renderCompletion();
  });
  $('restore-question').addEventListener('click',()=>{
    state.casework.questionDraft=null;question.value=state.casework.question;save();updateFollowup();renderCompletion();question.focus();
  });
  followup.addEventListener('submit',event=>{
    event.preventDefault();
    if(!mayWriteQuestion()||!question.value.trim())return;
    const next=question.value.trim();
    if(next!==state.casework.question){
      state.completed=false;resetEvidenceReview();
      const suggested=suggestedDataset(next);
      if(suggested){
        state.view=suggested.view;
        if(suggested.view==='michigan')state.settings.michigan.x=suggested.x;
        if(suggested.view==='poverty')state.socio=suggested.x;
      }
    }
    state.casework.question=next;state.casework.questionDraft=null;state.casework.opened=true;
    casefile.open=false;goto('explore');
  });
  for(const k of checkable){
    const id='income-'+k, answer=$(id+'-answer'), check=$(id+'-check'), feedback=$(id+'-feedback');
    answer.addEventListener('change',()=>{
      feedback.hidden=true;feedback.textContent='';check.disabled=!answer.value||!directions[k];
      if(state.casework[k]){state.casework[k]='';save();}
      updateFollowup();
    });
    check.addEventListener('click',()=>{
      if(!answer.value||!directions[k])return;
      const right=answer.value===directions[k];
      let saved=true;
      if(right){state.casework[k]=directions[k];answer.disabled=true;check.disabled=true;saved=save();}
      feedback.textContent=feedbackFor(k,right,answer.value)+(saved?'':' '+$('save').textContent);
      feedback.dataset.result=right?'correct':'retry';feedback.hidden=false;
      updateFollowup();render();
      text('case-live',feedback.textContent+' '+$('income-progress').textContent);
    });
  }
  syncCasefile();
  const hash=location.hash.slice(1);
  if(hash==='cr-income-cards'||(state.prediction.locked&&!caseReady(state)))casefile.open=true;
  const exhibitHash=hash==='cr-income-screening'?'income-diagnosis':['cr-income-race-stage','cr-income-rural-stage'].includes(hash)?'income-test-cost':hash.startsWith('cr-')?hash.slice(3):'';
  if(allTabs.includes(exhibitHash)){casefile.open=true;showExhibit(exhibitHash);}
  if(steps.includes(hash)&&available(hash))state.step=hash;
  if(blocked)text('save','Browser storage is unavailable. Download your work before leaving.');
  if(invalid)text('save','A previous record was preserved. Download this investigation before leaving.');
  syncIdentity();render();
  function submissionReport() {
    const cases = caseMarks(state).filter(Boolean).length;
    const missing = [];
    if (!state.prediction.locked) missing.push('Save your prediction.');
    if (cases < 6) missing.push('Complete the remaining ' + (6 - cases) + ' evidence exhibit(s).');
    if (!state.casework.opened) missing.push('Save your follow-up investigation question.');
    if (!qualifyingPins().length) missing.push('Pin at least one comparison with two reported values.');
    if (L.hasPendingQuestion(state.casework) && state.casework.opened) missing.push('Save the revised question or restore the original.');
    if (!state.claim.trim()) missing.push('Write your claim.');
    else if (hasBlank(state.claim)) missing.push('Fill in the blanks (___) in your claim.');
    if (!state.limits.trim()) missing.push('Write a limitation or suggest further evidence.');
    else if (hasBlank(state.limits)) missing.push('Fill in the blanks (___) in your limit.');
    if (canFinish() && !isComplete()) missing.push('Check your pinned evidence and select Finish investigation.');
    const person = displayIdentity();
    const answer = (prompt, x) => ({type:'answer',prompt,value:x || ''});
    const notes = ['A · Diagnoses', 'B · Deaths', 'C · Map'];
    const pins = state.evidence.flatMap(pin => {
      const pair = L.comparison(D, pin);
      if (!pair) return [];
      const period = pin.view === 'poverty' ? 'Cancer 2019–2023; Census 2023' : D[pin.view].period;
      const format = row => [row.name, formatPair(row, pin.measure, pin.view)];
      return [{type:'table',title:spec[pin.view].title + ' (' + period + ')',columns:['Group or location',labels[pin.measure]],
        rows:[format(pair.a), format(pair.b)]}, {type:'text',text:evidenceText(pin)}];
    });
    const sections = [
      {title:'Prediction and follow-up question',items:[
        answer('My prediction',predictions[state.prediction.choice]), answer('My reason',state.prediction.reason),
        ...(state.casework.opened ? [answer('My saved follow-up question',state.casework.question)] : []),
        ...(L.hasPendingQuestion(state.casework) ? [answer('Question draft · not submitted',state.casework.questionDraft || '(blank)')] : [])
      ]},
      {title:'Exhibits and pinned comparisons',items:[
        ...lessonNotes.map((k,i) => answer('Exhibit ' + notes[i] + ' observation',state.casework.notes[k])),
        ...checkedCaseNotes().flatMap(note=>[
          answer('Exhibit '+note.letter+' · '+note.title+' · My checked answer',note.answer),
          ...(note.letter==='F'?[]:[{type:'table',title:'Exhibit '+note.letter+' · Chart evidence',columns:['Group','Published value'],rows:note.rows}]),
          {type:'text',text:note.source}
        ]),
        ...(state.casework['test-cost'] ? [{type:'table',title:'Exhibit F: diagnostic delays in a published comparison',columns:['Benchmark','Estimated additional months'],
          rows:testCostRows.map(row => [row.label,row.value])},
          {type:'text',text:'Higher-poverty U.S. neighborhoods, 2004–2014. Higher-deductible plans versus matched lower-deductible plans. Source: ' + $('test-cost-source').href}] : []),
        ...pins
      ]},
      ...(trendClues().some(solved)?[{title:'Trends I found',items:trendClues().filter(solved).map(c=>answer(c.q,c.found))}]:[]),
      {title:'My explanation',items:[answer('Claim',state.claim),answer('Limitations or evidence I still need',state.limits)]}
    ];
    if (state.evidence.some(p => p.view === 'michigan') && Object.keys(designItems).some(k => state.design[k].trim())) {
      sections.push({title:'Classroom ultrasound prototype',items:[
        {type:'text',text:'Classroom phantom testing only. These records do not validate a diagnostic test or describe patients.'},
        ...Object.entries(designItems).filter(([k]) => state.design[k].trim()).map(([k,label]) => answer(label,state.design[k]))
      ]});
    }
    sections.push({title:'Sources and limits',items:[
      {type:'text',text:'Published population statistics show patterns, not individual risk, a diagnosis, or proof of what caused a difference. Screening, diagnosis, and deaths are separate measures.'},
      ...[D.types.source,D.states.source,D.poverty.source,D.poverty.incomeSource.source,D.race.incidence.url,D.race.mortality.url,
        ...(state.evidence.some(p => p.view === 'stage') ? [D.stage.source] : []),
        ...(state.evidence.some(p => p.view === 'michigan') ? Object.values(D.michigan.sources) : [])].map(text => ({type:'text',text}))
    ]});
    return {title:'Cancer Rates Data Dive',unit:'OpenSciEd Biology B.3',source:'OpenSciEd lesson evidence and published population data. Prototype results, if entered, are classroom observations.',
      status:invalid || blocked || !saveSession?.check(KEY).ok ? 'recovery' : isComplete() ? 'final' : 'draft',missing,
      student:person.name || person.period ? person : null,keyResults:[
        {label:'Evidence exhibits completed',value:cases + ' of 6'},
        {label:'Comparisons with reported values',value:qualifyingPins().length},
        {label:'Trend detective trends found',value:trendClues().filter(solved).length + ' of ' + trendClues().length}
      ],sections};
  }

  window.OpenSciEdSubmission?.mount({target:'#ose-submission-report',collect:submissionReport,printInNewTab:true});
})();
