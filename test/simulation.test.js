import assert from 'node:assert/strict';
import test from 'node:test';
import {analyzeAcoustics} from '../src/acoustics.js';
import {seedData} from '../src/data.js';
import {clearanceSteps, floorImpact, incidentZone, parseReport, transcripts} from '../src/floorModel.js';
import {emptyScenario, forecast, presets} from '../src/forecast.js';
import {assignmentScore, fatigue, optimizeShift, pairingChecks, rerouteOptions} from '../src/planning.js';

test('DFT detects the injected bearing tone; threshold peaks count four production cycles', () => {
  const healthy = analyzeAcoustics('healthy');
  assert.equal(healthy.flagged, false);
  assert.ok(Math.abs(healthy.spectrum[32] - 0.24) < 1e-10);
  const bearing = analyzeAcoustics('bearing');
  assert.equal(bearing.flagged, true);
  assert.ok(Math.abs(bearing.spectrum[220] - 0.34) < 1e-10);
  assert.equal(bearing.peaks.length, 0);
  const cycle = analyzeAcoustics('cycle');
  assert.equal(cycle.flagged, false);
  assert.deepEqual(cycle.peaks, [133, 389, 645, 901]);
});

test('pairings enforce attendance, skill, shift, machine state and reservations', () => {
  const data = seedData();
  const [cnc, press, , planned] = data.tasks;
  const get = (list, id) => list.find(item => item.id === id);
  const m = id => get(data.machines, id);
  const w = id => get(data.workers, id);
  assert.deepEqual(pairingChecks(data, cnc, m('M-04'), w('W-02')), []);
  assert.ok(pairingChecks(data, planned, m('M-04'), w('W-07')).includes('Qualified worker absent or unavailable'));
  assert.ok(pairingChecks(data, planned, m('M-04'), w('W-02')).includes('Shift mismatch'));
  assert.ok(pairingChecks(data, cnc, m('M-04'), w('W-03')).includes('Worker skill mismatch'));
  assert.ok(pairingChecks(data, press, m('M-09'), w('W-03')).includes('Machine unavailable'));
  assert.ok(pairingChecks(data, {...cnc,id:'other'}, m('M-04'), w('W-01')).includes('Resource reserved by another open task'));
  data.tickets.push({status:'In Progress', machineId:'M-04', technicianId:'W-02'});
  assert.deepEqual(pairingChecks(data, cnc, m('M-04'), w('W-02')),
    ['Machine unavailable','Worker assigned to service in progress']);
});

test('optimizer scores fatigue, recomputes coverage, and can rotate a qualified operator', () => {
  const data = seedData();
  assert.deepEqual(fatigue(data.workers[0]), {assignedHours:7, consecutiveShifts:4, score:74});
  assert.equal(fatigue(data.workers[0], 'W-01').score, 100);
  assert.deepEqual(assignmentScore(data.tasks[0], data.machines[0], data.workers[0]),
    {skill:50, availability:20, continuity:12, penalty:37, total:45});
  const baseline = optimizeShift(data, 'S-1');
  assert.equal(baseline.filter(item => item.match).length, 3);
  const scenario = optimizeShift(data, 'S-1', {absentId:'W-03', highId:'W-01'});
  assert.equal(scenario.filter(item => item.match).length, 2);
  assert.equal(scenario.find(item => item.task.id === 'T-101').match.worker.id, 'W-02');
  assert.equal(scenario.find(item => item.task.id === 'T-102').match, undefined);
  assert.equal(data.tasks[0].workerId, 'W-01');
});

test('matching reroutes an earlier match to maximize total covered slots', () => {
  const data = {
    shifts:[{id:'S'}],
    tasks:[
      {id:'A', shiftId:'S', machineId:'X', operation:'CNC', status:'Planned'},
      {id:'B', shiftId:'S', machineId:'Y', operation:'Press', status:'Planned'},
    ],
    machines:[
      {id:'X', status:'Idle', skill:'CNC', operations:['CNC']},
      {id:'Y', status:'Idle', skill:'Press', operations:['Press']},
    ],
    workers:[
      {id:'multi', shiftId:'S', attendance:'Present', skills:['CNC','Press']},
      {id:'cnc-only', shiftId:'S', attendance:'Present', skills:['CNC']},
    ],
  };
  assert.deepEqual(optimizeShift(data,'S').map(row => row.match.worker.id), ['cnc-only','multi']);
});

