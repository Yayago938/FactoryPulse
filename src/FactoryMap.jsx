import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {active} from './logic.js';
import {floorImpact, incidentZone, locationOf, machineZone, zones} from './floorModel.js';
import {FloorScenario, useScenario} from './SimulationLab.jsx';

export default function FactoryMap({data, change}) {
  const {scenario} = useScenario();
  const [selected, setSelected] = useState('');
  const present = data.workers.filter(worker => worker.attendance === 'Present' && worker.id !== scenario.absentId);
  const located = present.filter(worker => zones.some(zone => zone.id === locationOf(worker))).length;
  const impact = floorImpact(data, scenario.hazard, scenario.origin, scenario.absentId);
  const floor = zones.map(zone => {
    const machines = data.machines.filter(machine => machineZone(machine) === zone.id);
    const workers = present.filter(worker => locationOf(worker) === zone.id);
    const tasks = data.tasks.filter(task => active(task) && machines.some(machine => machine.id === task.machineId));
    const incidents = data.incidents.filter(incident => incident.status !== 'Resolved' &&
      incidentZone(incident, data.machines) === zone.id);
    return {...zone, workers, machines, tasks, incidents};
  });
  const detail = floor.find(zone => zone.id === (selected || scenario.origin));
  const unmapped = data.incidents.filter(incident => incident.status !== 'Resolved' && !incidentZone(incident, data.machines));
  return <div className="page factoryMapPage">
    <div className="pageTitle"><div><h1>Factory floor twin</h1>
      <p>Inspect machines, people, work orders, and incident locations on the simulated floor.</p></div></div>
    <div className="floorLayout" id="floor-view">
      <section className="panel floorPanel">
        <div className="panelhead"><div><h2>Factory floor</h2>
          <p className="muted">Select a zone to inspect its records.</p></div>
          <span className="floorCount">{located} of {present.length} present workers located</span></div>
        <div className="floorLegend"><span>Worker density</span><i className="heatSwatch level0"/> 0
          <i className="heatSwatch level1"/> 1 <i className="heatSwatch level2"/> 2 <i className="heatSwatch level3"/> 3+</div>
        <div className="floorGrid labFloorGrid" aria-label="Factory floor zones">
          {floor.map(zone => {
            const affected = impact.zoneIds.includes(zone.id);
            return <button type="button" key={zone.id} aria-pressed={detail?.id === zone.id}
              className={`floorZone level${Math.min(3,zone.workers.length)} ${detail?.id === zone.id ? 'selected' : ''} ${affected ? 'labAffectedZone' : ''}`}
              onClick={() => setSelected(zone.id)}>
              <span className="zoneText"><b>{zone.name}</b>
                <small>{zone.machines.map(machine => machine.id).join(' · ') || 'No machines'}</small>
                <small>{zone.workers.length} present · {zone.tasks.length} active tasks · {zone.incidents.length} open incidents</small>
                {affected && <small className="labZoneStatus">{zone.id === scenario.origin ? 'Hazard origin' : 'Affected zone'}</small>}
              </span>
            </button>;
          })}
        </div>
        <p className="floorFootnote">Heat intensity represents present worker count. Locations use demo records maintained by hand.</p>
        {!!unmapped.length && <p className="floorFootnote">{unmapped.length} open incident{unmapped.length === 1 ? '' : 's'} with no mapped zone.</p>}
      </section>
      <aside className="panel floorInspector">
        <h2>{detail?.name || 'Select a zone'}</h2>
        {detail && <dl className="labAffected">
          <div><dt>Machines</dt><dd>{detail.machines.map(machine => `${machine.id} ${machine.name} (${machine.status})`).join(', ') || 'None'}</dd></div>
          <div><dt>Present workers</dt><dd>{detail.workers.map(worker => worker.name).join(', ') || 'None'}</dd></div>
          <div><dt>Active tasks</dt><dd>{detail.tasks.map(task => `${task.id} ${task.product}`).join(', ') || 'None'}</dd></div>
          <div><dt>Open incidents</dt><dd>{detail.incidents.length ? detail.incidents.map(incident =>
            <Link key={incident.id} to="/safety">{incident.id} · {incident.title}<br/></Link>) : 'None'}</dd></div>
        </dl>}
      </aside>
    </div>
    <FloorScenario data={data}/>
    <section className="panel floorDirectory">
      <div className="panelhead"><div><h2>Manage worker locations</h2>
        <p className="muted">Update a worker’s simulated location to change the heatmap immediately.</p></div></div>
      <div className="tableWrap"><table>
        <thead><tr><th>Worker</th><th>Attendance</th><th>Factory zone</th></tr></thead>
        <tbody>{data.workers.map(worker => <tr key={worker.id}>
          <td><b>{worker.name}</b><small>{worker.id} · {worker.role}</small></td>
          <td>{worker.attendance}</td>
          <td><label className="srOnly" htmlFor={`zone-${worker.id}`}>Location for {worker.name}</label>
            <select id={`zone-${worker.id}`} value={locationOf(worker) || ''} onChange={event => {
              const zone = event.target.value;
              change(`Updated simulated location for ${worker.name}`, draft => {
                const item = draft.workers.find(record => record.id === worker.id);
                if (item) item.locationZone = zone || null;
              });
            }}>
              <option value="">Not assigned</option>
              {zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
            </select>
          </td>
        </tr>)}</tbody>
      </table>{!data.workers.length && <p className="muted">No workers have been registered.</p>}</div>
    </section>
  </div>;
}
