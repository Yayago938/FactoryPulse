import React, {createContext, useContext, useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {acousticSamples, analyzeAcoustics, PEAK_THRESHOLD, SAMPLE_LENGTH, SAMPLE_RATE, WEAR_THRESHOLD} from './acoustics.js';
import {active, byId} from './logic.js';
import {emptyScenario, forecast, pairKey, presets, REROUTE_SETUP} from './forecast.js';
import {clearanceSteps, floorImpact, hazards, machineZone, zoneName, zones} from './floorModel.js';
import {fatigue, optimizeShift, pairingChecks, rerouteOptions} from './planning.js';
import './simulation.css';

const ScenarioContext = createContext(null);
export const useScenario = () => useContext(ScenarioContext);

export function ScenarioProvider({children}) {
  const [scenario, setScenario] = useState(emptyScenario);
  const update = values => setScenario(current => ({...current, ...values, preset:'custom'}));
  const load = preset => setScenario({...emptyScenario, ...presets[preset].values, preset});
  return <ScenarioContext.Provider value={{scenario, update, load}}>{children}</ScenarioContext.Provider>;
}

export function LabPanel({id, title, description, children}) {
  return <section className="panel labPanel" id={id} aria-labelledby={`${id}-title`}>
    <div className="labPanelHeader">
      <div><h2 id={`${id}-title`}>{title}</h2>{description && <p>{description}</p>}</div>
      <span className="labPill">Simulation</span>
    </div>
    {children}
  </section>;
}

export function LabSelect({label, value, onChange, options, blank}) {
  return <label className="field">{label}
    <select value={value} onChange={event => onChange(event.target.value)}>
      {blank !== undefined && <option value="">{blank}</option>}
      {options.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
    </select>
  </label>;
}

export function acousticExposure(data, machineId) {
  const machine = byId(data.machines, machineId);
  const task = data.tasks.find(item => active(item) && item.machineId === machine?.id);
  return {
    hazard:'isolation', origin:machineZone(machine) || '', clearanceMachineId:machine?.id || '', cleared:0,
    taskId:task?.id || '', downtime:120, delay:30, target:null, reroute:'',
  };
}

const assetOptions = assets => assets.map(asset => [asset.id, `${asset.id} · ${asset.name}`]);
const taskOptions = tasks => tasks.map(task => [task.id, `${task.id} · ${task.product}`]);
const presetOptions = Object.entries(presets).map(([id, preset]) => [id, preset.name]);

const pages = [
  ['▤','Acoustic machine stethoscope','Compare synthetic machine signals, count cycles, and send a finding for maintenance review.','/machines#acoustics'],
  ['♙','Fatigue & skill-graph optimizer','Test shift coverage when a qualified operator is absent or has a high demo fatigue score.','/workers#optimizer'],
  ['◎','Spatial floor twin','Set a hazard origin, trace affected resources, and step through simulated clearance.','/factory-map#floor-scenario'],
  ['◇','Vernacular hazard & PPE co-pilot','Review structured incident drafts from English, Hindi, and Marathi reports or a fixed PPE finding.','/safety#hazard-copilot'],
  ['▥','What-if bottleneck debugger','Compare deadline output and recovery for a disruption, maintenance delay, or reroute.','/production#bottleneck'],
];

export function LabHome() {
  const {scenario, load} = useScenario();
  const navigate = useNavigate();
  const launch = () => { load('bearing'); navigate('/machines#acoustics'); };
  return <div className="page labHome">
    <div className="labHero">
      <div>
        <h1>Simulation Lab</h1>
        <p>Follow one simulated CNC bearing finding from machine review to shift handover.</p>
        <div className="labActions">
          <button className="btn" onClick={launch}>Start bearing review drill</button>
          <button className="btn labLight" onClick={() => load('baseline')}>Reset scenario</button>
        </div>
      </div>
      <div className="labHeroRoute" aria-label="Bearing review workflow">
        <span>Machine sample</span><span>Maintenance review</span><span>Floor impact</span>
        <span>Production recovery</span><span>Shift handover</span>
      </div>
    </div>
    <p role="status" className="labState">Current scenario: <b>{presets[scenario.preset]?.name || 'Custom'}</b></p>
    <div className="labCards">{pages.map(([icon, title, description, to]) => <Link className="panel labCard" to={to} key={to}>
      <span className="labIcon" aria-hidden="true">{icon}</span>
      <div><h2>{title}</h2><p>{description}</p></div>
      <span aria-hidden="true">↗</span>
    </Link>)}</div>
  </div>;
}

function Plot({label, points, minimum, maximum, ticks, markers = []}) {
  const x = index => 42 + index / Math.max(1, points.length - 1) * 307;
  const y = value => 100 - (value - minimum) / (maximum - minimum) * 88;
  const line = points.map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  return <figure className="labPlot">
    <figcaption>{label}</figcaption>
    <svg viewBox="0 0 360 125" role="img" aria-label={`${label}. ${ticks.join(', ')}. Range ${minimum} to ${maximum}.`}>
      {[maximum, (maximum + minimum) / 2, minimum].map(value => <g key={value}>
        <line x1="42" x2="349" y1={y(value)} y2={y(value)} className="labGridline"/>
        <text x="37" y={y(value) + 4} textAnchor="end">{Number(value.toFixed(2))}</text>
      </g>)}
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth="1.5"/>
      {markers.map(index => <circle key={index} r="3" cx={x(index)} cy={y(points[index])} className="labPeak"/>)}
      {ticks.map((tick, index) => <text key={tick} x={42 + index / (ticks.length - 1) * 307} y="119" textAnchor={['start','middle','end'][index]}>{tick}</text>)}
    </svg>
  </figure>;
}

export function AcousticPanel({data}) {
  const {scenario, update} = useScenario();
  const machine = byId(data.machines, scenario.machineId);
  const task = data.tasks.find(item => active(item) && item.machineId === machine?.id);
  const signal = useMemo(() => analyzeAcoustics(scenario.sample), [scenario.sample]);
  const band = signal.bandPeak.toFixed(3);
  const issue = `Simulated acoustic sample: ${acousticSamples[scenario.sample]}. ${band} peak amplitude in 180–260 Hz (review threshold ${WEAR_THRESHOLD}). Inspect before drawing a fault conclusion.`;
  return <LabPanel id="acoustics" title="Acoustic machine stethoscope"
    description="Simulated acoustic sample · Deterministic signals generated in code.">
    <div className="labControls">
      <LabSelect label="Machine for acoustic sample" value={machine?.id ?? ''} blank="Choose a machine"
        options={assetOptions(data.machines)} onChange={id => update({machineId:id})}/>
      <LabSelect label="Synthetic signal" value={scenario.sample} onChange={sample => update({sample})}
        options={Object.entries(acousticSamples)}/>
    </div>
    {machine ? <>
      <div className="labPlots">
        <Plot label="Waveform · normalized amplitude" points={signal.waveform} minimum={-1.2} maximum={1.2}
          ticks={['0 ms','500 ms','1,000 ms']} markers={signal.peaks}/>
        <Plot label="Spectrum · normalized amplitude" points={signal.spectrum} minimum={0} maximum={0.5}
          ticks={['0 Hz','256 Hz','512 Hz']}/>
      </div>
      <div className={`labFinding ${signal.flagged ? 'isFlagged' : ''}`} role="status">
        <b>{signal.flagged ? 'Maintenance review suggested' : 'Below the demo review threshold'}</b>
        <p>Largest amplitude in 180–260 Hz: {band}. Review triggers at ≥ {WEAR_THRESHOLD}.</p>
        {scenario.sample === 'cycle' && <p><b>{signal.peaks.length} estimated units</b> at one unit per detected peak.
          {' '}{task ? `${task.id} has ${task.completed} / ${task.target} units recorded.` : 'No active task on this machine.'}
          {' '}The estimate is read-only.</p>}
      </div>
      <p className="labMethod">{SAMPLE_RATE} Hz sampling · {SAMPLE_LENGTH} samples · 1-second rectangular window ·
        one-sided direct DFT, 1 Hz bins. Cycle peaks use amplitude ≥ {PEAK_THRESHOLD} and 120 ms minimum separation.</p>
      {signal.flagged && <div className="labActions">
        <Link className="btn" to="/maintenance#machine-issue" state={{acousticDraft:{machineId:machine.id, issue}}}>Review maintenance ticket</Link>
        <Link className="btn outline" to="/factory-map#floor-scenario"
          onClick={() => update(acousticExposure(data, machine.id))}>Simulate floor impact</Link>
      </div>}
    </> : <p className="empty">Choose an asset to associate with this synthetic sample.</p>}
  </LabPanel>;
}

export function OptimizerPanel({data, change}) {
  const {scenario, update} = useScenario();
  const [shift, setShift] = useState(data.shifts[0]?.id || '');
  const [review, setReview] = useState(false);
  const [undo, setUndo] = useState(null);
  const rows = optimizeShift(data, shift, {absentId:scenario.absentId, highId:scenario.highId});
  const baseline = optimizeShift(data, shift);
  const covered = rows.filter(row => row.match).length;
  const workers = data.workers.filter(worker => worker.shiftId === shift);
  const proposals = rows.filter(({task, machine, match}) => match &&
    (task.workerId !== match.worker.id || task.machineId !== machine.id));
  const stress = Boolean(scenario.absentId || scenario.highId);

  function apply() {
    change('Applied an advisory shift rotation', draft => {
      for (const {task, machine, match} of proposals) {
        const record = byId(draft.tasks, task.id);
        if (!record || record.status === 'Completed' ||
          pairingChecks(draft, record, byId(draft.machines, machine.id), byId(draft.workers, match.worker.id)).length) {
          throw Error('A proposed assignment is no longer eligible. Recompute the shift plan.');
        }
        record.workerId = match.worker.id;
        record.machineId = machine.id;
      }
    });
    setUndo(proposals.map(({task, machine, match}) => ({
      id:task.id, machineId:task.machineId, workerId:task.workerId, nextMachine:machine.id, nextWorker:match.worker.id,
    })));
    setReview(false);
  }

  function undoRotation() {
    change('Undid the advisory shift rotation', draft => {
      for (const previous of undo) {
        const task = byId(draft.tasks, previous.id);
        if (!task || task.status === 'Completed' || task.workerId !== previous.nextWorker ||
          task.machineId !== previous.nextMachine ||
          draft.tasks.some(other => other.id !== task.id && other.status !== 'Completed' &&
            ((previous.workerId && other.workerId === previous.workerId) ||
             (previous.machineId && other.machineId === previous.machineId)))) {
          throw Error('Another task change conflicts with undo. Review the current assignments.');
        }
        task.workerId = previous.workerId;
        task.machineId = previous.machineId;
      }
    });
  }

  return <LabPanel id="optimizer" title="Fatigue & skill-graph shift optimizer"
    description="Compare advisory coverage and proposed rotations using the current task and skill records.">
    <div className="labControls">
      <LabSelect label="Planning shift" value={shift} onChange={value => {setShift(value); setReview(false);}}
        options={data.shifts.map(item => [item.id, `${item.name} · ${item.start}–${item.end}`])}/>
      <LabSelect label="Simulate absence" value={scenario.absentId} blank="No simulated absence"
        options={assetOptions(data.workers)} onChange={absentId => {update({absentId}); setReview(false);}}/>
      <LabSelect label="Simulate high fatigue" value={scenario.highId} blank="Use seeded workload"
        options={assetOptions(data.workers)} onChange={highId => {update({highId}); setReview(false);}}/>
    </div>
    <p className="labFinding" role="status"><b>Baseline {baseline.filter(row => row.match).length}/{rows.length} covered → Scenario {covered}/{rows.length} covered</b>
      {' '}· {rows.length - covered} unfilled</p>
    <div className="labList">{rows.map(({task, machine, match, reason}) => <div key={task.id} className="labListRow">
      <div><b>{task.id} · {task.product}</b><small>{machine?.id || 'No machine slot'}</small></div>
      {match ? <div><b>{task.workerId && task.workerId !== match.worker.id ? 'Proposed rotation to ' : ''}{match.worker.name}</b>
        <small>Score {match.score.total} · Skill +{match.score.skill} · Shift +{match.score.availability} ·
          Continuity +{match.score.continuity} · Fatigue −{match.score.penalty}</small></div>
        : <div><b>Unfilled</b><small>{reason}</small></div>}
    </div>)}</div>
    {!rows.length && <p className="empty">No open tasks in this shift.</p>}
    <details className="labDetails"><summary>Worker workload and matching method</summary>
      <p>Demo fatigue = min(100, 6 × assigned hours + 8 × consecutive shifts).
        Eligible workers must be present, qualified, unreserved and in the task’s shift.
        Existing machine assignments are fixed. Unassigned slots get the first eligible unused idle machine by ID in deadline order.
        Min-cost flow matches the most slots, then maximizes their total score.</p>
      <div className="labList">{workers.map(worker => {
        const load = fatigue(worker, scenario.highId);
        return <div className="labListRow" key={worker.id}>
          <div><b>{worker.name}</b><small>{worker.skills.join(', ') || 'No skills listed'} · {worker.id === scenario.absentId ? 'Simulated absence' : worker.attendance}</small></div>
          <div><b>Fatigue {load.score}/100</b><small>{load.assignedHours} assigned hours · {load.consecutiveShifts} consecutive shifts</small></div>
        </div>;
      })}</div>
      {!workers.length && <p>No workers on this shift.</p>}
    </details>
    <div className="labActions">
      {!!proposals.length && !review && <button className="btn outline" onClick={() => setReview(true)}>Review proposed assignments</button>}
      {review && !!proposals.length && <>
        <button className="btn" onClick={apply}>Confirm {proposals.length} demo assignment{proposals.length === 1 ? '' : 's'}</button>
        <button className="btn ghost" onClick={() => setReview(false)}>Cancel</button>
      </>}
      {undo && undo.some(item => byId(data.tasks, item.id)?.workerId === item.nextWorker &&
        byId(data.tasks, item.id)?.machineId === item.nextMachine) &&
        <button className="btn ghost" onClick={undoRotation}>Undo last rotation</button>}
      {stress && <Link to="/production#bottleneck">Check production impact →</Link>}
    </div>
  </LabPanel>;
}

export function FloorScenario({data, compact = false}) {
  const {scenario, update, load} = useScenario();
  const navigate = useNavigate();
  const impact = floorImpact(data, scenario.hazard, scenario.origin, scenario.absentId);
  const machineId = scenario.clearanceMachineId;
  const rule = hazards[scenario.hazard];
  const activeHazard = Boolean(rule && impact.zoneIds.length);
  function changeHazard(values) {
    update({...values, clearanceMachineId:'', cleared:0, reroute:''});
  }
  function model(task, pairing) {
    update({taskId:task.id, target:scenario.taskId === task.id ? scenario.target : null, reroute:pairKey(pairing)});
    navigate('/production#bottleneck');
  }
  return <LabPanel id={compact ? 'impact-scenario' : 'floor-scenario'} title={compact ? 'Scenario impact overlay' : 'Spatial floor twin & clearance'}
    description="Modeled zone exposure and human-confirmed demo clearance.">
    <div className="labControls">
      <LabSelect label="Simulated hazard" value={scenario.hazard} onChange={hazard => changeHazard({hazard})}
        options={Object.entries(hazards).map(([id, value]) => [id, value.name])} blank="No active scenario"/>
      <LabSelect label="Hazard origin zone" value={scenario.origin} onChange={origin => changeHazard({origin})}
        options={zones.map(zone => [zone.id, zone.name])} blank="Choose origin"/>
    </div>
    {activeHazard ? <>
      <div className="labFinding isFlagged" role="status">
        <b>{rule.name} · {zoneName(scenario.origin)} · {impact.zoneIds.length} affected zone{impact.zoneIds.length === 1 ? '' : 's'}</b>
        <p>Include zones within {rule.radius} orthogonal step{rule.radius === 1 ? '' : 's'} of the origin on the 3 × 2 floor grid.</p>
      </div>
      <dl className="labAffected">
        <div><dt>Zones</dt><dd>{impact.zoneIds.map(zoneName).join(', ')}</dd></div>
        <div><dt>Present workers</dt><dd>{impact.workers.map(worker => worker.name).join(', ') || 'None in affected zones'}</dd></div>
        <div><dt>Machines</dt><dd>{impact.machines.map(machine => machine.id).join(', ') || 'None in affected zones'}</dd></div>
        <div><dt>Active tasks</dt><dd>{impact.tasks.map(task => task.id).join(', ') || 'No active tasks affected'}</dd></div>
      </dl>
      {impact.tasks.map(task => {
        const pair = rerouteOptions(data, task, {blockedZones:impact.zoneIds, absentId:scenario.absentId})[0];
        return <div className="labListRow" key={task.id}>
          <div><b>{task.id} · {task.product}</b><small>{pair
            ? `Compatible reroute: ${pair.machine.id} with ${pair.worker.name}`
            : 'No feasible reroute outside the affected zones.'}</small></div>
          {pair && <button className="btn outline" onClick={() => model(task, pair)}>Forecast this reroute</button>}
        </div>;
      })}
      {!compact && <details key={scenario.hazard + scenario.origin} className="labDetails" open={Boolean(machineId)}>
        <summary>Simulated LOTO clearance · {scenario.cleared}/{clearanceSteps.length} steps</summary>
        <LabSelect label="Checklist machine" value={machineId} options={assetOptions(impact.machines)}
          blank="Choose affected machine" onChange={clearanceMachineId => update({clearanceMachineId, cleared:0})}/>
        {!impact.machines.length && <p>No mapped machine in the affected zones.</p>}
        {impact.machines.some(machine => machine.id === machineId) && <ol className="labChecklist">
          {clearanceSteps.map((step, index) => <li key={step}>
            <label><input type="checkbox" checked={index < scenario.cleared} disabled={index > scenario.cleared}
              onChange={() => update({cleared:index < scenario.cleared ? index : index + 1})}/>
              <span>{step}<small>{index < scenario.cleared ? 'Confirmed' : 'Incomplete'}</small></span>
            </label>
          </li>)}
        </ol>}
        <p>Training checklist only. Checking or clearing a step changes the scenario record.</p>
      </details>}
    </> : <p className="empty">Choose a hazard and origin to see affected resources.</p>}
    <div className="labActions">
      <button className="btn ghost" onClick={() => load('baseline')}>Reset scenario</button>
      {!compact && <Link to="/factory-map#floor-view">Inspect 2D floor view ↑</Link>}
      <Link to={compact ? '/factory-map#floor-scenario' : '/impact#impact-scenario'}>{compact ? 'Open floor twin' : 'Trace relationships on Impact Map'} →</Link>
    </div>
  </LabPanel>;
}

const completionLabel = result => result.completion === null ? 'Beyond modeled shift' : `${result.completion} min`;

function ForecastBars({label, result, deadline}) {
  const fraction = deadline > 0 ? Math.min(1, result.availableAt / deadline) : 0;
  return <div className="labBarRow">
    <span>{label}</span>
    <div className="labBar" aria-hidden="true"><span style={{width:`${fraction * 100}%`}}/></div>
    <b>{Number.isFinite(result.availableAt) ? `${Math.min(deadline, result.availableAt)} min blocked` : 'Blocked throughout'}</b>
  </div>;
}

export function ForecastPanel({data}) {
  const {scenario, update, load} = useScenario();
  const tasks = data.tasks.filter(task => task.status !== 'Completed');
  const task = byId(tasks, scenario.taskId);
  const result = forecast(data, task, scenario);
  const [invalid, setInvalid] = useState('');
  const numberInput = (key, label, value, minimum, maximum) => <label className="field">{label}
    <input key={`${scenario.preset}:${task?.id}:${key}:${value}`} type="number"
      min={minimum} max={maximum} step="1" defaultValue={value} onBlur={event => {
        const next = event.target.valueAsNumber;
        if (!Number.isInteger(next) || next < minimum || next > maximum) {
          setInvalid(`${label} must be a whole number from ${minimum} to ${maximum}.`);
          event.target.value = value;
        } else {
          setInvalid('');
          if (next !== value) update({[key]:next});
        }
      }} onKeyDown={event => {if (event.key === 'Enter') event.currentTarget.blur();}}/>
  </label>;
  return <LabPanel id="bottleneck" title="What-if bottleneck debugger"
    description="Compare a fixed-rate, one-minute simulation of the selected work order.">
    <div className="labControls">
      <LabSelect label="Forecast preset" value={scenario.preset === 'custom' ? '' : scenario.preset}
        options={presetOptions} blank="Custom scenario" onChange={preset => {if (preset) {load(preset); setInvalid('');}}}/>
      <LabSelect label="Work order" value={task?.id || ''} options={taskOptions(tasks)} blank="Choose a work order"
        onChange={taskId => {update({taskId, target:null, reroute:''}); setInvalid('');}}/>
      <LabSelect label="Forecast worker absence" value={scenario.absentId} options={assetOptions(data.workers)}
        blank="No simulated absence" onChange={absentId => update({absentId})}/>
      {numberInput('downtime', 'Downtime (min)', scenario.downtime, 0, 720)}
      {numberInput('delay', 'Maintenance delay (min)', scenario.delay, 0, 720)}
      {task && numberInput('target', 'Scenario unit target', result?.target ?? task.target, Math.max(1, Math.ceil(task.completed)), Math.max(1000000, Math.ceil(task.target)))}
    </div>
    <p className="labMethod">Numeric changes apply when you leave the field or press Enter.</p>
    {invalid && <p role="alert" className="labFinding isFlagged">{invalid}</p>}
    {!result ? <p className="empty">{task ? 'The order needs valid task dates, a positive target, and a valid shift window.' : 'Choose an open order to calculate a forecast.'}</p> : <>
      <LabSelect label="Reroute choice" value={result.selected ? scenario.reroute : ''} blank="Keep current assignment"
        options={result.options.length ? [['auto','Use first eligible reroute'], ...result.options.map(pair =>
          [pairKey(pair), `${pair.machine.id} · ${pair.worker.name}`])] : []} onChange={reroute => update({reroute})}/>
      {!result.options.length && <p className="labMethod">No feasible alternative machine and worker pair.</p>}
      {scenario.reroute && !result.selected && <p className="labFinding isFlagged" role="status">The selected reroute is no longer eligible. Forecast uses the current assignment.</p>}
      <div className="tableWrap labForecastTable"><table><thead><tr><th>Measure</th><th>Baseline</th><th>Scenario</th></tr></thead>
        <tbody>
          <tr><th scope="row">Time to target</th><td>{completionLabel(result.baseline)}</td><td>{completionLabel(result.scenario)}</td></tr>
          <tr><th scope="row">Units at deadline</th><td>{result.baseline.unitsAtDeadline} / {task.target}</td><td>{result.scenario.unitsAtDeadline} / {result.target}</td></tr>
          <tr><th scope="row">Bottleneck</th><td>{result.baseline.causes[0] || 'Fixed production rate'}</td><td>{result.scenario.causes[0] || 'Fixed production rate'}</td></tr>
        </tbody>
      </table></div>
      <div className="labTimeline" aria-label="Blocked time from snapshot to deadline">
        <b>Blocked time before deadline · {result.deadline} min window</b>
        <ForecastBars label="Baseline" result={result.baseline} deadline={result.deadline}/>
        <ForecastBars label="Scenario" result={result.scenario} deadline={result.deadline}/>
      </div>
      <div className="labFinding" aria-live="polite">
        <b>Why this changed</b>
        <p>{result.without.causes.join('. ') || 'The current assignment can run at the planned rate.'}
          {result.selected && ` Rerouting to ${result.selected.machine.id} with ${result.selected.worker.name} incurs ${REROUTE_SETUP} minutes of setup.`}
          {result.target !== task.target && ` The scenario target is ${result.target - task.target > 0 ? 'raised' : 'lowered'} to ${result.target} units.`}</p>
        <p>{result.potential
          ? `Feasible reroute versus keeping the assignment: ${result.potential.unitsAtDeadline - result.without.unitsAtDeadline >= 0 ? '+' : ''}${result.potential.unitsAtDeadline - result.without.unitsAtDeadline} units at deadline.`
          : 'No feasible reroute to compare.'}</p>
        {result.potential && <p>Time to target without reroute: {completionLabel(result.without)}. With reroute: {completionLabel(result.potential)}.</p>}
      </div>
      <p className="labMethod">Fixed rate {result.rate.toFixed(2)} units/min from the original target and planned task duration.
        The snapshot uses recorded output at the planned rate. {result.runway} shift minutes remain.
        Resource reservations are exclusive throughout this forecast. The model uses one shift, no breaks, no random failures,
        and an equal rate on compatible equipment. An affected assignment stays blocked until the modeled outage ends.</p>
      <Link className="btn outline" to="/reports">Open shift handover →</Link>
    </>}
  </LabPanel>;
}

export function scenarioHandover(data, scenario) {
  const task = data.tasks.find(item => item.id === scenario.taskId && item.status !== 'Completed');
  const model = forecast(data, task, scenario);
  const impact = floorImpact(data, scenario.hazard, scenario.origin, scenario.absentId);
  const machine = byId(data.machines, scenario.machineId);
  const signal = analyzeAcoustics(scenario.sample);
  return [
    '', 'SIMULATION LAB / ADVISORY HANDOVER',
    machine && signal.flagged && `Acoustic review: ${machine.id} · ${acousticSamples[scenario.sample]} · band peak ${signal.bandPeak.toFixed(3)}.`,
    impact.zoneIds.length > 0 && `Floor exposure: ${impact.zoneIds.map(zoneName).join(', ')}. Affected tasks: ${impact.tasks.map(item => item.id).join(', ') || 'none'}.`,
    scenario.clearanceMachineId && `Simulated clearance ${scenario.clearanceMachineId}: ${scenario.cleared}/${clearanceSteps.length}. Open steps: ${clearanceSteps.slice(scenario.cleared).join(', ') || 'none'}.`,
    model && `${task.id} forecast at deadline: baseline ${model.baseline.unitsAtDeadline} units · scenario ${model.scenario.unitsAtDeadline}/${model.target} units · completion ${completionLabel(model.scenario)}.`,
    model?.selected && `Advisory reroute: ${model.selected.machine.id} with ${model.selected.worker.name}; ${REROUTE_SETUP} min setup.`,
  ].filter(item => typeof item === 'string').join('\n');
}
