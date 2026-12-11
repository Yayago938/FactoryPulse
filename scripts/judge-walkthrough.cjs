async page => {
  page.setDefaultTimeout(7000);
  const text = async (locator, pattern) => {
    const value = await locator.innerText();
    if (!pattern.test(value)) throw new Error(`Expected ${pattern} in ${value}`);
  };
  const record = () => page.evaluate(() => JSON.parse(localStorage.getItem('factorypulse-v1')));
  const nav = name => page.getByRole('navigation').getByRole('link', {name});
  await page.goto(new URL('/lab', page.url()).href);
  await page.waitForFunction(() => Boolean(localStorage.getItem('factorypulse-v1')));
  const original = await record();
  await page.getByRole('button', {name:'Start bearing review drill'}).click();

  const acoustic = page.getByRole('region', {name:'Acoustic machine stethoscope'});
  await text(acoustic, /Maintenance review suggested/);
  await acoustic.getByLabel('Synthetic signal').selectOption('cycle');
  await text(acoustic, /4 estimated units.*300 \/ 500 units recorded/);
  await acoustic.getByLabel('Synthetic signal').selectOption('bearing');
  await acoustic.getByRole('link', {name:'Review maintenance ticket'}).click();
  const ticketDialog = page.getByRole('dialog', {name:'Report a machine issue'});
  if (await ticketDialog.getByRole('combobox', {name:'Machine', exact:true}).inputValue() !== 'M-02') {
    throw new Error('Acoustic draft lost its machine link');
  }
  const issue = await ticketDialog.getByLabel('Issue').inputValue();
  if (!issue.includes('0.340 peak amplitude')) throw new Error('Acoustic draft lost its measured evidence');
  await ticketDialog.getByRole('button', {name:'Report issue'}).click();
  await page.getByRole('button', {name:'Withdraw demo ticket'}).waitFor();
  await page.getByRole('link', {name:'Continue to floor impact'}).click();

  const floor = page.getByRole('region', {name:'Spatial floor twin & clearance'});
  await text(floor,/Local equipment isolation · CNC machining · 1 affected zone/);
  await text(floor,/Compatible reroute: M-04 with Sanjay Rao/);
  if (await floor.getByRole('checkbox',{name:/Manager release/}).isEnabled()) {
    throw new Error('Manager release should require previous clearance steps');
  }
  await floor.getByRole('checkbox',{name:/Isolate machine/}).check();
  await text(floor,/Simulated LOTO clearance · 1\/5 steps/);
  await floor.getByRole('link',{name:/Trace relationships/}).click();
  const impact = page.getByRole('region',{name:'Scenario impact overlay'});
  await text(impact,/T-101 · Precision metal brackets/);
  await text(page.locator('.labAffectedCluster').first(), /Simulated zone exposure/);
  await impact.getByRole('button',{name:'Forecast this reroute'}).click();

  const debuggerPanel = page.getByRole('region',{name:'What-if bottleneck debugger'});
  await text(debuggerPanel.getByRole('row',{name:/Units at deadline/}),/500 \/ 500\s+465 \/ 500/);
  await text(debuggerPanel,/\+165 units at deadline/);
  await text(debuggerPanel.getByRole('row',{name:/Time to target/}),/144 min\s+169 min/);
  const downtime = debuggerPanel.getByRole('spinbutton',{name:'Downtime (min)', exact:true});
  await downtime.fill('-1');
  await downtime.press('Enter');
  await text(debuggerPanel.getByRole('alert'),/whole number from 0 to 720/);
  if (await downtime.inputValue() !== '120') throw new Error('Invalid downtime should preserve the prior value');
  await debuggerPanel.getByRole('link',{name:/Open shift handover/}).click();
  await text(page.locator('.reportText'),/Acoustic review: M-02[\s\S]*clearance M-02: 1\/5[\s\S]*465\/500 units[\s\S]*M-04 with Sanjay Rao/);
  const after = await record();
  if (JSON.stringify(after.tasks) !== JSON.stringify(original.tasks) ||
      JSON.stringify(after.machines) !== JSON.stringify(original.machines) ||
      !after.tickets.some(ticket => ticket.machineId === 'M-02' && ticket.source === 'simulated-acoustic')) {
    throw new Error('Drill changed production records or failed to save its explicit review ticket');
  }

  await nav(/Workers & Shifts/).click();
  const optimizer = page.getByRole('region',{name:'Fatigue & skill-graph shift optimizer'});
  await optimizer.getByLabel('Simulate absence').selectOption('W-03');
  await optimizer.getByLabel('Simulate high fatigue').selectOption('W-01');
  await text(optimizer,/Baseline 3\/3 covered → Scenario 2\/3 covered/);
  await text(optimizer,/Proposed rotation to Priya Nair/);
  await optimizer.getByRole('button',{name:'Review proposed assignments'}).click();
  await optimizer.getByRole('button',{name:'Confirm 1 demo assignment'}).click();
  await optimizer.getByRole('button',{name:'Undo last rotation'}).click();
  await text(optimizer,/Proposed rotation to Priya Nair/);
  await nav(/Safety/).click();
  const copilot = page.getByRole('region',{name:'Vernacular hazard & PPE co-pilot'});
  await copilot.getByLabel('Report language').selectOption('Hindi');
  await copilot.getByRole('button',{name:'Load example transcript'}).click();
  if (await copilot.getByLabel('Hazard type').inputValue() !== 'Fire' ||
      await copilot.getByLabel('Affected machine').inputValue() !== '' ||
      await copilot.getByRole('button',{name:'Submit reviewed incident'}).isEnabled()) {
    throw new Error('Uncertain fields must require human review');
  }
  await copilot.getByLabel('Affected machine').selectOption('none');
  await copilot.getByLabel('Report reviewed by').selectOption('W-06');
  await copilot.getByRole('button',{name:'Submit reviewed incident'}).click();
  await text(copilot.getByRole('status'),/incident .* submitted/);
  await copilot.getByRole('button',{name:'Undo incident'}).click();
  await page.getByLabel('Choose a bundled sample').selectOption({index:1});
  await page.getByRole('button',{name:'Run Simulated Scan'}).click();
  await page.getByRole('button',{name:'Prefill co-pilot draft'}).first().click();
  await text(copilot,/Fixed PPE example/);
  if (await copilot.getByLabel('Hazard type').inputValue() !== 'PPE concern') throw new Error('PPE draft lost its finding');

  await nav(/Impact Map/).click();
  await page.getByRole('button',{name:'Reset scenario'}).click();
  await text(impact,/Choose a hazard and origin/);
  const reset = await record();
  if (!reset.tickets.some(ticket => ticket.source === 'simulated-acoustic') ||
      JSON.stringify(reset.tasks) !== JSON.stringify(original.tasks)) throw new Error('Scenario reset touched saved operations');

  await page.setViewportSize({width:390,height:844});
  await page.getByRole('link',{name:/Simulation Lab/}).last().click();
  await page.getByRole('button',{name:'Start bearing review drill'}).click();
  await acoustic.getByRole('link',{name:'Simulate floor impact'}).click();
  await floor.getByRole('button',{name:'Forecast this reroute'}).click();
  await text(debuggerPanel.getByRole('row',{name:/Units at deadline/}),/465 \/ 500/);
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (overflows) throw new Error('Production page overflows at the mobile viewport width');
  return 'Desktop judge drill, optimizer, reviewed and PPE drafts, scenario reset, and mobile reroute passed.';
}
