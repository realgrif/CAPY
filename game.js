'use strict';
const $ = id => document.getElementById(id);
const button = action => document.querySelector('[data-do="'+action+'"]');
const money = n => n.toLocaleString('ru-RU')+' ₽';
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
const stakes = [100,500,1000,3000,5000];
const odds=Array(20).fill(1.20);
let product=1;
const rates=odds.map(k=>Number((product*=k).toFixed(2)));
const buyout=[...rates];
const faces = ['⚀','⚁','⚂','⚃','⚄','⚅'];
let balance=10000, selected=2, step=0, active=false, busy=false, auto=false, timer;
const history=[];
const stake=()=>stakes[selected];
const value=i=>Math.round(stake()*buyout[i]);
const storageKey='capybara.demo.20.v1';
let rolls=[], deadline=0, idleTimer;
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify({balance,history}))}catch{}
}
try{
  const prev=JSON.parse(localStorage.getItem(storageKey));
  if(prev && Number.isFinite(prev.balance) && Array.isArray(prev.history)){
    balance=prev.balance;
    history.push(...prev.history);
  }
}catch{}
function expire(){
  if(!active||busy||!deadline||Date.now()<deadline)return false;
  finish(value(step-1),'Автовыкуп');
  return true;
}
function awaitDecision(){
  deadline=Date.now()+600000;
  idleTimer=setTimeout(expire,600000);
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
window.addEventListener('pagehide',()=>{
  if(!active)return;
  const last=rolls.at(-1);
  if(last && last[0]===last[1])finish(0,'Дубль');
  else{
    step=rolls.length;
    finish(step?value(step-1):stake(),step?'Автовыкуп':'Возврат');
  }
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)expire()});

const coins=rates.map((rate,i)=>{
  const coin=document.createElement('div');
  coin.className='coin';
  coin.style.setProperty('--n',i);
  coin.innerHTML=`<b>×${rate.toFixed(2)}</b>`;
  $('road').append(coin);
  return coin;
});
const chips=stakes.map((n,i)=>{
  const b=document.createElement('button');
  b.dataset.do='chip';
  b.dataset.index=i;
  b.textContent=n;
  $('chips').append(b);
  return b;
});
// Each lane has its own passing vehicle and a separate stopping point.
const trafficSpeed=1.5;
const lanes=coins.map((coin,i)=>{
  const lane=document.createElement('div');
  lane.className='lane';
  lane.style.setProperty('--n',i);
  lane.style.setProperty('--delay',[-1.2,-2.05,-.2,-1.7,-.85,-2.6,-.4][i%7]/trafficSpeed+'s');
  lane.style.setProperty('--duration',[3.4,2.7,3.8,3.1,2.9,3.6,3.2][i%7]/trafficSpeed+'s');
  const model=[0,1,3,2,1,0,3][i%7];
  lane.innerHTML='<div class="passing"><div class="car model'+model+'"></div></div>'+
    '<div class="stopped car model'+model+'"></div>'+
    '<div class="gate"><span>×'+rates[i].toFixed(2)+'</span></div><div class="bus"></div>';
  $('road').append(lane);
  return lane;
});
let position=0;
function moveTo(n){
  position=n;
  const shift=Math.max(0,n-2)*16.05;
  $('world').classList.toggle('moved',n>2);
  $('world').style.translate=-shift+'cqw 0';
  $('hero').style.translate=(n?18.85+(n-1)*16.05-shift:0)+'cqw 0';
}
function resetScene(){
  actors.reset();
  $('game').classList.remove('lost','paid');
  $('hero').classList.remove('running','fall');
  for(const lane of lanes)lane.className='lane';
  for(const coin of coins)coin.classList.remove('gold','hole');
  moveTo(0);
}
async function crossLane(safe){
  const lane=lanes[step], coin=coins[step];
  lane.classList.add('clear');
  await wait(180);
  if(step)coins[step-1].classList.add('gold');
  $('hero').classList.add('running');
  actors.play('run');
  moveTo(step+1);
  if(!safe)lane.classList.add('collision');
  await wait(510);
  $('hero').classList.remove('running');
  if(safe){
    actors.play('idle');
    actors.raise(lane);
    lane.classList.add('safe');
    step++;
    paint();
    await wait(310);
  }else{
    actors.play('death');
    coin.classList.add('hole');
    $('hero').classList.add('fall');
    $('game').classList.add('lost');
    $('message').innerHTML='ТЫ ПРОИГРАЛ<strong>Дубль · 0 ₽</strong>';
    await wait(870);
  }
}

