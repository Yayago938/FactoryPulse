import React, {useEffect, useState} from 'react';
import {LabPanel, LabSelect} from './SimulationLab.jsx';
import {parseReport, reportKinds, transcripts} from './floorModel.js';
import {byId, uid} from './logic.js';

export default function HazardCopilot({data, change, ppeFinding}) {
  const [language, setLanguage] = useState('English');
  const [transcript, setTranscript] = useState('');
  const [source, setSource] = useState('Typed report');
  const [draft, setDraft] = useState(null);
  const [last, setLast] = useState(null);
  const incident = byId(data.incidents, last?.id);
  const canUndo = incident && JSON.stringify(incident) === JSON.stringify(last);

  useEffect(() => {
    if (!ppeFinding) return;
    const description = `Fixed PPE example: ${ppeFinding.title}. Supervisor review required.`;
    setLanguage('English');
    setTranscript(description);
    setSource('Fixed PPE example');
    setDraft({kind:'PPE concern', severity:'Medium', location:'', machineId:'', language:'English', description, reportedBy:''});
    document.getElementById('hazard-copilot')?.scrollIntoView({block:'start'});
  }, [ppeFinding]);

  function editTranscript(value) {
    setTranscript(value);
    setSource('Typed report');
    setDraft(null);
  }
  function loadExample() {
    setTranscript(transcripts[language]);
    setSource('Simulated voice transcript');
    setDraft({...parseReport(transcripts[language], language, data.machines), reportedBy:''});
  }
  function edit(field, value) {
    setDraft(current => ({...current, [field]:value}));
  }
  function submit(event) {
    event.preventDefault();
    if (!draft.kind || !draft.severity || !draft.location.trim() || !draft.description.trim() ||
        !draft.language || !draft.machineId || !byId(data.workers, draft.reportedBy)) return;
    const record = {
      id:uid('I'), title:draft.kind, description:draft.description.trim(), severity:draft.severity,
      location:draft.location.trim(), machineId:draft.machineId === 'none' ? null : draft.machineId,
      reportedBy:draft.reportedBy, reportedAt:new Date().toISOString(), status:'Open', notes:'',
      analysisMode:source, reportLanguage:draft.language, originalTranscript:transcript,
    };
    change(`Submitted reviewed demo hazard report ${record.id}`, records => records.incidents.unshift(record));
    setLast(record);
    setDraft(null);
  }

  return <LabPanel id="hazard-copilot" title="Vernacular hazard & PPE co-pilot"
    description="Review incident drafts from typed reports, simulated voice transcripts, or fixed PPE findings.">
    <div className="labActions">
      <LabSelect label="Report language" value={language} onChange={value => {setLanguage(value); setDraft(null);}}
        options={Object.keys(transcripts).map(name => [name, ({Hindi:'Hindi (हिन्दी)',Marathi:'Marathi (मराठी)'})[name] || name])}/>
      <button className="btn outline" onClick={loadExample}>Load example transcript</button>
      <a href="#image-scan">Open fixed-result PPE scan →</a>
    </div>
    <div className="labReviewGrid">
      <div>
        <label className="field">Original transcript <textarea value={transcript} maxLength={2000} rows={5}
          placeholder="Enter a hazard report or load an example." onChange={event => editTranscript(event.target.value)}/></label>
        <p className="labMethod">{source}. English, Hindi, and Marathi examples use preset text.
          Draft rules match literal hazard and zone terms and registered machine IDs. Review all suggestions for context.</p>
        <button className="btn" disabled={!transcript.trim()} onClick={() =>
          setDraft({...parseReport(transcript, language, data.machines), reportedBy:''})}>Extract draft</button>
      </div>
      {draft ? <form className="labDraft" onSubmit={submit}>
        <h3>Review extracted incident</h3>
        <div className="labControls">
          <LabSelect label="Hazard type" value={draft.kind} blank="Needs review" onChange={value => edit('kind', value)}
            options={[...Object.keys(reportKinds), 'Other hazard'].map(value => [value,value])}/>
          <LabSelect label="Severity suggestion" value={draft.severity} blank="Needs review" onChange={value => edit('severity', value)}
            options={['Low','Medium','High'].map(value => [value,value])}/>
          <label className="field">Incident location <input required placeholder="Needs review" value={draft.location}
            onChange={event => edit('location', event.target.value)}/></label>
          <LabSelect label="Affected machine" value={draft.machineId} blank="Needs review" onChange={value => edit('machineId', value)}
            options={[['none','Confirm no machine linked'], ...data.machines.map(machine => [machine.id, `${machine.id} · ${machine.name}`])]}/>
          <LabSelect label="Reviewed language" value={draft.language} blank="Needs review" onChange={value => edit('language', value)}
            options={Object.keys(transcripts).map(value => [value,value])}/>
          <LabSelect label="Report reviewed by" value={draft.reportedBy} blank="Choose a worker" onChange={value => edit('reportedBy', value)}
            options={data.workers.map(worker => [worker.id, worker.name])}/>
        </div>
        <label className="field">Incident description <textarea required value={draft.description}
          onChange={event => edit('description', event.target.value)}/></label>
        <button className="btn" type="submit" disabled={!draft.kind || !draft.severity || !draft.location.trim() ||
          !draft.description.trim() || !draft.language || !draft.machineId || !draft.reportedBy}>Submit reviewed incident</button>
      </form> : <div className="empty">Load an example or extract a draft from your own report.</div>}
    </div>
    {incident && <div className="labActions"><p role="status">Demo incident {incident.id} submitted.</p>
      {canUndo && <button className="btn ghost" onClick={() => change(`Undid demo incident ${last.id}`, records => {
        const current = byId(records.incidents, last.id);
        if (JSON.stringify(current) !== JSON.stringify(last)) throw Error('This incident has been updated.');
        records.incidents = records.incidents.filter(item => item.id !== last.id);
      })}>Undo incident</button>}
    </div>}
  </LabPanel>;
}
