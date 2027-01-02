// Run with node scripts/check-constraint-nearest.cjs
const assert = require('node:assert/strict');
const {nearest} = require('../lib/constraint-surface.js');

// Change the predicates, keep the operator. Hard constraints stay outside it.
const tasks = [
  {id:'proof', minutes:30, tool:'printer', ready:true},
  {id:'trim', minutes:10, tool:'blade', ready:true},
  {id:'blocked', minutes:5, tool:'printer', ready:false}
];
const ready = tasks.filter(t=>t.ready);
const time = t=>t.minutes<=15;
const tool = t=>t.tool==='printer';
assert.deepEqual(nearest(ready,{time,tool}),[
  {release:['time'],survivors:[tasks[0]]},
  {release:['tool'],survivors:[tasks[1]]}
]);
assert.deepEqual(nearest([],{}),[]);
assert.deepEqual(nearest(ready,{}),[{release:[],survivors:ready}]);

// Independent oracle enumerates every subset of four optional predicates.
const bits = [1,2,4,8];
const rules = Object.freeze(Object.fromEntries(bits.map(b=>['b'+b,n=>Boolean(b&n)])));
const size = mask=>bits.filter(b=>mask&b).length;
for(let set=0;set<65536;set++){
  const records=Object.freeze(Array.from({length:16},(_,n)=>n).filter(n=>set&(1<<n)));
  const outputs=nearest(records,rules);
  const expected=[];
  let minimum=5;
  for(let drop=0;drop<16;drop++){
    const survivors=records.filter(n=>(n|drop)===15);
    if(!survivors.length||size(drop)>minimum)continue;
    if(size(drop)<minimum){minimum=size(drop);expected.length=0}
    expected.push({release:bits.filter(b=>b&drop).map(b=>'b'+b),survivors});
  }
  const order=(a,b)=>a.release.join().localeCompare(b.release.join());
  assert.deepEqual(outputs.sort(order),expected.sort(order));
}
console.log('Nearest release sets and exact survivors verified for all 65536 record subsets.');