function paint(){
  const locked=active||busy;
  $('cash').textContent=money(balance);
  $('stake').textContent=money(stake());
  $('steps').textContent=active ? rates.length-step : rates.length;
  $('rate').textContent='×'+(rates[step-1]||0).toFixed(2);
  $('potential').textContent=money(value(Math.min(step,rates.length-1)));
  $('take').querySelector('span').textContent=money(active&&step?value(step-1):0);
  $('go').textContent=active && step>0 ? 'Шаг' : 'Ставка';
  $('go').disabled=busy||auto;
  $('take').disabled=!active||busy||!step;
  $('auto').setAttribute('aria-pressed',String(auto));
  $('auto').textContent=auto?'Ⅱ':'Ⓐ';
  button('dec').disabled=locked||selected===0;
  button('inc').disabled=locked||selected===stakes.length-1;
  chips.forEach((b,i)=>{b.disabled=locked;b.setAttribute('aria-pressed',String(i===selected))});
  coins.forEach((c,i)=>{
    c.classList.toggle('past',i<step);
    c.classList.toggle('next',i===step && (active || !position));
  });
}
function stopAuto(){clearTimeout(timer);auto=false}
function finish(payout,reason='Выкуп'){
  clearTimeout(idleTimer);deadline=0;
  if(!active)return;
  stopAuto();
  balance+=payout;
  history.unshift({stake:stake(),step,payout,rolls:[...rolls],reason});
  history.length=Math.min(100,history.length);
  save();
  active=false;
  if(payout){
    actors.play('win');
    $('game').classList.add('paid');
    $('message').innerHTML='ВЫИГРЫШ<strong>+'+money(payout)+'</strong>';
    if(step)coins[step-1].classList.add('gold');
  }
  paint();
}
function dice(){return Math.floor(Math.random()*6)}
async function advance(){
  if(busy||$('modal').open||expire())return;
  clearTimeout(idleTimer);deadline=0;
  busy=true;
  if(!active){
    if(balance<stake()){busy=false;stopAuto();paint();return panel('wallet')}
    balance-=stake();
    rolls=[];
    const wasPlaying=position>0;
    step=0;
    resetScene();
    active=true;
    $('message').textContent='';
    paint();
    await wait(wasPlaying?540:180);
  }
  paint();
  const a=dice(),b=dice();
  for(let n=0;n<6;n++){
    $('dice').textContent=faces[(a+n)%6]+faces[(b+n*2)%6];
    await wait(70);
  }
  $('dice').textContent=faces[a]+faces[b];
  rolls.push([a,b]);
  const safe=a!==b;
  await crossLane(safe);
  busy=false;
  if(!safe){
    finish(0,'Дубль');
    step=0;
    paint();
    return;
  }
  if(step===rates.length)return finish(Math.round(stake()*rates[step-1]),'20 из 20');
  awaitDecision();
  paint();
  if(auto)timer=setTimeout(advance,1400);
}
function rules(action){
  return `<p class="notice">Демонстрационная версия. Средства виртуальные, броски моделируются в браузере. Подключения к спортивным турнирам нет.</p>
  <h3>1. Условия игры</h3>
  <p>Цель — предсказать, что на двух кубиках выпадут разные числа. Экспресс состоит из 20 таких прогнозов. Коэффициенты успешных исходов перемножаются.</p>
  <p>После каждого успешного шага можно нажать «Забрать выигрыш» и завершить экспресс по коэффициенту выкупа или нажать «Шаг» и продолжить.</p>
  ${action('rates','Таблица коэффициентов')}
  <h3>2. Выигрыш</h3>
  <p>Если пройдены все 20 раундов, выплата зачисляется автоматически. Выплата равна ставке, умноженной на итоговый коэффициент.</p>
  <h3>3. Проигрыш</h3>
  <p>Любой дубль (1–1, 2–2, 3–3, 4–4, 5–5 или 6–6) означает столкновение с машиной. Весь экспресс проигрывает, выплата — 0 ₽. Любая пара разных чисел даёт успешный шаг.</p>
  <h3>4. Порядок игры</h3>
  <p>Выберите ставку и нажмите «Ставка». Ставка списывается один раз. В каждом раунде учитывается ближайший после прогноза бросок двух кубиков одного участника. Результат виден на верхней панели. Капибара переходит на одну полосу вправо.</p>
  <p>Кнопка Ⓐ включает и останавливает автоматические шаги.</p>
  <h3>5. Источник результатов</h3>
  <p>По регламенту используются броски спортсменов на профессиональных соревнованиях по нардам. Организаторы — ООО «Федерация Нард России», ООО «Профессиональная спортивная лига» и ООО «Прогресс». В демоверсии оба кубика генерируются случайно.</p>
  <h3>6. Возврат ставки и история раундов</h3>
  <p>По регламенту при прерывании партии или техническом сбое у букмекера, организаторов или участника прогноз рассчитывается по коэффициенту выкупа соответствующего раунда. После устранения сбоя можно начать новый экспресс.</p>
  <p>В демо при закрытии вкладки или после 600 секунд без решения применяется выкуп по последнему успешному шагу. Если броска ещё не было, ставка возвращается. При аварийном завершении браузера сохранение не гарантируется.</p>
  ${action('history','История')}`;
}
function rateTable(){
  return '<p class="notice">Демонстрационные коэффициенты. Выкуп рассчитывается по показанному значению.</p>'+
    '<table><thead><tr><th>Раунд</th><th>Исход</th><th>Экспресс</th><th>Выкуп</th></tr></thead><tbody>'+
    rates.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>×'+odds[i].toFixed(2)+'</td><td>×'+r.toFixed(2)+'</td><td>×'+buyout[i].toFixed(2)+'</td></tr>').join('')+'</tbody></table>';
}
function showHistory(){
  return history.map(r=>'<p class="entry">'+money(r.stake)+' → '+money(r.payout)+' · '+r.reason+'<br>'+
    r.rolls.map(([a,b],i)=>(i+1)+'. '+(a+1)+'–'+(b+1)+' · '+(a===b?'Дубль':('×'+rates[i].toFixed(2)))).join('<br>')+'</p>').join('')||'Завершённых экспрессов пока нет.';
}

