import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { TANKS, TANKS_BY_ID, gunLimits, matchesCategory } from '../src/data/tanks';
import { CONTAINERS } from '../src/data/containers';
import { GLOBE_TABLE } from '../src/data/snowEvent';
import { DONATION_OFFERS } from '../src/data/donationOffers';
import { SPECIAL_BUNDLES, SHOP_GOLD_TANKS } from '../src/data/shopOffers';
import { readArmor, penetrates, boundedPitch, shellRatings } from '../src/lib/arcadeCombat';
import { buildTank3D } from '../src/lib/tank3d';
import { BATTLE_MAPS, buildBattleMap } from '../src/lib/battleMaps';
import { canTankMove } from '../src/lib/battleCollision';

test('the new vehicles are collector donations, not a new rarity or a free drop', ()=>{
  const ids=TANKS.filter(t=>matchesCategory(t,'donation')).map(t=>t.id).sort();
  assert.deepEqual(ids,['erich-konzept-1','projet-murat']);
  for(const id of ids){
    const t=TANKS_BY_ID[id];assert.equal(t.rarity,'collectible');assert(existsSync(join(process.cwd(),'public',t.icon)));
    assert.equal(DONATION_OFFERS.filter(o=>o.tankId===id).length,1);
    assert(!CONTAINERS.some(c=>c.tankPool.includes(id)));
    assert(!GLOBE_TABLE.some(g=>g.tankId===id));assert(!SHOP_GOLD_TANKS.some(o=>o.tankId===id));assert(!SPECIAL_BUNDLES.some(o=>o.rewards.tankId===id));
  }
  assert(DONATION_OFFERS.some(o=>o.tankId==='e-25'));
});

test('all gun limits clamp upwards and downwards relative to the turret',()=>{
  for(const t of TANKS){const {down,up}=gunLimits(t);assert(down>0 && up>0);assert.equal(boundedPitch(t,-Math.PI),-down*Math.PI/180);assert.equal(boundedPitch(t,Math.PI),up*Math.PI/180);}
});

test('one armour reading drives both the forecast and damage roll',()=>{
  const t=TANKS_BY_ID['tiger-2'], attacker=TANKS_BY_ID['is-7'];const pen=shellRatings(attacker,1).pen;
  const front=readArmor(t,'hull',1,0,1,pen,1), angled=readArmor(t,'hull',1,0,.55,pen,1), side=readArmor(t,'hull',0,0,1,pen,1);
  assert(angled.armor>front.armor && front.armor>side.armor);assert(side.chance>angled.chance);
  assert.equal(penetrates(angled,.99),false);assert.equal(penetrates(side,0),true);
  assert(shellRatings(attacker,2).pen>pen && shellRatings(attacker,3).pen<pen);
  assert.equal(readArmor(t,'turret',1,0,.1,pen,1).chance,0);
});

test('hull and turret have raycastable armour, the barrel does not',()=>{
  const t=TANKS_BY_ID['projet-murat'],rig=buildTank3D(t);rig.root.updateMatrixWorld(true);
  const low=new THREE.Raycaster(new THREE.Vector3(0,.8,10),new THREE.Vector3(0,0,-1));
  assert.equal(low.intersectObjects(rig.armorMeshes,false)[0]?.object.userData.armorPart,'hull');
  assert(rig.armorMeshes.some(m=>m.userData.armorPart==='turret'));assert(!rig.armorMeshes.includes(rig.barrel));
});

test('both new maps build with clear spawn rows for all formats',()=>{
  const prev=globalThis.document;Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>null})}});
  try{
    assert.equal(BATTLE_MAPS.length,7);
    for(const id of ['harbor','terraces'] as const){const scene=new THREE.Scene();const map=buildBattleMap(id,scene);assert(map.solids.length>8);assert(map.waters.length>0);for(const side of [-1,1])for(const n of [3,5,7])for(let i=0;i<n;i++){const x=(i-(n-1)/2)*8.5, z=side*42;assert(canTankMove(map.solids,map.arenaRadius,x,z,x,z-side*.1));}map.dispose();}
  }finally{Object.defineProperty(globalThis,'document',{configurable:true,value:prev});}
});
