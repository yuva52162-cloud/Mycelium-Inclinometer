(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const $ = id => document.getElementById(id);
  const groveImage = new Image();
  groveImage.src = 'assets/grove-background.png';

  const levels = [
    {name:'Root Entrance', target:4, time:55, danger:0.12, speed:1.0},
    {name:'Amber Threads', target:5, time:58, danger:0.20, speed:1.1},
    {name:'Moss Switchback', target:6, time:62, danger:0.28, speed:1.2},
    {name:'Spore Hollow', target:6, time:60, danger:0.38, speed:1.35},
    {name:'The Split Vein', target:7, time:65, danger:0.45, speed:1.45},
    {name:'Deep Canopy', target:8, time:68, danger:0.54, speed:1.6},
    {name:'Heart of the Grove', target:9, time:75, danger:0.62, speed:1.75}
  ];

  let level=0, score=0, stability=100, left=0, right=0, angle=0, bob=0, bobVel=0;
  let timeLeft=55, pods=[], spores=[], particles=[], running=false, paused=false, ended=false;
  let last=0, spawnClock=0, soundOn=false, keys={}, messageTimer=0;

  const screens=['rulesScreen','menuScreen','howScreen','pauseScreen','endScreen'];
  function show(id){screens.forEach(s=>$(s).classList.toggle('hidden',s!==id));}
  function setStatus(t){$('statusText').textContent=t;}
  function resetLevel(){
    const cfg=levels[level]; left=0;right=0;angle=0;bob=0;bobVel=0;stability=100;
    timeLeft=cfg.time;pods=[];spores=[];particles=[];spawnClock=0;ended=false;paused=false;
    for(let i=0;i<3+Math.floor(level/2);i++) addSpore();
    updateHud();setStatus('NETWORK READY · BALANCE THE BEAM');
  }
  function start(){level=0;score=0;resetLevel();running=true;show('');last=performance.now();syncMobileControls();}
  function addSpore(){
    spores.push({x:150+Math.random()*660,y:330+Math.random()*95,r:9+Math.random()*8,phase:Math.random()*6});
  }
  function updateHud(){
    const cfg=levels[level];
    $('levelLabel').textContent=String(level+1).padStart(2,'0')+' / 07';
    $('scoreLabel').textContent=String(score).padStart(4,'0');
    $('stabilityLabel').textContent=Math.max(0,Math.round(stability))+'%';
    $('leftCount').textContent=left+' / '+cfg.target;
    $('rightCount').textContent=right+' / '+cfg.target;
    $('leftMeter').style.width=Math.min(100,left/cfg.target*100)+'%';
    $('rightMeter').style.width=Math.min(100,right/cfg.target*100)+'%';
  }
  function releasePod(){
    if(!running||paused||ended)return;
    if(pods.length>3)return;
    // A pod follows the lower side of the tilted living beam.
    const side=angle<0?-1:1;
    pods.push({x:W/2,y:300,vx:side*(2.2+Math.abs(angle)*3),vy:1.2,side,life:0});
    setStatus(side<0?'COIN ROUTED TO CHUTE A':'COIN ROUTED TO CHUTE B');
    if(soundOn) beep(440,0.06);
  }
  function beep(freq,duration){try{const AC=window.AudioContext||window.webkitAudioContext;const a=new AC();const o=a.createOscillator(),g=a.createGain();o.frequency.value=freq;g.gain.value=.035;o.connect(g);g.connect(a.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,a.currentTime+duration);o.stop(a.currentTime+duration);}catch(e){}}
  function finish(win){
    ended=true;running=false;syncMobileControls();show('endScreen');
    $('endEyebrow').textContent=win?'SECTOR COMPLETE':'NETWORK FAILURE';
    $('endTitle').textContent=win?(level===6?'Grove restored!':'Network stabilized'):'The network tipped';
    $('endMessage').textContent=win?`You balanced both chutes in ${levels[level].name}. Score: ${score}.`:'The plumb-bob lost its balance or the field timer expired. Reset the sector and try a steadier approach.';
    $('nextBtn').textContent=level===6?'PLAY AGAIN ↻':'NEXT SECTOR →';
    $('nextBtn').style.display=win?'inline-block':'none';
    $('retryBtn').textContent='RETRY SECTOR';
  }
  function update(dt){
    if(!running||paused||ended)return;
    const cfg=levels[level];
    timeLeft-=dt;
    const input=(keys.ArrowRight||keys.a)?1:(keys.ArrowLeft||keys.d)?-1:0;
    angle += input*dt*1.75;
    angle *= Math.pow(.985,dt*60);
    angle=Math.max(-0.42,Math.min(0.42,angle));
    // Pendulum responds to gravity and beam tilt.
    bobVel += (-Math.sin(bob)-angle*1.8)*dt*2.7;
    bobVel *= Math.pow(.992,dt*60);
    bob += bobVel*dt*2.8;
    bob=Math.max(-0.85,Math.min(0.85,bob));
    const strain=Math.max(0,Math.abs(angle)+Math.abs(bob)*0.55-0.38);
    stability-=strain*dt*(13+level*2);
    if(Math.abs(angle)>0.36) stability-=dt*4;
    stability=Math.max(0,Math.min(100,stability));

    spawnClock+=dt;
    if(spawnClock>Math.max(2.1,4.4-cfg.speed*0.7) && spores.length<7){addSpore();spawnClock=0;}
    pods.forEach(p=>{
      p.life+=dt;p.vy+=dt*220;p.x+=p.vx*60*dt;p.y+=p.vy*dt;
      // drift toward its assigned chute
      p.x+=p.side*dt*55;
      if(p.y>500 || p.life>2.4){
        if(p.side<0)left++;else right++;
        score+=100;burst(p.x,p.y,'#ffe58a');p.done=true;
        setStatus(p.side<0?'COIN DELIVERED · CHUTE A':'COIN DELIVERED · CHUTE B');
        if(soundOn)beep(650,.05);
      }
    });
    pods=pods.filter(p=>!p.done);
    spores.forEach(s=>{
      s.phase+=dt*2;
      if(Math.abs(s.x-W/2)<Math.abs(angle)*250+16 && Math.abs(s.y-350)<35 && Math.abs(bob)>0.52){
        stability-=dt*9;
      }
    });
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;});
    particles=particles.filter(p=>p.life>0);
    if(left>=cfg.target&&right>=cfg.target){score+=Math.ceil(timeLeft)*10;updateHud();finish(true);return;}
    if(stability<=0||timeLeft<=0) {updateHud();finish(false);return;}
    updateHud();
  }
  function burst(x,y,color){for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,v=30+Math.random()*90;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.5+Math.random()*.5,color});}}

  function drawBackground(){
    // Use the supplied fantasy-grove artwork as a soft, darkened game backdrop.
    if(groveImage.complete && groveImage.naturalWidth){
      const scale=Math.max(W/groveImage.naturalWidth,H/groveImage.naturalHeight);
      const sw=W/scale, sh=H/scale;
      const sx=(groveImage.naturalWidth-sw)/2, sy=(groveImage.naturalHeight-sh)/2;
      ctx.drawImage(groveImage,sx,sy,sw,sh,0,0,W,H);
      ctx.fillStyle='rgba(5,13,22,0.48)';ctx.fillRect(0,0,W,H);
      const vignette=ctx.createRadialGradient(W/2,H/2,120,W/2,H/2,590);
      vignette.addColorStop(0,'rgba(4,12,20,0.02)');vignette.addColorStop(1,'rgba(4,9,18,0.58)');
      ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
    } else {
      const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#152b27');g.addColorStop(1,'#091715');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }
    const groundFade=ctx.createLinearGradient(0,390,0,H);
    groundFade.addColorStop(0,'rgba(5,13,22,0)');groundFade.addColorStop(1,'rgba(5,13,22,0.58)');
    ctx.fillStyle=groundFade;ctx.fillRect(0,390,W,H-390);
  }
  function drawNetwork(){
    // two glowing chute paths
    ctx.lineWidth=12;ctx.lineCap='round';ctx.strokeStyle='#315f4b';
    ctx.beginPath();ctx.moveTo(480,320);ctx.quadraticCurveTo(300,390,165,475);ctx.stroke();
    ctx.beginPath();ctx.moveTo(480,320);ctx.quadraticCurveTo(660,390,795,475);ctx.stroke();
    ctx.strokeStyle='#9bd5a5';ctx.lineWidth=2;ctx.setLineDash([7,8]);
    ctx.beginPath();ctx.moveTo(480,320);ctx.quadraticCurveTo(300,390,165,475);ctx.stroke();
    ctx.beginPath();ctx.moveTo(480,320);ctx.quadraticCurveTo(660,390,795,475);ctx.stroke();ctx.setLineDash([]);
    drawChute(145,460,'A');drawChute(775,460,'B');
    // balance beam
    ctx.save();ctx.translate(480,315);ctx.rotate(angle);
    ctx.shadowColor='#a9e8bd';ctx.shadowBlur=18;ctx.strokeStyle='#9bdbac';ctx.lineWidth=15;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-265,0);ctx.lineTo(265,0);ctx.stroke();ctx.shadowBlur=0;
    ctx.strokeStyle='#e0f5c0';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-260,-2);ctx.lineTo(260,-2);ctx.stroke();
    // hyphae branching filaments
    ctx.strokeStyle='#679d78';ctx.lineWidth=3;
    for(let x=-230;x<=230;x+=55){ctx.beginPath();ctx.moveTo(x,0);ctx.quadraticCurveTo(x+8,-28,x+25,-40);ctx.stroke();ctx.beginPath();ctx.moveTo(x+5,0);ctx.quadraticCurveTo(x-12,24,x-25,30);ctx.stroke();}
    ctx.restore();
    // pivot
    ctx.fillStyle='#d4edaa';ctx.beginPath();ctx.arc(480,315,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#234435';ctx.beginPath();ctx.arc(480,315,6,0,Math.PI*2);ctx.fill();
    // pendulum line and bob
    const bx=480+Math.sin(bob)*95,by=330+Math.cos(bob)*95;
    ctx.strokeStyle='#d5e7bd';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(480,315);ctx.lineTo(bx,by);ctx.stroke();
    ctx.fillStyle='#d5ef9c';ctx.shadowColor='#d5ef9c';ctx.shadowBlur=15;ctx.beginPath();ctx.arc(bx,by,13,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle='#294b38';ctx.beginPath();ctx.arc(bx,by,5,0,Math.PI*2);ctx.fill();
  }
  function drawChute(x,y,label){
    ctx.fillStyle='#1c382c';ctx.strokeStyle='#8fca9c';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(x-42,y);ctx.lineTo(x-30,y+45);ctx.lineTo(x+30,y+45);ctx.lineTo(x+42,y);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#d7efa8';ctx.font='bold 15px DM Mono';ctx.textAlign='center';ctx.fillText(label,x,y+29);
  }
  function drawSpores(){
    spores.forEach(s=>{
      const pulse=1+Math.sin(s.phase)*.13;
      ctx.save();ctx.translate(s.x,s.y);ctx.scale(pulse,pulse);
      ctx.fillStyle='#a58bd0';ctx.shadowColor='#a58bd0';ctx.shadowBlur=15;
      ctx.beginPath();ctx.arc(0,0,s.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
      ctx.strokeStyle='#e1caff';ctx.lineWidth=2;
      for(let i=0;i<5;i++){let a=i*Math.PI*2/5;ctx.beginPath();ctx.moveTo(Math.cos(a)*s.r,Math.sin(a)*s.r);ctx.lineTo(Math.cos(a)*(s.r+10),Math.sin(a)*(s.r+10));ctx.stroke();}
      ctx.restore();
    });
  }
  function drawPods(){
    pods.forEach(p=>{
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.life*4);
      ctx.shadowColor='#ffe58a';ctx.shadowBlur=14;ctx.fillStyle='#ffd76b';
      ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();
      ctx.shadowBlur=0;ctx.strokeStyle='#fff2b4';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#9b6526';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('✦',0,0);
      ctx.restore();
    });
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;});
  }
  function drawLabels(){
    ctx.fillStyle='#b5d6c0';ctx.font='11px DM Mono';ctx.textAlign='left';ctx.fillText(levels[level].name.toUpperCase(),28,35);
    ctx.textAlign='right';ctx.fillStyle='#8aa99a';ctx.fillText('FIELD TIME  '+Math.max(0,Math.ceil(timeLeft))+'s',932,35);
    // stability bar
    ctx.fillStyle='#294338';ctx.fillRect(28,49,150,6);ctx.fillStyle=stability>35?'#a9e6b7':'#c78c9b';ctx.fillRect(28,49,150*stability/100,6);
    ctx.textAlign='center';ctx.fillStyle='#fff0bb';ctx.font='bold 12px DM Mono';ctx.fillText('A: TILT RIGHT   ·   D: TILT LEFT   ·   SPACE: RELEASE COIN',480,565);
    ctx.fillStyle='#a6c7b3';ctx.font='11px DM Mono';ctx.fillText('AVOID THE PURPLE SPORES',480,585);
  }
  function draw(){
    drawBackground();drawNetwork();drawSpores();drawPods();drawLabels();
    if(!running&&!ended){ctx.fillStyle='#a9c6b6';ctx.textAlign='center';ctx.font='13px DM Mono';ctx.fillText('THE GROVE IS WAITING',480,565);}
  }
  function loop(t){const dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);draw();requestAnimationFrame(loop);}

  document.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight',' ','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();
    keys[e.key]=true;keys[e.key.toLowerCase()]=true;
    if(e.code==='Space')releasePod();
    if(e.key.toLowerCase()==='p'&&running&&!ended){paused=!paused;show(paused?'pauseScreen':'');setStatus(paused?'FIELD PAUSED':'FIELD ACTIVE');}
  });
  document.addEventListener('keyup',e=>{keys[e.key]=false;keys[e.key.toLowerCase()]=false;});

  // Touch controls share the same input state as the keyboard controls.
  const mobileControls = $('mobileControls');
  const touchPointers = new Map();
  function clearTouchPointer(e){
    const control = touchPointers.get(e.pointerId);
    if(control === 'left') keys.d = false;
    if(control === 'right') keys.a = false;
    touchPointers.delete(e.pointerId);
  }
  mobileControls.querySelectorAll('[data-control]').forEach(button=>{
    const control = button.dataset.control;
    button.addEventListener('pointerdown',e=>{
      e.preventDefault();
      if(control === 'left' || control === 'right'){
        button.setPointerCapture(e.pointerId);
        touchPointers.set(e.pointerId,control);
        keys[control === 'left' ? 'd' : 'a'] = true;
      } else if(control === 'coin') {
        releasePod();
      } else if(control === 'pause' && running && !ended) {
        paused = !paused;
        show(paused ? 'pauseScreen' : '');
        setStatus(paused ? 'FIELD PAUSED' : 'FIELD ACTIVE');
      }
    });
    button.addEventListener('pointerup',clearTouchPointer);
    button.addEventListener('pointercancel',clearTouchPointer);
    button.addEventListener('lostpointercapture',clearTouchPointer);
    button.addEventListener('contextmenu',e=>e.preventDefault());
  });
  function syncMobileControls(){
    mobileControls.classList.toggle('hidden',!running || ended);
  }

  $('playBtn').onclick=start;
  $('acceptRulesBtn').onclick=start;
  $('howBtn').onclick=()=>show('howScreen');
  $('backBtn').onclick=()=>show('menuScreen');
  $('resumeBtn').onclick=()=>{paused=false;show('');last=performance.now();};
  $('retryBtn').onclick=()=>{resetLevel();running=true;show('');last=performance.now();syncMobileControls();};
  $('nextBtn').onclick=()=>{if(level===6){start();return;}level++;resetLevel();running=true;show('');last=performance.now();syncMobileControls();};
  $('soundBtn').onclick=()=>{soundOn=!soundOn;$('soundBtn').textContent=soundOn?'♫':'♪';};
  resetLevel();show('rulesScreen');syncMobileControls();requestAnimationFrame(loop);
})();