function panel(which){
  stopAuto();paint();
  const action=(id,label)=>'<button data-do="'+id+'">'+label+'</button>';
  const content={
    rules:['Капибара · Правила игры',rules(action)],
    rates:['Таблица коэффициентов',rateTable()],
    wallet:['Виртуальный баланс','<p>'+money(balance)+'</p><p>Демо без реальных денег. Баланс и последние 100 завершённых экспрессов сохраняются в этом браузере.</p>'+(!busy&&!active?action('reset','Восстановить 10 000 ₽'):'')],
    menu:['Меню',action('rates','Таблица коэффициентов')+action('rules','Правила игры')+action('history','История')+action('wallet','Баланс')],
    history:['История',showHistory()]
  }[which];
  $('modal').querySelector('h2').textContent=content[0];
  $('modal').querySelector('article').innerHTML=content[1];
  $('modal').scrollTop=0;
  if(!$('modal').open)$('modal').showModal();
}
$('game').addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  if(expire())return;
  const action=b.dataset.do;
  switch(action){
    case 'go':return advance();
    case 'take':if(!busy&&active&&step)finish(value(step-1));return;
    case 'auto':
      if(auto)stopAuto();
      else{auto=true;if(!busy)advance()}
      break;
    case 'inc':selected++;break;
    case 'dec':selected--;break;
    case 'chip':selected=Number(b.dataset.index);break;
    case 'close':$('modal').close();return;
    case 'reset':if(!active&&!busy){balance=10000;save();$('modal').close()}break;
    case 'full':
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{$('message').textContent='Полный экран недоступен'}
      return;
    default:return panel(action);
  }
  paint();
});
$('dice').textContent='⚀⚁';
paint();

