// Level generator tests: every level must be solvable, valid and deterministic.
const test=require('node:test');
const assert=require('node:assert');
const {generate,analyse,spec,isHard}=require('../www/js/engine.js');

function checkBoard(g,label){
  assert.ok(g&&g.arrows.length>=2,label+': has arrows');
  const seen=new Set();
  for(const a of g.arrows){
    assert.ok(a.cells.length>=2,label+': arrow length >= 2');
    for(let i=0;i<a.cells.length;i++){
      const[r,c]=a.cells[i];
      assert.ok(r>=0&&c>=0&&r<g.rows&&c<g.cols,label+': cell inside board');
      const k=r*g.cols+c;assert.ok(!seen.has(k),label+': no overlapping arrows');seen.add(k);
      if(i){const[pr,pc]=a.cells[i-1];assert.strictEqual(Math.abs(r-pr)+Math.abs(c-pc),1,label+': arrow cells connect')}
    }
  }
  assert.ok(analyse(g.arrows.map(a=>({...a})),g.rows,g.cols).solvable,label+': solvable');
  assert.ok(g.cover>=0.7,label+': board is well filled ('+g.cover.toFixed(2)+')');
}

test('levels 1-300 are valid and solvable',()=>{for(let L=1;L<=300;L++)checkBoard(generate(L),'level '+L)});
test('very late levels still generate',()=>{for(const L of [1000,5000,123456,999999])checkBoard(generate(L),'level '+L)});
test('60 daily puzzles are valid',()=>{for(let d=0;d<60;d++)checkBoard(generate(40,20260101+d),'daily '+d)});
test('levels are deterministic',()=>{for(const L of [1,7,42,250])assert.deepStrictEqual(generate(L),generate(L))});
test('boards grow with level and hard levels are bigger',()=>{
  const area=L=>{const s=spec(L);return s.rows*s.cols};
  assert.ok(area(1)<area(20)&&area(20)<area(60));
  for(let L=2;L<=200;L++)assert.ok(area(L)>=area(L-1)||isHard(L-1),'area never shrinks except after a hard level ('+L+')');
  assert.ok(area(10)>area(11)&&isHard(10));
});
