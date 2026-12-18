import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../stitch-path.js';
import '../hoop-layout.js';
const {measure,arrange} = HoopLayout;
const field = {width:100,height:100,gap:5};
const piece = (x=0,y=0,w=20,h=10) => ({bounds:{minX:-7,minY:3,maxX:w-7,maxY:h+3},x,y,turn:0});

test('a rotated travel envelope uses the same origin and dimensions as its preview', () => {
  const p = piece(5,-10);
  p.turn = 1;
  const {boxes:[b],edge} = measure([p],field);
  assert.deepEqual(b.project(-7,3),[0,0]);
  assert.deepEqual(b.project(13,13),[10,-20]);
  assert.equal(edge,30);
  assert.equal(measure([piece(40)],field).issues[0].distance,0);
  assert.equal(measure([piece(-42)],field).issues[0].distance,-2);
});

test('diagonal distance, exact gap, overlap and edge contact remain distinct', () => {
  const pair = (x,y,gap=5) => measure([piece(),piece(x,y)],{...field,gap});
  assert.equal(pair(23,14).closest,5);
  assert.deepEqual(pair(23,14).issues,[]);
  assert.equal(pair(23,13).issues[0].kind,'gap');
  assert.equal(pair(20,0,0).issues[0].kind,'touch');
  assert.equal(pair(19,0,0).issues[0].kind,'overlap');
  assert.equal(pair(25,0).issues.length,0);
  assert.throws(()=>pair(NaN,2),RangeError);
  assert.throws(()=>pair(0,2,-1),RangeError);
  assert.throws(()=>measure(Array(9).fill(piece()),field),RangeError);
});

test('arrangement rotates to fit, leaves infeasible plans intact and fits six patches', () => {
  const pair = [piece(1,0,60,40),piece(-3,0,60,40)];
  const narrow = {...field,width:90,height:65};
  const copy = structuredClone(pair);
  const placed = arrange(pair,narrow);
  assert.deepEqual(placed.map(p=>p.turn),[1,1]);
  assert.deepEqual(measure(placed,narrow).issues,[]);
  assert.equal(arrange(pair,{...narrow,width:85}),null);
  assert.deepEqual(pair,copy);
  const six = Array.from({length:6},()=>piece(0,0,95,95));
  const hoop = {width:330.2,height:304.8,gap:4};
  const batch = arrange(six,hoop);
  assert.deepEqual(measure(batch,hoop).issues,[]);
  assert.deepEqual(arrange(six,hoop),batch);
});
