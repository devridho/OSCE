import test from 'node:test';
import assert from 'node:assert/strict';
import { createStationBridge } from './bridge.ts';
import { INITIAL_STATIONS } from '../data/stationsData.ts';

const station = INITIAL_STATIONS.find(s => s.drugs.length && s.npc && s.hasMicInteraction);
const origin = 'https://osce.test';
function setup() {
  const posts = [], selected = [];
  const frame = {postMessage: (...args) => posts.push(args)};
  const receive = createStationBridge(station, origin);
  const send = (data, event = {}, active = true) => receive({origin, source: frame, data: {channel: 'osce-godot', stationId: station.id, ...data}, ...event}, frame, active, meta => selected.push(meta));
  return {posts, selected, send};
}
test('only current same-origin iframe receives public station fields on ready', () => {
  const {send, posts} = setup();
  send({type:'ready'}, {source:{}}); send({type:'ready'}, {origin:'https://other.test'}); send({type:'ready',channel:'other'});
  assert.deepEqual(posts, []);
  send({type:'ready'}, {}, false);
  assert.deepEqual(posts, [[{channel:'osce-godot',type:'station',stationId:station.id,templateId:station.templateId,title:station.title,items:station.drugs.map(({id,name}) => ({id,label:name}))}, origin]]);
});
test('dispatch only configured interactions after ready and outside overlays', () => {
  const {send, selected} = setup();
  const inspect = {type:'inspect',itemId:station.drugs[0].id};
  send(inspect); send({type:'ready'}); send(inspect, {}, false); send({...inspect,stationId:'old'}); send({...inspect,itemId:'unknown'}); send({type:'action',action:'score'}); send(inspect, {source:{}}); send(inspect,{origin:'null'});
  assert.deepEqual(selected, []);
  send(inspect);
  for (const action of ['worksheet','reference','npc']) send({type:'action',action});
  assert.equal(selected[0].drugId, station.drugs[0].id);
  assert.deepEqual(selected.map(x => x.actionType), ['drug','worksheet','reference','npc']);
});
