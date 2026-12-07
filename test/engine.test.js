import test from 'node:test';
import assert from 'node:assert/strict';
import {Drive} from '../www/engine.js';

function fix(drive, seconds, meters, speed, accuracy=3) {
  const timestamp = 100000 + seconds * 1000;
  const latitude = meters / 6371000 * 180 / Math.PI;
  return drive.sample({timestamp,coords:{latitude, longitude:0, accuracy, speed}},timestamp);
}

test('records interpolated acceleration and quarter-mile crossings from the same launch',()=>{
  const d=new Drive();
  d.arm();
  let meters=0;
  for(let t=0;t<=22;t++){
    const speed=Math.min(t*3,33);
    if(t) meters+=(Math.min((t-1)*3,33)+speed)/2;
    fix(d,t,meters,speed);
  }
  assert.equal(d.phase,'done');
  assert.ok(Math.abs(d.results[0]-60/10.8)<0.00001);
  assert.ok(Math.abs(d.results[1]-100/10.8)<0.00001);
  assert.ok(Math.abs(d.results[2]-(11+(402.336-181.5)/33))<0.00001);
  assert.equal(d.speed,118.8);
});

test('moving starts and interrupted runs must wait for a stationary reading',()=>{
  const d=new Drive();
  fix(d,0,0,10); d.arm();
  fix(d,1,10,10);
  assert.equal(d.phase,'waiting');
  fix(d,2,15,0); fix(d,3,16,2);
  assert.equal(d.phase,'running');
  fix(d,9,60,10);
  assert.equal(d.phase,'waiting');
  assert.deepEqual(d.results,[null,null,null]);
});

test('fallback speed needs two fixes and rejects inaccurate or duplicate readings',()=>{
  const d=new Drive();
  fix(d,0,0,null);
  d.arm();
  assert.equal(d.phase,'waiting');
  assert.equal(d.speed,null);
  fix(d,1,10,null);
  assert.ok(Math.abs(d.speed-36)<0.00001);
  assert.equal(fix(d,1,50,40),false);
  assert.equal(fix(d,2,50,40,50),false);
  assert.ok(Math.abs(d.distance-10)<0.00001);
});