test('zone radius is orthogonal and filters mapped present workers and active tasks', () => {
  const data = seedData();
  assert.deepEqual(floorImpact(data,'spill','cnc').zoneIds, ['cnc','press','maintenance']);
  assert.deepEqual(floorImpact(data,'smoke','cnc').zoneIds, ['cnc','press','assembly','maintenance','quality']);
  assert.deepEqual(floorImpact(data,'spill','unknown').zoneIds, []);
  const impact = floorImpact(data,'isolation','cnc','W-01');
  assert.deepEqual(impact.workers.map(worker => worker.id), ['W-02']);
  assert.deepEqual(impact.machines.map(machine => machine.id), ['M-02','M-08']);
  assert.deepEqual(impact.tasks.map(task => task.id), ['T-101']);
  assert.equal(incidentZone(data.incidents[0],data.machines), 'press');
  assert.equal(clearanceSteps.at(-1), 'Manager release');
  const [pair] = rerouteOptions(data,data.tasks[0],{blockedZones:impact.zoneIds});
  assert.deepEqual([pair.machine.id,pair.worker.id], ['M-04','W-05']);
  assert.equal(rerouteOptions(data,data.tasks[0],{blockedZones:impact.zoneIds,absentId:'W-05'}).length, 0);
});

test('report parsing supports all three examples and leaves unknown or conflicting fields for review', () => {
  const {machines} = seedData();
  const en = parseReport(transcripts.English,'English',machines);
  assert.deepEqual([en.kind,en.severity,en.location,en.machineId], ['Liquid spill','Medium','Press bay','M-05']);
  const hi = parseReport(transcripts.Hindi,'Hindi',machines);
  assert.deepEqual([hi.kind,hi.severity,hi.location,hi.machineId], ['Fire','High','Maintenance workshop','']);
  const mr = parseReport(transcripts.Marathi,'Marathi',machines);
  assert.deepEqual([mr.kind,mr.location,mr.machineId], ['PPE concern','CNC machining','M-02']);
  assert.equal(parseReport('Something happened.','English',machines).kind,'');
  assert.equal(parseReport('Fire and smoke at M-99.','English',machines).machineId,'');
  assert.equal(parseReport('Fire and smoke at M-99.','English',machines).severity,'');
  assert.equal(parseReport('Oil spill by M-04 in the Press bay.','English',machines).location,'');
});

test('bearing scenario traces the same task from affected floor to revised deadline forecast', () => {
  const data = seedData();
  const original = structuredClone(data);
  const scenario = {...emptyScenario, ...presets.bearing.values};
  const task = data.tasks[0];
  const without = forecast(data,task,scenario);
  assert.equal(without.baseline.completion, 144);
  assert.equal(without.baseline.unitsAtDeadline, 500);
  assert.equal(without.scenario.unitsAtDeadline, 300);
  assert.equal(without.scenario.availableAt, 150);
  const recovered = forecast(data,task,{...scenario,reroute:'M-04/W-05'});
  assert.equal(recovered.selected.machine.id,'M-04');
  assert.equal(recovered.scenario.unitsAtDeadline,465);
  assert.equal(recovered.scenario.completion,169);
  const unavailable = forecast(data,task,{...scenario,reroute:'M-04/W-05',absentId:'W-05'});
  assert.equal(unavailable.selected,undefined);
  assert.equal(unavailable.potential,null);
  assert.deepEqual(data,original);
});

test('absence blocks production and target changes keep the original rate', () => {
  const data = seedData();
  const task = data.tasks[0];
  const model = forecast(data,task,{...emptyScenario,...presets.staffing.values});
  assert.equal(model.target,550);
  assert.equal(model.scenario.completion,null);
  assert.equal(model.scenario.unitsAtDeadline,300);
  assert.equal(model.rate,500/360);
  assert.equal(forecast(data,{...task,deadline:task.start},emptyScenario),null);
});
