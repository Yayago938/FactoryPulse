import {active, byId} from './logic.js';
import {locationOf, machineZone} from './floorModel.js';

/** @typedef {{machine: {id: string}, worker: {id: string}}} ResourcePair */
/** @typedef {{skill: number, availability: number, continuity: number, penalty: number, total: number}} AssignmentScore */

const open = task => task.status !== 'Completed';
const seededLoad = {
  'W-01':[7, 4], 'W-02':[4, 2], 'W-03':[5, 2], 'W-04':[6, 3],
  'W-05':[6, 4], 'W-06':[4, 1], 'W-07':[3, 1], 'W-08':[5, 2],
  'W-09':[7, 3], 'W-10':[6, 2],
};

export function fatigue(worker, highId) {
  const [assignedHours, consecutiveShifts] = worker.id === highId ? [10, 6] : seededLoad[worker.id] ?? [0, 0];
  return {assignedHours, consecutiveShifts, score: Math.min(100, 6 * assignedHours + 8 * consecutiveShifts)};
}

function reservations(data, task, machine, worker) {
  return data.tasks.some(other => other.id !== task.id && open(other) &&
    ((machine && other.machineId === machine.id) || (worker && other.workerId === worker.id)));
}

export function pairingChecks(data, task, machine, worker, options = {}) {
  const {absentId, blockedZones = [], allowRecovery = false} = options;
  const service = data.tickets?.filter(ticket => ticket.status === 'In Progress') ?? [];
  const reasons = [];
  if (!machine || blockedZones.includes(machineZone(machine)) ||
      (machine.status !== 'Idle' && !((allowRecovery || machine.status === 'Operating') &&
        machine.id === task.machineId && active(task))) ||
      (service.some(ticket => ticket.machineId === machine.id) && !allowRecovery)) reasons.push('Machine unavailable');
  if (machine && !machine.operations.includes(task.operation)) reasons.push('Machine operation mismatch');
  if (!worker || worker.attendance !== 'Present' || worker.id === absentId ||
      blockedZones.includes(worker && locationOf(worker))) reasons.push('Qualified worker absent or unavailable');
  if (worker && machine && !worker.skills.includes(machine.skill)) reasons.push('Worker skill mismatch');
  if (worker && (worker.shiftId !== task.shiftId || !byId(data.shifts, task.shiftId))) reasons.push('Shift mismatch');
  if (worker && service.some(ticket => ticket.technicianId === worker.id)) reasons.push('Worker assigned to service in progress');
  if (reservations(data, task, machine, worker)) reasons.push('Resource reserved by another open task');
  return reasons;
}

export function rerouteOptions(data, task, options = {}) {
  if (!task) return [];
  return data.machines.filter(machine => machine.id !== task.machineId)
    .sort((a, b) => a.hours / a.interval - b.hours / b.interval || a.id.localeCompare(b.id))
    .flatMap(machine => data.workers
      .filter(worker => !pairingChecks(data, task, machine, worker, options).length &&
        (!options.blockedZones?.length || (machineZone(machine) && locationOf(worker))))
      .sort((a, b) => Number(b.id === task.workerId) - Number(a.id === task.workerId) ||
        fatigue(a).score - fatigue(b).score || a.id.localeCompare(b.id))
      .map(worker => ({machine, worker})));
}

export function assignmentScore(task, machine, worker, highId) {
  const skill = machine.skill === task.operation ? 50 : 40;
  const availability = 20;
  const continuity = task.workerId === worker.id ? 12 : 0;
  const penalty = Math.round(fatigue(worker, highId).score / 2);
  return {skill, availability, continuity, penalty, total:skill + availability + continuity - penalty};
}

// Successive shortest augmenting paths. Maximize coverage first, then total score.
function bestMatching(slots, workers) {
  const sink = 1 + slots.length + workers.length;
  const graph = Array.from({length:sink + 1}, () => []);
  function add(from, to, cost) {
    const forward = {to, cost, capacity:1, reverse:graph[to].length};
    graph[to].push({to:from, cost:-cost, capacity:0, reverse:graph[from].length});
    graph[from].push(forward);
    return forward;
  }
  const choices = slots.flatMap((slot, index) => {
    const node = index + 1;
    add(0, node, 0);
    return slot.candidates.map(candidate => ({
      index, candidate,
      edge:add(node, 1 + slots.length + workers.indexOf(candidate.worker), -candidate.score.total),
    }));
  });
  workers.forEach((_, index) => add(1 + slots.length + index, sink, 0));

  for (;;) {
    const distance = graph.map(() => Infinity);
    const previous = graph.map(() => null);
    distance[0] = 0;
    for (let pass = 1; pass < graph.length; pass++) {
      let changed = false;
      graph.forEach((edges, from) => edges.forEach(edge => {
        if (!edge.capacity || distance[from] + edge.cost >= distance[edge.to]) return;
        distance[edge.to] = distance[from] + edge.cost;
        previous[edge.to] = {from, edge};
        changed = true;
      }));
      if (!changed) break;
    }
    if (!previous[sink]) break;
    for (let node = sink; node !== 0;) {
      const {from, edge} = previous[node];
      edge.capacity--;
      graph[node][edge.reverse].capacity++;
      node = from;
    }
  }
  return new Map(choices.filter(choice => !choice.edge.capacity).map(choice => [choice.index, choice.candidate]));
}

export function optimizeShift(data, shiftId, options = {}) {
  const usedMachines = new Set();
  const slots = data.tasks.filter(task => task.shiftId === shiftId && open(task))
    .sort((a, b) => Number(!a.machineId) - Number(!b.machineId) ||
      new Date(a.deadline) - new Date(b.deadline) || a.id.localeCompare(b.id))
    .map(task => {
      const candidatesFor = machine => machine ? data.workers
        .filter(worker => !pairingChecks(data, task, machine, worker, options).length)
        .map(worker => ({worker, score:assignmentScore(task, machine, worker, options.highId)})) : [];
      const compatible = data.machines.filter(machine => machine.status === 'Idle' &&
        machine.operations.includes(task.operation) && !reservations(data, task, machine))
        .sort((a, b) => a.id.localeCompare(b.id));
      const machine = task.machineId ? byId(data.machines, task.machineId) :
        compatible.find(item => !usedMachines.has(item.id) && candidatesFor(item).length);
      const available = machine && !usedMachines.has(machine.id) ? machine : null;
      const candidates = candidatesFor(available);
      if (candidates.length) usedMachines.add(available.id);
      return {task, machine:available, candidates};
    });
  const matches = bestMatching(slots, data.workers);
  return slots.map(({task, machine, candidates}, index) => ({
    task, machine, match:matches.get(index),
    reason:!machine ? 'No eligible machine slot and operator combination'
      : !candidates.length ? 'Current machine unavailable or no qualified, available operator'
      : 'Eligible operator allocated to another task',
  }));
}
