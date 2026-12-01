/* Pure sorting, ranking and scatterplot fit for Cancer Rates Data Dive. */
(function(root){
  'use strict';
  const finite=Number.isFinite;
  const norm=s=>String(s??'').toLocaleLowerCase('en-US').trim();
  function sortRows(rows,key,dir='desc',query=''){
    const q=norm(query), sign=dir==='asc'?1:-1;
    return rows.filter(r=>!q||(norm(r.name)+' '+norm(r.id)).includes(q)).sort((a,b)=>{
      const name=a.name.localeCompare(b.name,'en-US');
      if(key==='name')return sign*name;
      const an=finite(a[key]),bn=finite(b[key]);
      if(an!==bn)return an?-1:1; // Missing stays last in either direction.
      return (an?sign*(a[key]-b[key]):0)||name;
    });
  }
  function rankRows(rows,key){
    const result={};
    let last,rank=0;
    sortRows(rows,key).filter(r=>finite(r[key])).forEach((r,i)=>{
      if(r[key]!==last)rank=i+1; // Equal rates share rank at reported precision.
      result[r.id]=rank;
      last=r[key];
    });
    return result;
  }
  function fitLine(rows,xKey='poverty',yKey='incidence'){
    const pairs=rows.filter(r=>finite(r[xKey])&&finite(r[yKey]));
    if(pairs.length<3)return null;
    const n=pairs.length, x=pairs.reduce((s,r)=>s+r[xKey],0)/n,y=pairs.reduce((s,r)=>s+r[yKey],0)/n;
    const numerator=pairs.reduce((s,r)=>s+(r[xKey]-x)*(r[yKey]-y),0);
    const denominator=pairs.reduce((s,r)=>s+(r[xKey]-x)**2,0);
    if(denominator<=Number.EPSILON)return null;
    const slope=numerator/denominator;
    return {slope,intercept:y-slope*x,n,min:Math.min(...pairs.map(r=>r[xKey])),max:Math.max(...pairs.map(r=>r[xKey]))};
  }
  function comparison(dataset,pin){
    if(!pin||!Object.hasOwn(dataset,pin.view))return null;
    const rows=dataset[pin.view].rows;
    const other={types:'mortality',states:'count',poverty:'poverty',race:'mortality'}[pin.view];
    const measures=pin.view==='stage'?['early-share','diagnosed']:pin.view==='michigan'?['late-rate','late-share','screening','incidence','income']:['incidence',other,...(pin.view==='poverty'?['income']:[])];
    if(!measures.includes(pin.measure))return null;
    const a=rows.find(r=>r.id===pin.a),b=rows.find(r=>r.id===pin.b);
    if(!a||!b||a.id===b.id)return null;
    return {a,b,difference:finite(a[pin.measure])&&finite(b[pin.measure])?Math.round(Math.abs(a[pin.measure]-b[pin.measure])*10)/10:null};
  }
  const isNumericComparison = pair => Number.isFinite(pair?.difference);
  function hasPendingQuestion(casework) {
    return typeof casework?.questionDraft === 'string' &&
      casework.questionDraft.trim() !== String(casework.question || '').trim();
  }
  // Fixed exhibits use ordered income groups. Judge the plotted pattern, not a student’s wording.
  function exhibitTrend(values){
    if(!Array.isArray(values)||values.length<2||!values.every(finite))return null;
    const first=values[0], last=values.at(-1);
    if(values.every(v=>v===first))return 'flat';
    if(last>first&&values.every((v,i)=>i===0||v>=values[i-1]))return 'rising';
    if(last<first&&values.every((v,i)=>i===0||v<=values[i-1]))return 'falling';
    return null;
  }

  // Pearson r for two keys across rows with both values; null when it cannot be computed.
  function pearson(rows,xKey,yKey){
    const p=rows.filter(r=>finite(r[xKey])&&finite(r[yKey])), n=p.length;
    if(n<5)return null;
    const mx=p.reduce((a,r)=>a+r[xKey],0)/n, my=p.reduce((a,r)=>a+r[yKey],0)/n;
    let sxy=0,sxx=0,syy=0;for(const r of p){const dx=r[xKey]-mx,dy=r[yKey]-my;sxy+=dx*dy;sxx+=dx*dx;syy+=dy*dy;}
    return sxx&&syy?{r:sxy/Math.sqrt(sxx*syy),n}:null;
  }
  // Trend detective: guided questions that lead students to the main pattern in each view.
  // Every answer and every number in the feedback is computed from the dataset, so the hints
  // cannot disagree with the chart. A clue whose pattern is missing from the data is left out.
  function trendClues(D){
    const fmt=(v,d=1)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
    const signed=v=>(v<0?'−':'')+fmt(Math.abs(v),2);
    const top=(rows,k)=>sortRows(rows.filter(r=>finite(r[k])),k);
    const pop=r=>r.group==='female'?'women':r.group==='male'?'men':'people';
    const opt=(id,text)=>({id,text});
    const uniq=list=>list.filter((x,i)=>x&&list.findIndex(y=>y.id===x.id)===i);
    const trendOpts=[opt('up','It tends to go up'),opt('flat','Little or no pattern'),opt('down','It tends to go down')];
    const trendAnswer=r=>Math.abs(r)<0.2?'flat':r>0?'up':'down';
    // y is singular ("diagnosis rate"); r is from −1 to 1, and |r| < 0.2 is described as no clear pattern.
    const trendSay=(r,x,y,where)=>Math.abs(r)<0.2?`Little or no pattern (r = ${signed(r)}). As ${x} goes up, the ${y} does not clearly rise or fall. High and low ${y}s appear all across the chart.`:
      `${Math.abs(r)<0.4?'A weak':Math.abs(r)<0.7?'A moderate':'A strong'} pattern (r = ${signed(r)}): ${where} with higher ${x} tend to have ${r>0?'higher':'lower'} ${y}s.${Math.abs(r)<0.7?` Many ${where} do not follow it.`:''} A pattern does not show a cause.`;
    const out=[];
    // Cancer types: the highest diagnosis rate shown is not the highest death rate shown.
    // Diagnosis and death rates are separate population rates (different years' patients, sex-specific denominators
    // for some cancers), so the wording never treats deaths as a share of the people diagnosed.
    {
      const rows=D.types.rows, inc=top(rows,'incidence'), mort=top(rows,'mortality'), both=rows.filter(r=>finite(r.incidence)&&finite(r.mortality));
      const mi=inc[0], md=mort[0];
      const per=r=>'per 100,000 '+pop(r);
      const plain={breast:'breast cancer',prostate:'prostate cancer',lung:'lung cancer',colorectal:'colorectal cancer',pancreas:'pancreatic cancer'};
      const called=r=>plain[r.id]||r.name.toLowerCase()+' cancer';
      if(mi&&md&&inc.length>2){
        out.push({id:'types-most',view:'types',q:'Which cancer has the highest diagnosis rate shown?',show:{measure:'incidence',a:mi.id,b:inc[1].id},
          hint:'Look at the solid bars. Which one is longest?',
          options:uniq([inc[0],inc[1],inc[2]].map(r=>opt(r.id,r.name))).sort((a,b)=>a.text.localeCompare(b.text)),answer:mi.id,
          found:`${mi.name}: ${fmt(mi.incidence)} new diagnoses ${per(mi)}, the highest diagnosis rate shown. Next question: does it also have the highest death rate?`});
      }
      if(mi&&md&&md.id!==mi.id){
        out.push({id:'types-deadliest',view:'types',q:'Does the cancer with the highest diagnosis rate also have the highest death rate?',show:{measure:'mortality',a:mi.id,b:md.id},
          hint:'Sort by death rate. Compare the striped bars for A and B.',
          options:[opt('same','Yes, it also has the highest death rate'),opt('different','No, a different cancer has the highest death rate')],answer:'different',
          found:`No. ${md.name} has the highest death rate shown: ${fmt(md.mortality)} deaths ${per(md)}. ${mi.name} has the highest diagnosis rate (${fmt(mi.incidence)} ${per(mi)}; ${md.name}: ${fmt(md.incidence)} ${per(md)}). A high diagnosis rate does not mean a high death rate.`});
      }
      const ratio=r=>r.mortality/r.incidence, close=[...both].sort((a,b)=>ratio(b)-ratio(a));
      if(close.length>2&&mi){
        const c=close[0];
        const choices=uniq([c,mi,close.find(r=>r.id!==c.id&&r.id!==mi.id&&inc.indexOf(r)<4)].filter(Boolean).map(r=>opt(r.id,r.name))).sort((a,b)=>a.text.localeCompare(b.text));
        out.push({id:'types-gap',view:'types',q:'For which cancer is the death bar closest in length to the diagnosis bar?',show:{measure:'incidence',a:mi.id,b:c.id},
          hint:'For each cancer, compare its striped bar (death rate) with its solid bar (diagnosis rate).',options:choices,answer:c.id,
          found:`${c.name}. The chart shows ${fmt(c.incidence)} new ${called(c)} diagnoses and ${fmt(c.mortality)} ${called(c)} deaths ${per(c)}. Those are separate population rates. To find out how long people lived after diagnosis, we’d need follow-up data.`});
      }
    }
    // States: rates differ by place; counts mostly track population.
    {
      const rows=D.states.rows, rate=top(rows,'incidence'), us=D.states.national?.incidence, hi=rate[0], lo=rate.at(-1), big=top(rows,'count')[0];
      if(hi&&lo&&finite(us)){
        out.push({id:'states-highest',view:'states',q:'Which state has the highest cancer diagnosis rate?',show:{measure:'incidence',a:hi.id,b:lo.id},
          hint:'The chart is sorted from highest to lowest. Read the top bar.',
          options:uniq([hi,big,lo].map(r=>opt(r.id,r.name))).sort((a,b)=>a.text.localeCompare(b.text)),answer:hi.id,
          found:`${hi.name}: ${fmt(hi.incidence)} new diagnoses per 100,000 people, about ${Math.round((hi.incidence/us-1)*100)}% above the U.S. rate (${fmt(us)}). ${lo.name} is lowest at ${fmt(lo.incidence)}.`});
        const times=Math.round(hi.incidence/lo.incidence*10)/10;
        const choices=[opt('1.0','About the same'),opt(fmt(times),`About ${fmt(times)} times as high`),opt('3.0','About 3 times as high')].filter((o,i,a)=>a.findIndex(x=>x.id===o.id)===i);
        out.push({id:'states-spread',view:'states',q:`How does the highest state’s rate compare with the lowest state’s rate?`,show:{measure:'incidence',a:hi.id,b:lo.id},
          hint:'Divide the top rate by the bottom rate. The Compare A and B card shows both numbers.',options:choices,answer:fmt(times),
          found:`${hi.name} (${fmt(hi.incidence)}) is about ${fmt(times)} times ${lo.name} (${fmt(lo.incidence)}). People in some states are diagnosed with cancer more often than in others. What could explain that?`});
      }
      if(big&&finite(us)){
        out.push({id:'states-count',view:'states',q:'Now graph “Avg. annual diagnoses.” Does the state with the most diagnoses also have a high diagnosis rate?',show:{measure:'count',a:big.id,b:hi?.id},
          hint:'Find the state with the most diagnoses, then switch back to “Diagnosis rate” and find it again.',
          options:[opt('high','Yes, its rate is above the U.S. rate'),opt('low','No, its rate is at or below the U.S. rate')],answer:big.incidence>us?'high':'low',
          found:`${big.name} has the most diagnoses (${fmt(big.count,0)} a year) because it has the most people. Its rate, ${fmt(big.incidence)} per 100,000, is ${big.incidence>us?'above':'below'} the U.S. rate (${fmt(us)}). To compare places fairly, use rates, not counts.`});
      }
    }
    // Poverty and income: weak or no state-level pattern; poverty alone does not explain diagnosis rates.
    {
      const rows=D.poverty.rows, us=D.states.national?.incidence, pr=pearson(rows,'poverty','incidence'), ir=pearson(rows,'income','incidence');
      if(pr)out.push({id:'poverty-trend',view:'poverty',q:'As a state’s poverty rate goes up, what happens to its cancer diagnosis rate?',show:{socio:'poverty',trend:true},
        hint:'Turn on the trend line. Read the dots from left (less poverty) to right (more poverty).',options:trendOpts,answer:trendAnswer(pr.r),
        found:trendSay(pr.r,'poverty','diagnosis rate','states')});
      const poor=sortRows(rows.filter(r=>finite(r.poverty)&&finite(r.incidence)),'poverty').slice(0,5);
      if(poor.length===5&&finite(us)){
        const hiP=top(poor,'incidence')[0], loP=top(poor,'incidence').at(-1), above=poor.filter(r=>r.incidence>us).length;
        const ans=above===5?'all-high':above===0?'all-low':'mixed';
        out.push({id:'poverty-misfits',view:'poverty',q:'Look at the five states with the most poverty (farthest right). Do they all have high diagnosis rates?',show:{socio:'poverty',trend:true,a:hiP.id,b:loP.id},
          hint:'Find the dots farthest to the right. Are they all near the top?',
          options:[opt('all-high','Yes, all five are above the U.S. rate'),opt('mixed','No, some are high and some are low'),opt('all-low','All five are below the U.S. rate')],answer:ans,
          found:`${ans==='mixed'?'No. ':''}${hiP.name} (${fmt(hiP.poverty)}% poverty) has a diagnosis rate of ${fmt(hiP.incidence)}, but ${loP.name} (${fmt(loP.poverty)}% poverty) has ${fmt(loP.incidence)}. Poverty alone does not explain diagnosis rates. Diagnosis rates also depend on who gets tested and when. Exhibits D–F show how cost and access affect that.`});
      }
      if(ir)out.push({id:'income-trend',view:'poverty',q:'Switch to “Median household income.” As income goes up, what happens to the diagnosis rate?',show:{socio:'income',trend:true},
        hint:'Choose “Median household income” in the Scatterplot x-axis menu, and turn on the trend line.',options:trendOpts,answer:trendAnswer(ir.r),
        found:trendSay(ir.r,'income','diagnosis rate','states')});
    }
    // Race and ethnicity: a group diagnosed less often can still die more often.
    {
      const rows=D.race.rows.filter(r=>finite(r.incidence)&&finite(r.mortality));
      let best=null;
      for(const x of rows)for(const y of rows)if(x.incidence>y.incidence&&x.mortality<y.mortality){const gap=y.mortality-x.mortality;if(!best||gap>best.gap)best={x,y,gap};}
      if(best){
        const {x,y}=best, short=r=>r.name.replace(/\s*\(.*\)\s*$/,'');
        out.push({id:'race-diagnosed',view:'race',q:`Compare ${short(x)} and ${short(y)} Americans. Which group is diagnosed with cancer more often?`,show:{measure:'incidence',a:x.id,b:y.id},
          hint:'Compare the solid bars for A and B.',options:[opt(x.id,short(x)),opt(y.id,short(y))].sort((a,b)=>a.text.localeCompare(b.text)),answer:x.id,
          found:`${short(x)}: ${fmt(x.incidence)} vs. ${short(y)}: ${fmt(y.incidence)} new diagnoses per 100,000. ${short(x)} Americans are diagnosed slightly more often. Next: which group dies of cancer more often?`});
        out.push({id:'race-deaths',view:'race',q:`Now compare death rates. Which group dies of cancer more often: ${short(x)} or ${short(y)} Americans?`,show:{measure:'mortality',a:x.id,b:y.id},
          hint:'Compare the striped bars for A and B.',options:[opt(x.id,short(x)),opt(y.id,short(y))].sort((a,b)=>a.text.localeCompare(b.text)),answer:y.id,
          found:`${short(y)}: ${fmt(y.mortality)} vs. ${short(x)}: ${fmt(x.mortality)} deaths per 100,000. ${short(y)} Americans are diagnosed a little less often but die of cancer more often. Researchers link gaps like this to when cancer is found and to access to care. These groups are reporting categories, not biological ones.`});
      }
    }
    // Michigan counties: no clear county-level pattern is itself a finding.
    {
      const rows=D.michigan.rows, sr=pearson(rows,'screening','late-rate');
      if(sr)out.push({id:'mi-screening',view:'michigan',q:'Do counties where more women get mammograms have fewer breast cancers found late?',show:{measure:'late-rate',x:'screening',trend:true},
        hint:'Graph “Late-stage rate” with mammography use across the bottom, and turn on the trend line.',
        options:[opt('down','Yes, more mammograms go with fewer late cancers'),opt('flat','No clear pattern'),opt('up','More mammograms go with more late cancers')],answer:trendAnswer(sr.r),
        found:Math.abs(sr.r)<0.2?`No clear pattern (r = ${signed(sr.r)}). That is a real result. Many counties have only a few cases a year, so their rates jump around. County totals cannot show whether screening helps each person. Studies that follow patients over time can.`:trendSay(sr.r,'mammography use','late-stage rate','counties')});
      // County types (NCHS 2023): compare the middle (median) county of each type.
      const med=(k,g)=>{const v=rows.filter(r=>r.region===g&&finite(r[k])).map(r=>r[k]).sort((p,q)=>p-q);return v.length?(v[(v.length-1)>>1]+v[v.length>>1])/2:null;};
      const types=['Urban','Suburban','Rural'], shape={Urban:'circles',Suburban:'triangles',Rural:'squares'};
      const inc=Object.fromEntries(types.map(g=>[g,med('income',g)])), scr=Object.fromEntries(types.map(g=>[g,med('screening',g)]));
      const usd=v=>'$'+fmt(v,0);
      if(types.every(g=>finite(inc[g]))){
        const rich=types.reduce((p,q)=>inc[q]>inc[p]?q:p);
        out.push({id:'mi-income',view:'michigan',q:'Which type of county has the highest typical household income?',show:{measure:'late-rate',x:'income'},
          hint:'Income runs across the bottom. Where do most circles (urban), triangles (suburban) and squares (rural) sit from left to right? The County type menu can show one type at a time.',
          options:types.map(g=>opt(g.toLowerCase(),g+' ('+shape[g]+')')),answer:rich.toLowerCase(),
          found:`${rich} counties. In the middle county of each type, household income is ${usd(inc.Suburban)} (suburban), ${usd(inc.Urban)} (urban) and ${usd(inc.Rural)} (rural).`});
      }
      if(types.every(g=>finite(scr[g]))){
        const lo=types.reduce((p,q)=>scr[q]<scr[p]?q:p), hi=types.reduce((p,q)=>scr[q]>scr[p]?q:p), spread=scr[hi]-scr[lo];
        const ans=spread<3?'same':lo==='Rural'?'rural-low':'other';
        out.push({id:'mi-screen-types',view:'michigan',q:'Income differs by county type. Does mammography use differ much too?',show:{measure:'late-rate',x:'screening'},
          hint:'Mammography use runs across the bottom. Show one county type at a time with the County type menu and compare where the marks sit.',
          options:[opt('rural-low','Yes, rural counties are clearly lower'),opt('same','No, it is about the same in all three'),opt('other','Yes, but rural counties are not the lowest')],answer:ans,
          found:`${ans==='same'?'About the same. ':''}In the middle county of each type, ${fmt(scr.Urban)}% (urban), ${fmt(scr.Suburban)}% (suburban) and ${fmt(scr.Rural)}% (rural) of women ages 50–74 had a recent mammogram.${ans==='same'?' Income differs a lot between county types, but these county averages are close. That does not mean income does not matter for people. The next question looks at why.':''}`});
      }
      // Person-level vs place-level evidence. Exhibit G (people grouped by family income) shows screening rising with income;
      // county averages barely do. Ask why, so students learn what averaging whole places can hide instead of
      // concluding that income does not matter.
      const ir=pearson(rows,'income','screening');
      if(ir&&Math.abs(ir.r)<0.4)out.push({id:'mi-levels',view:'michigan',q:'Exhibit G compared women grouped by family income: screening rose as income went up. Why might the Michigan county chart barely show that?',
        show:{measure:'screening',x:'income'},
        hint:'Think about who is inside one county’s average. Is every household in a county at the same income?',
        options:[opt('averages','Each county average mixes richer and poorer households, so a difference between people can fade'),opt('no-link','Income does not affect who gets screened'),opt('wrong','Exhibit G must be wrong because the county data disagree')],answer:'averages',
        found:`Each mark is an average for a whole county, which mixes richer and poorer households. In these counties, income and mammography use barely move together (r = ${signed(ir.r)}), even though Exhibit G shows screening rising steadily with family income. County screening numbers are also model estimates, and many counties have few cases, which hides differences further. To see a pattern among people, compare people grouped by income, as Exhibits D–G do. The two kinds of data answer different questions; neither one cancels the other.`});
    }
    // Stage at diagnosis: early detection differs by neighborhood.
    {
      const [a,b]=['persistent','other'].map(id=>D.stage.rows.find(r=>r.id===id));
      if(a&&b&&finite(a['early-share'])&&finite(b['early-share'])){
        const more=a['early-share']>b['early-share']?a:b, less=more===a?b:a, gap=Math.round(more['early-share']-less['early-share']);
        out.push({id:'stage-gap',view:'stage',q:'In which group was cancer found at an early stage more often?',show:{measure:'early-share',a:a.id,b:b.id},
          hint:'Compare the two bars. Early stage means the cancer had not spread far.',options:[opt(a.id,a.name),opt(b.id,b.name)],answer:more.id,
          found:`${more.name}: ${fmt(more['early-share'])}% vs. ${less.name}: ${fmt(less['early-share'])}%. That is about ${gap} more people out of every 100 whose cancer was found early. Cancer found early is usually easier to treat.`});
      }
    }
    return out;
  }
  const api={sortRows,rankRows,fitLine,comparison,isNumericComparison,hasPendingQuestion,exhibitTrend,pearson,trendClues};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.CancerRatesLogic=api;
})(typeof globalThis==='object'?globalThis:this);
