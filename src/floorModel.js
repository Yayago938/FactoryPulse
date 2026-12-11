export const zones = [
  {id:'cnc', name:'CNC machining', icon:'▤', x:0, y:0},
  {id:'press', name:'Press bay', icon:'▥', x:1, y:0},
  {id:'assembly', name:'Assembly line', icon:'⚙', x:2, y:0},
  {id:'maintenance', name:'Maintenance workshop', icon:'⚒', x:0, y:1},
  {id:'quality', name:'Quality & inspection', icon:'◇', x:1, y:1},
  {id:'dispatch', name:'Dispatch & standby tooling', icon:'▦', x:2, y:1},
];

const workerZones = {
  'W-01':'cnc', 'W-02':'cnc', 'W-03':'press', 'W-04':'assembly', 'W-05':'maintenance',
  'W-06':'quality', 'W-07':'cnc', 'W-08':'assembly', 'W-09':'maintenance', 'W-10':'press',
};
const machineZones = {
  'M-02':'cnc', 'M-04':'dispatch', 'M-05':'press', 'M-06':'assembly',
  'M-07':'quality', 'M-08':'cnc', 'M-09':'press',
};

export const locationOf = worker => worker.locationZone === undefined
  ? workerZones[worker.id] ?? null : worker.locationZone;
export const machineZone = machine => machine?.locationZone ?? machineZones[machine?.id] ?? null;
export const zoneName = id => zones.find(zone => zone.id === id)?.name;

export const hazards = {
  isolation: {name:'Local equipment isolation', radius:0},
  spill: {name:'Liquid spill', radius:1},
  smoke: {name:'Smoke spread', radius:2},
};

export const clearanceSteps = [
  'Isolate machine', 'Confirm work authorization', 'Confirm area clear',
  'Maintenance complete', 'Manager release',
];

const zoneAliases = {
  cnc:['cnc machining', 'cnc bay', 'सीएनसी क्षेत्र', 'सीएनसी विभाग'],
  press:['press bay', 'press line', 'प्रेस क्षेत्र', 'प्रेस विभाग'],
  assembly:['assembly line', 'असेंबली लाइन', 'जोडणी विभाग'],
  quality:['quality & inspection', 'quality zone', 'गुणवत्ता क्षेत्र', 'गुणवत्ता विभाग'],
  maintenance:['maintenance workshop', 'मेंटेनेंस वर्कशॉप', 'देखभाल कार्यशाळा'],
  dispatch:['dispatch & standby tooling', 'dispatch & storage', 'dispatch zone', 'डिस्पैच क्षेत्र', 'पाठवणी विभाग'],
};

function matchingZones(text) {
  const value = text.toLowerCase();
  return zones.filter(zone => zoneAliases[zone.id].some(alias => value.includes(alias)));
}

export function incidentZone(incident, machines) {
  const matches = matchingZones(incident.location || '');
  return matches.length === 1 ? matches[0].id
    : machineZone(machines.find(machine => machine.id === incident.machineId));
}

export function floorImpact(data, hazard, origin, absentId) {
  const start = zones.find(zone => zone.id === origin);
  const rule = hazards[hazard];
  const zoneIds = start && rule ? zones.filter(zone =>
    Math.abs(zone.x - start.x) + Math.abs(zone.y - start.y) <= rule.radius).map(zone => zone.id) : [];
  const machines = data.machines.filter(machine => zoneIds.includes(machineZone(machine)));
  const workers = data.workers.filter(worker => worker.attendance === 'Present' &&
    worker.id !== absentId && zoneIds.includes(locationOf(worker)));
  const tasks = data.tasks.filter(task => ['In Progress', 'At Risk'].includes(task.status) &&
    (machines.some(machine => machine.id === task.machineId) || workers.some(worker => worker.id === task.workerId)));
  return {zoneIds, machines, workers, tasks};
}

export const transcripts = {
  English: 'Oil spill near M-05 in the Press bay.',
  Hindi: 'मेंटेनेंस वर्कशॉप में आग दिख रही है।',
  Marathi: 'सीएनसी विभागात M-02 जवळ सुरक्षा हेल्मेट नाही.',
};

export const reportKinds = {
  'Fire': {severity:'High', words:['fire', 'आग']},
  'Smoke': {severity:'High', words:['smoke', 'धुआं', 'धुआँ', 'धूर']},
  'Liquid spill': {severity:'Medium', words:['spill', 'तेल रिसाव', 'तेल गळती']},
  'PPE concern': {severity:'Medium', words:['helmet', 'ppe', 'हेल्मेट']},
};

/** @typedef {{kind: string, severity: string, location: string, machineId: string, description: string, language: string}} ReportDraft */
/** @returns {ReportDraft} */
export function parseReport(text, language, machines) {
  const description = text.trim();
  const normalized = description.toLowerCase();
  const kinds = Object.entries(reportKinds).filter(([, rule]) => rule.words.some(word =>
    /^[a-z]+$/.test(word) ? new RegExp(`\\b${word}\\b`).test(normalized) : normalized.includes(word)));
  const locations = matchingZones(normalized);
  const ids = [...new Set(normalized.match(/\bm-[a-z0-9]+\b/g) ?? [])];
  const machine = ids.length === 1 ? machines.find(item => item.id.toLowerCase() === ids[0]) : null;
  const conflictingZone = machine && locations.length === 1 && machineZone(machine) &&
    machineZone(machine) !== locations[0].id;
  return {
    kind: kinds.length === 1 ? kinds[0][0] : '',
    severity: kinds.length === 1 ? kinds[0][1].severity : '',
    location: locations.length === 1 && !conflictingZone ? locations[0].name : '',
    machineId: conflictingZone ? '' : machine?.id ?? '',
    description,
    language: Object.hasOwn(transcripts, language) ? language : '',
  };
}
