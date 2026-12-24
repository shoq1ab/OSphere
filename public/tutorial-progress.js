/* OSphere's guided Developer Mode checklist. This stores only progress flags in the current browser. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const steps = [...document.querySelectorAll('#apphub details.guide-step-card[data-progress-step]')];
  const subtasks = [...document.querySelectorAll('[data-tv-ready]')];
  const chooser = $('hub-setup-tv');
  const pairingCards=[...document.querySelectorAll('#apphub .pairing-step')];
  if(pairingCards.length===6){
    const pairingPanel=pairingCards[0].parentNode;
    const nav=document.createElement('div');nav.className='tv-mini-nav';nav.setAttribute('aria-label','Developer connection walkthrough');
    const count=document.createElement('strong');const controls=document.createElement('div');controls.className='actions';
    const back=document.createElement('button'),next=document.createElement('button');
    for(const button of [back,next]){button.type='button';button.className='button';}
    next.classList.add('primary');controls.append(back,next);nav.append(count,controls);
    pairingPanel.insertBefore(nav,pairingCards[0]);
    let page=0;
    function showPairingPage(i){page=Math.max(0,Math.min(5,i));pairingCards.forEach((card,n)=>{card.hidden=n!==page;});
      count.textContent=`Connection task ${page+1} of 6`;back.textContent='← Previous';back.disabled=page===0;next.textContent=page===5?'Finished ✓':'Next →';}
    back.addEventListener('click',()=>showPairingPage(page-1));
    next.addEventListener('click',()=>{if(page===5){const nextStep=steps[3];nextStep.open=true;steps[2].open=false;nextStep.scrollIntoView({behavior:'smooth',block:'start'});}else showPairingPage(page+1);});
    showPairingPage(0);
  }

  // One preparation task at a time, to avoid a very long first-run page.
  const readyCards = [...document.querySelectorAll('#apphub .tv-ready-step')];
  let readyPage = 0;
  function showReadyPage(i){
    readyPage=Math.max(0,Math.min(readyCards.length-1,i));
    readyCards.forEach((card,n)=>{card.hidden=n!==readyPage;});
    const count=$('tv-mini-count');if(count)count.textContent=`Step ${readyPage+1} of ${readyCards.length}`;
    const back=$('tv-mini-back'),next=$('tv-mini-next');
    if(back)back.disabled=readyPage===0;
    if(next)next.textContent=readyPage===readyCards.length-1?'Finish TV preparation':'Next →';
  }
  if(readyCards.length===6){
    $('tv-mini-back')?.addEventListener('click',()=>showReadyPage(readyPage-1));
    $('tv-mini-next')?.addEventListener('click',()=>{
      if(readyPage===5){const nextStep=steps[1];nextStep.open=true;steps[0].open=false;nextStep.scrollIntoView({behavior:'smooth',block:'start'});}
      else showReadyPage(readyPage+1);
    });
    showReadyPage(0);
  }

  if (steps.length !== 4 || subtasks.length !== 6 || !chooser) return;

  const prefix = 'osphere:developer-setup:v1:';
  let scope = '';
  let state = {complete:[false,false,false,false],tvReady:[false,false,false,false,false,false],active:0};
  let storageAvailable = true;
  const blank = () => ({complete:[false,false,false,false],tvReady:[false,false,false,false,false,false],active:0});
  const keyFor = () => prefix + (chooser.value || 'before-tv-selected');
  function load() {
    scope = keyFor();
    try {
      const raw = window.localStorage.getItem(scope);
      const saved = raw ? JSON.parse(raw) : {};
      state = blank();
      if(Array.isArray(saved.complete)) state.complete = state.complete.map((_,i)=>saved.complete[i]===true);
      if(Array.isArray(saved.tvReady)) state.tvReady = state.tvReady.map((_,i)=>saved.tvReady[i]===true);
      if(Number.isInteger(saved.active) && saved.active>=0 && saved.active<4) state.active=saved.active;
    } catch {storageAvailable = false; state = blank(); }
    const earliest=state.tvReady.findIndex(v=>!v);showReadyPage(earliest===-1?5:earliest);
    draw();
  }
  function save() {
    try {window.localStorage.setItem(scope,JSON.stringify(state));storageAvailable = true;}
    catch {storageAvailable = false;}
    draw();
  }
  function draw() {
    if (state.tvReady.every(Boolean)) state.complete[0] = true;
    else state.complete[0] = false;
    const completeCount = state.complete.filter(Boolean).length;
    $('tutorial-progress-count').textContent = `${completeCount} of 4`;
    $('tutorial-progress-bar').setAttribute('aria-valuenow',String(completeCount));
    $('tutorial-progress-fill').style.width = `${completeCount*25}%`;
    subtasks.forEach((node,i)=>{node.checked=state.tvReady[i];});
    steps.forEach((card,i)=>{
      const done=state.complete[i];
      card.classList.toggle('tutorial-completed',done);
      const status=$(`tutorial-step-${i}-state`);
      status.textContent=done?'✓ Completed':'Not finished';
      const btn=card.querySelector('.tutorial-step-done');
      if (i===0) {btn.disabled=!state.tvReady.every(Boolean); btn.textContent='Completed automatically';}
      else {btn.disabled=false;btn.textContent=done?'Mark as not finished':'Mark step complete';}
    });
    const incomplete=state.complete.findIndex(v=>!v);
    $('tutorial-resume').textContent=completeCount===4?'Review completed setup':completeCount===0?'Start setup':'Continue setup';
    $('tutorial-progress-feedback').textContent=storageAvailable
      ? `${completeCount===4?'All four steps marked complete. ':''}Saved for ${chooser.selectedOptions[0]?.textContent?.trim() || 'your first TV'} in this browser. This is a manual checklist, not a live TV verification.`
      : 'Browser storage is unavailable: progress will not persist after a refresh. Check your browser privacy settings.';
  }
  function openStep(i) {
    state.active=i; save();
    steps.forEach((card,n)=>{card.open=n===i;});
    steps[i].scrollIntoView({behavior:'smooth',block:'start'});
  }
  subtasks.forEach((checkbox,i)=>checkbox.addEventListener('change',()=>{
    state.tvReady[i]=checkbox.checked;
    if(!checkbox.checked) state.complete[0]=false;
    save();
  }));
  steps.forEach((card,i)=>{
    card.addEventListener('toggle',()=>{if(card.open){state.active=i;save();}});
    card.querySelector('.tutorial-step-done').addEventListener('click',()=>{
      if(i===0)return;
      state.complete[i]=!state.complete[i];save();
    });
    card.querySelector('.tutorial-next').addEventListener('click',()=>openStep(i===3?0:i+1));
  });
  $('tutorial-resume').addEventListener('click',()=>{
    const next=state.complete.findIndex(v=>!v);
    openStep(next===-1?state.active:next);
  });
  $('tutorial-reset').addEventListener('click',()=>{
    if(!window.confirm('Start over with this TV’s Developer Mode checklist? This only clears saved checklist progress; it will not change your TV or remove applications.'))return;
    state=blank();save();openStep(0);
  });
  chooser.addEventListener('change',()=>{load();});
  // Existing App Hub fills the TV list asynchronously. Refresh only when its options change.
  const observer = new MutationObserver(()=>{const next=keyFor();if(next!==scope)load();});
  observer.observe(chooser,{childList:true});
  load();
})();
