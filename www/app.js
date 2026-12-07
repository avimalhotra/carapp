import {Drive} from './engine.js';

const $ = id => document.getElementById(id);
const drive = new Drive();
const icons = {
  activity: '<path d="M2 13h5l3-9 4 16 3-8h5"/>',
  play: '<path d="m6 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  bolt: '<path d="m14 2-10 12h7l-1 8 10-13h-7z"/>',
  gauge: '<path d="M3 17a9 9 0 1 1 18 0M12 15l5-6"/><circle cx="12" cy="16" r="1"/>',
  flag: '<path d="M5 21V4m0 1c5-5 8 4 14-1v10c-6 5-9-4-14 1"/><path d="M10 5v8m4-6v8M6 9c5-3 8 4 12 0"/>'
};
const metrics = [
  ['0–60 km/h', 'Acceleration', 'bolt', '#007756', '#e2f4e6'],
  ['0–100 km/h', 'Acceleration', 'gauge', '#ac6a08', '#fff1cc'],
  ['Quarter mile', '402.336 metres', 'flag', '#6455a4', '#ede8fa']
];
$('metrics').innerHTML = metrics.map(([title, desc, icon, accent, tint], i) =>
  '<article class="metric" style="--accent:'+accent+';--tint:'+tint+'"><span class="symbol" data-icon="'+icon+'"></span><span class="number">0'+(i+1)+'</span><h3>'+title+'</h3><small>'+desc+'</small><div class="result"><b id="r'+i+'">—</b><em>s</em></div></article>').join('');
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[el.dataset.icon]+'</svg>');
$('date').textContent = new Intl.DateTimeFormat(undefined,{weekday:'short',day:'numeric',month:'short'}).format(new Date());
const point = (v, r) => {
  const angle = (167 + 206 * v / 240) * Math.PI / 180;
  return [210+r*Math.cos(angle),201+r*Math.sin(angle)];
};
const colors = ['#97d6b2','#a8dfac','#bce694','#d3e787','#e7df75','#f0cc72','#efb16b','#ea9368','#df7764'];
let dial = '';
for (let i=0; i<54; i++) {
  const a=point(i*240/54,180), b=point((i+.78)*240/54,180);
  dial += '<path d="M'+a+' A180 180 0 0 1 '+b+'" stroke="'+colors[Math.floor(i/6)]+'" stroke-width="9" fill="none"/>';
}
for (let v=0;v<=240;v+=5) {
  const a=point(v,168),b=point(v,v%40===0?157:164);
  dial += '<path d="M'+a+' L'+b+'" stroke="#9db9a8" stroke-width="1"/>';
  if (v%40===0) {
    const [x,y]=point(v,143);
    dial += '<text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" font-family="monospace" font-size="11" fill="#ccdbd0">'+v+'</text>';
  }
}
$('dial').innerHTML = dial+'<circle id="marker" r="6" fill="white" stroke="#305c47" stroke-width="3" visibility="hidden"/>';
let watchId=null, generation=0, active=false, acquiring=false, accuracy=null, gpsMessage='';
const provider=window.apexGps || {
  start(ok, fail) {
    if (!navigator.geolocation) throw new Error('Location is unavailable in this browser.');
    return navigator.geolocation.watchPosition(ok,fail,{enableHighAccuracy:true,maximumAge:0,timeout:10000});
  },
  stop: id=>navigator.geolocation.clearWatch(id)
};
function drawTrace() {
  const samples=drive.history.filter(s=> Date.now()-s.time <=60000 && s.speed!==null);
  const max=Math.max(60,Math.ceil(Math.max(0,...samples.map(s=>s.speed))/60)*60);
  $('axis').innerHTML=[max,max/2,0].map(v=>'<span>'+v+'</span>').join('');
  let d='';
  samples.forEach((s,i)=>{
    const x=400-(Date.now()-s.time)/150,y=69-68*s.speed/max;
    d+=(i===0 || s.time-samples[i-1].time>4000?'M':'L')+x+' '+y+' ';
  });
  $('trace').innerHTML='<path d="M0 1H400 M0 35H400 M0 69H400" stroke="#d8dfd7" stroke-dasharray="3 4" fill="none"/><path d="'+d+'" fill="none" stroke="#15825b" stroke-width="2" vector-effect="non-scaling-stroke"/>';
}
function render() {
  const v=drive.speed;
  $('speed').textContent=v===null?'—':Math.round(v);
  const [x,y]=point(Math.min(v??0,240),180);
  $('marker').setAttribute('cx',x); $('marker').setAttribute('cy',y);
  $('marker').setAttribute('visibility',v===null?'hidden':'visible');
  $('top').textContent=drive.history.some(s=>s.speed!==null)?Math.round(drive.top):'—';
  $('distance').textContent=(drive.distance/1000).toFixed(2);
  const sec=Math.floor(drive.seconds);
  $('duration').textContent=[Math.floor(sec/60),sec%60].map(v=>String(v).padStart(2,'0')).join(':');
  $('gps').querySelector('span').textContent=active?'Pause GPS':'Enable GPS';
  $('gps').classList.toggle('on',active && accuracy!==null);
  $('signal').classList.toggle('on',active && accuracy!==null);
  $('gpsState').textContent=active?(accuracy!==null?'GPS connected':'Finding GPS…'):'GPS offline';
  $('accuracy').textContent='± '+(accuracy===null?'—':Math.round(accuracy))+' m';
  drive.results.forEach((v,i)=>$('r'+i).textContent=v===null?'—':v.toFixed(1));
  const messages={idle:'Arm the timer while stationary to measure your next run.',waiting:'Waiting for a stationary GPS reading…',ready:'Timer armed. Timing starts when the car moves.',running:'Run in progress. Milestones record automatically.',done:'Run complete. Your times are shown above.',ended:'Run ended. Arm the timer for another attempt.'};
  $('message').textContent=gpsMessage || messages[drive.phase];
  $('armText').textContent=['idle','done','ended'].includes(drive.phase)?'Arm timer':'Cancel run';
  drawTrace();
}
function stop() {
  generation++; active=false; acquiring=false; accuracy=null;
  if(watchId!==null) provider.stop(watchId);
  watchId=null; drive.interrupt();
  if(['waiting','ready','running'].includes(drive.phase)) drive.arm(false);
}
async function start() {
  if(active || acquiring) return;
  const token=++generation;
  active=true; acquiring=true; gpsMessage=''; render();
  function fail(err) {
    if(token!==generation)return;
    if(err.code===1 || /denied|permission/i.test(err.message) || err.code==='OS-PLUG-GLOC-0003'){
      stop(); gpsMessage='Allow precise location in device settings, then enable GPS again.';
    } else {
      drive.interrupt(); accuracy=null; gpsMessage='Waiting for a GPS signal. Keep the app open with a clear view of the sky.';
    }
    render();
  }
  try {
    const id=await provider.start(pos=>{
      if(token!==generation)return;
      if(drive.sample(pos)){accuracy=pos.coords.accuracy;gpsMessage='';render();}
    },fail);
    if(token!==generation) provider.stop(id); else watchId=id;
  } catch(e){
    if(token===generation){fail(e);stop();render();}
  } finally {if(token===generation) acquiring=false;}
}
$('gps').onclick=()=>{if(active){stop();gpsMessage='';render();}else start();};
$('arm').onclick=()=>{
  const enable=['idle','done','ended'].includes(drive.phase);
  drive.arm(enable); gpsMessage=''; render();
  if(enable && !active) start();
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && active){stop();gpsMessage='GPS paused. Enable GPS to resume your session.';render();}
});
setInterval(()=>{
  if(!active)return;
  if(drive.previous && Date.now()-drive.previous.time>5000){drive.interrupt();accuracy=null;gpsMessage='GPS signal lost. Waiting for a fresh reading.';}
  render();
},1000);
render();
