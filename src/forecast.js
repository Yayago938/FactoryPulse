import {active, byId} from './logic.js';
import {floorImpact} from './floorModel.js';
import {pairingChecks, rerouteOptions} from './planning.js';

/**
 * @typedef {Object} Scenario
 * @property {string} machineId Acoustic sample asset key
 * @property {string} sample Synthetic signal key
 * @property {string} taskId Work-order key
 * @property {string} hazard Hazard rule key, or empty for no floor scenario
 * @property {string} origin Zone key
 * @property {string} absentId Simulated absent worker key
 * @property {string} highId Simulated high-fatigue worker key
 * @property {number} downtime Minutes from the forecast snapshot
 * @property {number} delay Additional service delay in minutes
 * @property {number|null} target Scenario output target, or the record's current target
 * @property {string} reroute 'auto', a machine/worker key, or empty for the current allocation
 * @property {string} clearanceMachineId Asset linked to the demonstration checklist
 * @property {number} cleared Number of checklist steps confirmed in sequence
 * @property {string} preset Selected judging preset
 */

/** @type {Scenario} */
export const emptyScenario = {
  machineId:'M-02', sample:'healthy', taskId:'T-101', hazard:'', origin:'cnc',
  absentId:'', highId:'', downtime:0, delay:0, target:null, reroute:'',
  clearanceMachineId:'', cleared:0, preset:'baseline',
};

export const presets = {
  baseline: {name:'Baseline', values:{}},
  bearing: {name:'Bearing review drill', values:{
    sample:'bearing', hazard:'isolation', origin:'cnc', clearanceMachineId:'M-02', downtime:120, delay:30,
  }},
  staffing: {name:'Operator absence and rush target', values:{absentId:'W-01', target:550}},
};

const MINUTE = 60_000;
export const REROUTE_SETUP = 25;
export const pairKey = ({machine, worker}) => `${machine.id}/${worker.id}`;
const clock = value => {
  if (!/^\d{2}:\d{2}$/.test(value)) return NaN;
  const [hour, minute] = value.split(':').map(Number);
  return hour < 24 && minute < 60 ? hour * 60 + minute : NaN;
};

function shiftMinutes(shift) {
  if (!shift) return NaN;
  return (clock(shift.end) - clock(shift.start) + 1440) % 1440;
}

function run(task, rate, deadline, runway, target, availableAt, reasons) {
  let produced = task.completed;
  let unitsAtDeadline = produced;
  let completion = produced >= target ? 0 : null;
  for (let minute = 1; minute <= runway; minute++) {
    if (completion === null && minute > availableAt) {
      produced = Math.min(target, produced + rate);
      if (produced >= target - 1e-8) {
        produced = target;
        completion = minute;
      }
    }
    if (minute <= deadline) unitsAtDeadline = Math.floor(produced + 1e-8);
  }
  const causes = [...reasons];
  if (completion === null && Number.isFinite(availableAt)) causes.push('Insufficient shift time at the planned rate');
  else if (completion !== null && completion > deadline) causes.push('Insufficient time by the deadline');
  return {completion, unitsAtDeadline, causes, availableAt};
}

export function forecast(data, task, scenario) {
  if (!task) return null;
  const duration = (Date.parse(task.deadline) - Date.parse(task.start)) / MINUTE;
  const rate = task.target / duration;
  const shift = shiftMinutes(byId(data.shifts, task.shiftId));
  if (!(rate > 0) || !Number.isFinite(rate) || !(shift > 0)) return null;

  // Use an on-plan snapshot so presets remain reproducible after the original seed date.
  const elapsed = active(task) ? Math.min(shift, Math.floor(task.completed / rate + 1e-8)) : 0;
  const deadline = Math.max(0, Math.floor(duration - elapsed));
  const runway = shift - elapsed;
  const target = Number.isInteger(scenario.target) && scenario.target >= task.completed && scenario.target > 0
    ? scenario.target : task.target;
  const outage = scenario.downtime + scenario.delay;
  const impact = floorImpact(data, scenario.hazard, scenario.origin, scenario.absentId);
  const impacted = impact.tasks.some(item => item.id === task.id) ||
    impact.machines.some(machine => machine.id === task.machineId) ||
    impact.workers.some(worker => worker.id === task.workerId);
  const currentMachine = byId(data.machines, task.machineId);
  const currentWorker = byId(data.workers, task.workerId);
  const withResource = reason => {
    if (reason.startsWith('Machine') && currentMachine) return `${reason} · ${currentMachine.id}`;
    if (/worker|shift/i.test(reason) && currentWorker) return `${reason} · ${currentWorker.name}`;
    return reason;
  };
  const baselineReasons = pairingChecks(data, task, currentMachine, currentWorker).map(withResource);
  const blocked = pairingChecks(data, task, currentMachine, currentWorker, {
    absentId:scenario.absentId, allowRecovery:outage > 0,
  }).map(withResource);
  const disruption = [...blocked];
  if (scenario.downtime) disruption.push(withResource('Machine unavailable during simulated downtime'));
  if (scenario.delay) disruption.push(`Maintenance delay extends the ${currentMachine?.id || 'machine'} outage`);
  if (impacted) disruption.push('Current assignment intersects the affected floor area');
  const baseline = run(task, rate, deadline, runway, task.target, baselineReasons.length ? Infinity : 0, baselineReasons);
  const availableAt = blocked.length || (impacted && !outage) ? Infinity : outage;
  const without = run(task, rate, deadline, runway, target, availableAt, disruption);
  const options = rerouteOptions(data, task, {blockedZones:impact.zoneIds, absentId:scenario.absentId});
  const selected = scenario.reroute === 'auto' ? options[0] : options.find(option => pairKey(option) === scenario.reroute);
  const withReroute = run(task, rate, deadline, runway, target, REROUTE_SETUP, ['Alternative machine setup']);
  return {
    baseline, without, scenario:selected ? withReroute : without, selected, options,
    potential:options.length ? withReroute : null, rate, runway, deadline, target, impacted,
  };
}
