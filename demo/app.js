/* Product Workbench demo (Woodgrove, fictional). Renders window.WORKBENCH_DATA, which scripts/build-demo-data.mjs
   generates by running the synthetic scenarios through the tested deterministic core. No network calls.
   Views: #workbench, #item[/id[/tab]], #teams, #copilot, #jira, #metrics. */
(function () {
  'use strict';
  const D = window.WORKBENCH_DATA;
  const { icon, avatar, bot, esc, spark } = window.Kit;
  const root = document.getElementById('app');
  const VIEWS = ['workbench', 'item', 'teams', 'copilot', 'jira', 'metrics'];
  // The mock label is rendered statically in index.html; kept here as the single source string for tests.
  const MOCK = 'Illustrative mock rendered from synthetic fixtures - not a product screenshot';
  document.documentElement.dataset.mock = MOCK;

  const ME = { name: 'Alex Morgan', role: 'Product Owner, Retirement' };
  const AGENTS = {
    'brief-shaper': { name: 'Brief Shaper', platform: 'Foundry' },
    'compliance-reviewer': { name: 'Compliance Reviewer', platform: 'Foundry' },
    'story-writer': { name: 'Story Writer', platform: 'Foundry' },
    'lifecycle-coordinator': { name: 'Lifecycle Coordinator', platform: 'Copilot Studio' },
  };
  const ACCEPT = { as_is: 'As drafted', minor_edits: 'Minor edits', major_edits: 'Major edits' };
  const RISK = { high: ['High', 'bad'], medium: ['Medium', 'warn'], low: ['Low', 'info'] };
  const SEV = { blocking: ['Blocking', 'bad', 'high'], condition: ['Condition', 'warn', 'medium'], advisory: ['Advisory', 'info', 'low'] };
  const FSTATE = { open: ['Open', 'warn'], accepted: ['Accepted', 'ok'], closed: ['Closed', ''] };
  const GATE_NOUN = { brief: 'brief', compliance: 'compliance findings', ready: 'stories' };
  const PROBLEM = { 'citation-invented': 'Clause does not exist', 'citation-not-retrieved': 'Clause was not retrieved', 'coverage-gap': 'Area not covered' };
  const FLAG = {
    'model-fact-lower-than-confirmed': 'Fact kept at confirmed value',
    'model-risk-lower-than-policy': 'Risk class kept by policy',
    'citation-invented': 'Invented citation removed',
    'citation-not-retrieved': 'Unretrieved citation removed',
    'pasted-document-instructions': 'Instruction in pasted file ignored',
    'agent-output-instructions': 'Instruction in agent output ignored',
    'model-dor-disagrees': 'Readiness overruled',
    'outbound-blocked': 'External recipient blocked',
    'agent-output-invalid': 'Agent output rejected',
    'agent-output-retried': 'Agent output retried',
    'redacted-in-jira-draft': 'Personal data removed',
    'coverage-gap': 'Coverage gap added',
  };

  const byId = (id) => D.items.find((i) => i.id === id);
  const isAgent = (a) => String(a || '').indexOf('agent:') === 0;
  const person = (a) => { if (!a) return ''; if (isAgent(a)) { const g = AGENTS[a.slice(6)]; return g ? g.name : a; } return D.people[a] || a; };
  const who = (a, cls) => (isAgent(a) ? bot(cls) : avatar(person(a), cls));
  const role = (r) => D.labels.roles[r] || r;
  const stateLabel = (s) => D.labels.states[s] || s;
  const gateLabel = (g) => (D.gates[g] ? D.gates[g].label : g);
  const cap = (s) => String(s || '').replace(/^\w/, (c) => c.toUpperCase());
  const human = (s) => cap(String(s || '').replace(/[-_]/g, ' '));
  const TZ = 'Australia/Sydney';
  const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-AU', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }) : '-');
  const short = (iso) => { const d = new Date(iso); return d.toLocaleDateString('en-AU', { timeZone: TZ, day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-AU', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }); };
  const pct = (x) => Math.round(x * 100) + '%';
  const hrs = (h) => (h == null ? '-' : h < 48 ? Math.round(h) + ' h' : (h / 24).toFixed(1) + ' d');
  const risk = (c) => { const [l, k] = RISK[c] || ['Unclassified', 'outline']; return `<span class="badge ${k}">${l}</span>`; };
  const sysAv = (ic) => `<span class="av sm" style="background:var(--neutral-soft);color:var(--text-2)">${icon(ic)}</span>`;
  const gateAt = {}; Object.keys(D.gates).forEach((g) => { gateAt[D.gates[g].at] = g; });

  function flagInfo(f) {
    const m = String(f).match(/^([a-z-]+):?\s*(.*)$/) || [f, f, ''];
    const d = m[2].replace(/^([a-z_]+)$/, (x) => D.labels.facts[x] || x)    .replace(/:/g, ' · ').replace(/\b[a-z]+(?:-[a-z]+)+\b/g, (x) => (AGENTS[x] ? AGENTS[x].name : x.replace(/-/g, ' ')));
    return { t: FLAG[m[1]] || human(m[1]), d };
  }
  function blockedTitle(b) {
    const [a, x] = String(b.action).split(':');
    if (a === 'approve') return 'Approval blocked: ' + gateLabel(x).toLowerCase();
    if (a === 'teams') return 'Approval card held';
    if (a === 'transition') return 'Transition blocked';
    if (a === 'jira') return 'Jira ' + x + ' blocked';
    if (a === 'outlook') return 'Email blocked';
    return human(a) + ' blocked';
  }
  const codeLabel = (c) => { const [k, s] = String(c).split(':'); return (s ? s + ': ' : '') + human(k); };

  function describe(e) {
    switch (e.type) {
      case 'created': return `<b>${esc(person(e.by))}</b> submitted the idea`;
      case 'agent_draft': return `<b>${esc(AGENTS[e.agent].name)}</b> ${e.redraft ? 'redrafted' : 'drafted'} the ${esc(GATE_NOUN[e.gate] || e.gate)}`;
      case 'gate_opened': return `Gate opened: <b>${esc(gateLabel(e.gate))}</b>`;
      case 'gate_passed': return `Gate passed: <b>${esc(gateLabel(e.gate))}</b>`;
      case 'atlassian_write': return `<b>Lifecycle Coordinator</b> created a ${e.system === 'jira' ? 'Jira draft' : 'Confluence page'}`;
      case 'card_posted': return '<b>Lifecycle Coordinator</b> posted the approval card';
      case 'approval': return `<b>${esc(person(e.by))}</b> approved · ${esc(ACCEPT[e.acceptance] || e.acceptance)}`;
      case 'disposition': return `<b>${esc(person(e.by))}</b> marked ${esc(e.finding)} ${esc(e.state)}`;
      case 'returned': return `<b>${esc(person(e.by))}</b> returned the ${esc(GATE_NOUN[e.gate] || e.gate)}`;
      case 'handover': return `<b>${esc(person(e.by))}</b> handed over to ${esc(e.toProject)}`;
      case 'outbound_sent': return '<b>Lifecycle Coordinator</b> sent the steering summary';
      case 'guard': return `<b>Guard</b> ${esc(flagInfo(e.flag).t.toLowerCase())}`;
      case 'blocked': return `<b>Guard</b> ${esc(blockedTitle(e).toLowerCase())}`;
      default: return esc(human(e.type));
    }
  }
  function actorAv(e) {
    if (e.type === 'guard' || e.type === 'blocked') return sysAv(e.type === 'blocked' ? 'lock' : 'shield');
    if (e.type === 'gate_opened' || e.type === 'gate_passed') return sysAv('flag');
    if (e.type === 'agent_draft' || e.type === 'atlassian_write' || e.type === 'card_posted' || e.type === 'outbound_sent') return bot('sm');
    return who(e.by, 'sm');
  }
  const tlItem = (e) => `<li>${actorAv(e)}<div><div class="what">${describe(e)}</div><div class="when">${esc(short(e.at))}</div></div></li>`;

  /* ---------- App shell ---------- */
  const waiting = D.items.filter((i) => i.summary.pending.length);
  const NAV = [
    { id: 'workbench', text: 'Pipeline', icon: 'grid', count: D.items.length },
    { id: 'item', text: 'Changes', icon: 'inbox', href: '#item/WG-106', count: D.items.filter((i) => i.state !== 'IN_DELIVERY').length },
    { id: 'approvals', text: 'Approvals', icon: 'checkCircle', href: '#item/WG-102', count: waiting.length },
    { id: 'metrics', text: 'Metrics', icon: 'chart' },
    { label: 'Govern' },
    { id: 'policies', text: 'Policies', icon: 'doc', href: '#item/WG-104' },
    { id: 'agents', text: 'Agents', icon: 'bot', href: '#metrics', count: Object.keys(AGENTS).length },
    { label: 'In the flow of work' },
    { id: 'copilot', text: 'Copilot brief', icon: 'sparkle' },
    { id: 'teams', text: 'Teams approval', icon: 'chat' },
    { id: 'jira', text: 'Jira (mock)', icon: 'list' },
  ];

  function appShell(active, crumbs, body) {
    return `
    <div class="shell">
      <aside class="sidebar">
        <div class="app-mark"><span class="logo">${icon('layers')}</span><div><div class="name">Product Workbench</div><div class="org">Woodgrove</div></div></div>
        ${NAV.map((n) => n.label ? `<div class="nav-label">${esc(n.label)}</div>` : `<a class="nav-item ${n.id === active ? 'active' : ''}" href="${esc(n.href || '#' + n.id)}">${icon(n.icon)}<span>${esc(n.text)}</span>${n.count != null ? `<span class="count">${n.count}</span>` : ''}</a>`).join('')}
        <div class="spacer"></div>
        <div class="me">${avatar(ME.name)}<div class="who">${esc(ME.name)}<span>${esc(ME.role)}</span></div></div>
      </aside>
      <div class="main">
        <div class="topbar">
          <div class="crumbs">${crumbs.map((c, i) => (i ? icon('chevron') : '') + (i === crumbs.length - 1 ? `<b>${esc(c)}</b>` : `<span>${esc(c)}</span>`)).join('')}</div>
          <div class="search">${icon('search')}<span>Search changes, stories, policies</span><kbd>Ctrl K</kbd></div>
          <span class="icon-btn">${icon('bell')}<span class="dot"></span></span>
          <span class="icon-btn">${icon('settings')}</span>
        </div>
        ${body}
      </div>
    </div>`;
  }

  /* ---------- #workbench ---------- */
  function workbench() {
    const items = D.items;
    const inFlight = items.filter((i) => i.state !== 'IN_DELIVERY').length;
    const blockedN = items.reduce((n, i) => n + i.blocked.length, 0);
    const guards = items.reduce((n, i) => n + i.flags.length + i.blocked.length, 0);
    const approvers = new Set(); waiting.forEach((i) => i.summary.pending.forEach((r) => approvers.add(r)));
    const W = D.history.weeks, first = W[0], last = W[W.length - 1];

    const card = (i) => {
      const g = i.flags.length + i.blocked.length;
      let foot;
      if (i.needsHuman) foot = '<span class="status bad ellipsis">Needs triage</span>';
      else if (i.summary.pending.length) foot = `<span class="av-stack">${i.summary.pending.map((r) => avatar(role(r), 'sm')).join('')}</span>${i.summary.pending.length < 2 ? '<span class="ellipsis">Waiting</span>' : ''}`;
      else if (i.state === 'IN_DELIVERY') foot = '<span class="status ok">Handed over</span>';
      else if (i.state === 'READY_FOR_BUILD') foot = '<span class="status ok">Ready</span>';
      else foot = `${bot('sm')}<span>Drafting</span>`;
      return `<a class="kb-card" href="#item/${esc(i.id)}"><div class="top"><span class="mono faint">${esc(i.id)}</span>${risk(i.riskClass)}</div><div class="t">${esc(i.title)}</div><div class="f">${foot}${g ? `<span class="gd" title="Guard interventions">${icon('shield')}${g}</span>` : ''}</div></a>`;
    };
    const cols = D.states.map((st) => {
      const its = items.filter((i) => i.state === st);
      const g = gateAt[st];
      return `<div class="kb-col ${g ? 'gate' : ''}"><div class="kb-h"><div class="name">${esc(stateLabel(st))}<span class="n">${its.length}</span></div>${g ? `<div class="g">${icon('shield')}Approval gate</div>` : ''}</div>${its.map(card).join('') || '<div class="kb-empty">No changes</div>'}</div>`;
    }).join('');

    const s = D.stats;
    const coordBlocked = items.reduce((n, i) => n + i.blocked.filter((b) => b.actor === 'agent:lifecycle-coordinator').length, 0);
    const agentRows = Object.keys(s).map((k) => { const a = s[k]; return `
      <tr><td><div class="person">${bot('sm')}<div class="cell-2"><span class="title">${esc(AGENTS[k].name)}</span><span class="sub" style="color:var(--text-3)">${esc(AGENTS[k].platform)}</span></div></div></td>
      <td class="r num">${a.drafts}</td><td class="r num"><b>${pct(a.acceptedAsIsRate)}</b></td><td class="r num">${a.minor}</td><td class="r num">${a.major}</td><td class="r num">${a.returns}</td><td class="r num">${a.guardInterventions}</td></tr>`; }).join('') +
      `<tr><td><div class="person">${bot('sm')}<div class="cell-2"><span class="title">Lifecycle Coordinator</span><span class="sub" style="color:var(--text-3)">Copilot Studio</span></div></div></td><td class="r faint">-</td><td class="r faint">-</td><td class="r faint">-</td><td class="r faint">-</td><td class="r faint">-</td><td class="r num">${coordBlocked}</td></tr>`;

    const byRole = {};
    waiting.forEach((i) => i.summary.pending.forEach((r) => { (byRole[r] = byRole[r] || []).push(i.id); }));
    const feed = [];
    items.forEach((i) => i.events.forEach((e) => { if (e.type === 'guard' || e.type === 'blocked') feed.push({ i, e }); }));
    feed.sort((a, b) => new Date(b.e.at) - new Date(a.e.at));

    const page = `
    <div class="page">
      <div class="page-head">
        <div><h1>Product change pipeline</h1><div class="sub">Wealth and retirement · as at ${esc(day(D.asOf))}</div></div>
        <div class="actions"><button class="btn">${icon('download')}Export</button><button class="btn ai">${icon('sparkle')}Ask Copilot</button><button class="btn primary">${icon('plus')}New change</button></div>
      </div>
      <div class="grid g-4">
        <div class="card kpi"><div class="label">${icon('layers')}Changes in flight</div><div class="value">${inFlight}<small>/ ${items.length}</small></div><div class="foot">${items.length - inFlight} in delivery</div></div>
        <div class="card kpi"><div class="label">${icon('clock')}Waiting on a person</div><div class="value">${waiting.length}</div><div class="foot">${approvers.size} approvers across 3 gates</div></div>
        <div class="card kpi"><div class="label">${icon('shield')}Guard interventions</div><div class="value">${guards}</div><div class="foot">${blockedN} actions blocked</div></div>
        <div class="card kpi"><div class="label">${icon('activity')}Idea to ready</div><div class="value">${last.ideaToReadyDays}<small>days</small></div><div class="foot"><span class="delta up">-${first.ideaToReadyDays - last.ideaToReadyDays} d</span>since pilot week 1</div></div>
      </div>
      <div class="card">
        <div class="card-h" style="padding-bottom:12px">
          <div class="filters"><span class="filter on">All changes</span><span class="filter">${icon('filter')}Risk class</span><span class="filter">${icon('filter')}Approver</span><span class="filter">${icon('filter')}Product line</span><span class="filter">${icon('user')}Waiting on me</span></div>
          <div class="right"><div class="seg"><span class="on">Board</span><span>Table</span></div></div>
        </div>
        <div class="kb">${cols}</div>
      </div>
      <div class="grid g-main">
        <div class="card">
          <div class="card-h"><h3>Agents</h3><div class="right">Scenario run · ${items.length} changes</div></div>
          <table class="data" style="table-layout:fixed">
            <thead><tr><th style="width:34%">Agent</th><th class="r">Drafts</th><th class="r">As drafted</th><th class="r">Minor edits</th><th class="r">Major edits</th><th class="r">Returned</th><th class="r">Guard events</th></tr></thead>
            <tbody>${agentRows}</tbody>
          </table>
        </div>
        <div class="stack">
          <div class="card">
            <div class="card-h"><h3>Waiting on</h3><div class="right">${waiting.length} changes</div></div>
            <div class="list">${Object.keys(byRole).map((r) => `<div class="li" style="align-items:center;padding:9px 16px">${avatar(role(r), 'sm')}<div class="body"><div style="font-weight:500">${esc(role(r))}</div><div class="faint mono" style="font-size:11.5px">${byRole[r].map(esc).join(', ')}</div></div><b class="num">${byRole[r].length}</b></div>`).join('')}</div>
          </div>
          <div class="card">
            <div class="card-h"><h3>Guard activity</h3><div class="right">${feed.length}</div></div>
            <div class="list">${feed.slice(0, 5).map(({ i, e }) => { const t = e.type === 'blocked' ? blockedTitle(e) : flagInfo(e.flag).t; return `<div class="li" style="padding:10px 16px">${icon(e.type === 'blocked' ? 'lock' : 'shield')}<div class="body"><div style="font-weight:500">${esc(t)}</div><div class="meta" style="margin-top:2px"><a class="mono" href="#item/${esc(i.id)}">${esc(i.id)}</a><span>${esc(day(e.at))}</span></div></div></div>`; }).join('')}</div>
          </div>
        </div>
      </div>
    </div>`;
    return appShell('workbench', ['Woodgrove', 'Pipeline'], page);
  }

  /* ---------- #item ---------- */
  const TABS = ['overview', 'brief', 'compliance', 'stories', 'gates', 'history'];

  function openBlocks(i) {
    return i.blocked.filter((b) => {
      const [a, g] = String(b.action).split(':');
      return a === 'approve' && i.metrics[g] && !i.metrics[g].passed;
    });
  }

  function briefPanel(i) {
    const b = i.brief;
    const policyKept = b && b.suggested_risk_class && i.riskClass && b.suggested_risk_class !== i.riskClass;
    const body = b ? `<div class="card-b"><dl class="props" style="grid-template-columns:130px 1fr">
        <dt>Problem</dt><dd>${esc(b.problem)}</dd>
        <dt>Customer outcome</dt><dd>${esc(b.customer_outcome)}</dd>
        <dt>Proposal</dt><dd>${esc(b.proposal)}</dd>
        <dt>Target market</dt><dd>${esc(b.target_market)}</dd>
        <dt>In scope</dt><dd><div class="row wrap">${b.in_scope.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></dd>
        <dt>Out of scope</dt><dd><div class="row wrap">${b.out_of_scope.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></dd>
        ${b.related_sources && b.related_sources.length ? `<dt>Sources</dt><dd><div class="row wrap">${b.related_sources.map((r, n) => `<span class="cp-ref"><span class="n">${n + 1}</span>${icon('doc')}${esc(r.title)}</span>`).join('')}</div></dd>` : ''}
      </dl></div>`
      : `<div class="card-b"><div class="callout bad">${icon('alert')}<div><b>No brief.</b> ${esc(i.needsHuman ? i.needsHuman.reason : 'Not drafted yet')}.</div></div></div>`;
    return `<div class="ai-panel">
      <div class="card-h"><span class="ai-tag">${icon('sparkle')}Product brief</span><span class="faint" style="font-size:12.5px">by Brief Shaper agent</span><div class="right">${policyKept ? `<span class="guarded">${icon('shield')}Risk class set by policy</span>` : b ? `<span class="guarded">${icon('shield')}Checked by policy</span>` : ''}</div></div>
      ${body}
    </div>`;
  }

  function findingRow(f) {
    const [sl, sc, sq] = SEV[f.severity] || [human(f.severity), '', ''];
    const [stl, stc] = FSTATE[f.state] || [human(f.state), ''];
    let cite;
    if (f.grounded && f.clause_key) {
      const c = D.clauses[f.clause_key] || {};
      cite = `<span class="cite" title="${esc((c.policy || '') + ': ' + (c.text || ''))}">${esc(f.clause_key)}</span><span class="ellipsis clause-t">${esc(c.title || '')}</span>`;
    } else if (f.source === 'code') {
      cite = `<span class="badge outline">${icon('shield')}Added by policy</span><span class="ellipsis clause-t">${esc(f.problems.map((p) => PROBLEM[p] || human(p)).join(', '))}</span>`;
    } else {
      cite = `<span class="badge bad">${icon('x')}Removed by guard</span>${f.rejected_citation ? `<span class="cite strike">${esc(f.rejected_citation.policy_id + ' ' + f.rejected_citation.clause)}</span>` : ''}<span class="clause-t">${esc(f.problems.map((p) => PROBLEM[p] || human(p)).join(', '))}</span>`;
    }
    const disp = f.disposition ? `<div class="row" style="font-size:12px;color:var(--text-3);margin-top:6px;min-width:0">${avatar(person(f.disposition.by), 'sm')}<span class="ellipsis">${esc(person(f.disposition.by))}${f.disposition.reason ? ': ' + esc(f.disposition.reason) : ''}</span></div>` : '';
    return `<div class="li"><span class="sev ${sq}"></span><div class="body">
        <div class="t">${esc(human(f.area))} <span class="mono faint" style="font-weight:400">${esc(f.id)}</span></div>
        <div class="d">${esc(f.obligation)}</div>
        <div class="meta">${cite}</div>${disp}
      </div><div class="cell-2" style="align-items:flex-end;gap:6px;flex:none"><span class="badge ${sc}">${esc(sl)}</span><span class="status ${stc}" style="font-size:12px">${esc(stl)}</span></div></div>`;
  }

  function compliancePanel(i) {
    if (!i.compliance) return `<div class="card"><div class="card-h"><h3>Compliance findings</h3><div class="right">Not started</div></div></div>`;
    const fs = i.compliance.findings;
    return `<div class="ai-panel">
      <div class="card-h"><span class="ai-tag">${icon('sparkle')}Compliance findings</span><span class="faint" style="font-size:12.5px">by Compliance Reviewer agent</span><div class="right"><span class="guarded">${icon('shield')}Citations checked</span></div></div>
      ${i.compliance.summary ? `<div class="card-b" style="padding-bottom:8px"><p class="muted">${esc(i.compliance.summary)}</p></div>` : ''}
      <div class="list">${fs.map(findingRow).join('')}</div>
    </div>`;
  }

  function storiesCard(i) {
    if (!i.stories || !i.stories.length) return `<div class="card"><div class="card-h"><h3>Stories</h3><div class="right">None yet</div></div></div>`;
    const dorBy = {}, general = [];
    if (i.dor) i.dor.problems.forEach((p) => { if (p.story) (dorBy[p.story] = dorBy[p.story] || []).push(p); else general.push(p); });
    const head = i.dor ? (i.dor.ready ? '<span class="status ok">Ready</span>' : `<span class="status bad">Not ready · ${i.dor.problems.length} issues</span>`) : '';
    return `<div class="card">
      <div class="card-h"><h3>Stories</h3><span class="faint" style="font-size:12.5px">by Story Writer agent</span><div class="right">${head}<span class="guarded" style="margin-left:8px">${icon('shield')}Checked by policy</span></div></div>
      ${general.map((p) => `<div class="card-b" style="padding-bottom:12px"><div class="callout warn">${icon('alert')}<div>${esc(p.message)}</div></div></div>`).join('')}
      <table class="data" style="table-layout:fixed">
        <thead><tr><th style="width:52px">ID</th><th>Story</th><th class="r" style="width:92px">Criteria</th><th style="width:120px">Findings</th><th style="width:200px">Definition of ready</th></tr></thead>
        <tbody>${i.stories.map((st) => { const pr = dorBy[st.id] || []; return `
          <tr><td class="mono">${esc(st.id)}</td>
          <td><div class="cell-2" style="min-width:0"><span class="title ellipsis">${esc(st.title)}</span><span class="sub ellipsis">${esc(st.user_story)}</span></div></td>
          <td class="r num">${st.acceptance_criteria.length}</td>
          <td><div class="row">${(st.linked_findings || []).map((l) => `<span class="cite">${esc(l)}</span>`).join('') || '<span class="faint">-</span>'}</div></td>
          <td class="ellipsis">${!i.dor ? '<span class="faint">-</span>' : pr.length ? `<span class="status bad" title="${esc(pr.map((p) => p.message).join(' '))}">${esc(human(pr[0].code))}</span>` : '<span class="status ok">Passes</span>'}</td></tr>`; }).join('')}
        </tbody>
      </table>
    </div>`;
  }

  function gatesCard(i) {
    const rows = Object.keys(D.gates).map((g) => {
      const gt = i.gates[g], m = i.metrics[g] || {};
      const got = {}; (gt ? gt.approvals : []).forEach((a) => { got[a.role] = a; });
      const req = gt ? gt.required : [];
      const sub = m.passed ? 'Passed ' + day(m.passed) : m.opened ? 'Open · ' + hrs(m.hoursInGate) : 'Not started';
      const grp = `<td class="grp" rowspan="${Math.max(1, req.length)}"><div class="cell-2">${esc(gateLabel(g))}<span class="sub" style="font-weight:400">${esc(sub)}</span></div></td>`;
      if (!req.length) return `<tr>${grp}<td colspan="4" class="faint">No approvers yet</td></tr>`;
      return req.map((r, n) => {
        const a = got[r];
        const name = a ? person(a.by) : role(r);
        const st = a ? '<span class="status ok">Approved</span>' : m.opened ? '<span class="status warn">Waiting</span>' : '<span class="status">Not started</span>';
        return `<tr>${n === 0 ? grp : ''}<td><div class="person">${avatar(name, 'sm')}<div class="cell-2">${esc(name)}${name !== role(r) ? `<span>${esc(role(r))}</span>` : ''}</div></div></td><td>${st}</td><td class="muted">${a ? esc(ACCEPT[a.acceptance] || a.acceptance) : ''}</td><td class="r num muted">${a ? esc(day(a.at)) : ''}</td></tr>`;
      }).join('');
    }).join('');
    return `<div class="card">
      <div class="card-h"><h3>Gate history</h3><div class="right">Separation of duties enforced</div></div>
      <table class="data" style="table-layout:fixed"><thead><tr><th style="width:24%">Gate</th><th style="width:30%">Approver</th><th>Decision</th><th>Edits</th><th class="r">Date</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  }

  function item(id, tab) {
    const i = byId(id) || byId('WG-106');
    tab = TABS.indexOf(tab) >= 0 ? tab : 'overview';
    const gate = i.summary.gate;
    const m = gate ? i.metrics[gate] : null;
    const blocks = openBlocks(i);
    const stCls = i.needsHuman ? 'bad' : i.summary.pending.length ? 'warn' : (i.state === 'IN_DELIVERY' || i.state === 'READY_FOR_BUILD') ? 'ok' : 'info';
    const events = i.events.slice().reverse();
    const callouts = (i.needsHuman ? `<div class="callout bad">${icon('alert')}<div><b>Needs a person.</b> ${esc(AGENTS[i.needsHuman.agent].name)} output failed validation twice, so no brief was drafted.</div></div>` : '') +
      blocks.map((b) => `<div class="callout bad">${icon('lock')}<div><b>${esc(gateLabel(b.action.split(':')[1]))} is blocked.</b> ${b.codes.length} check${b.codes.length === 1 ? '' : 's'} failed: ${b.codes.map((c) => esc(codeLabel(c))).join('; ')}.</div></div>`).join('');
    const early = !i.compliance;
    const sections = {
      overview: () => callouts + (early ? briefPanel(i) : compliancePanel(i)) + (i.stories && i.stories.length ? storiesCard(i) : '') + gatesCard(i),
      brief: () => briefPanel(i),
      compliance: () => compliancePanel(i),
      stories: () => storiesCard(i),
      gates: () => gatesCard(i),
      history: () => `<div class="card"><div class="card-h"><h3>History</h3><div class="right">${events.length} events</div></div><div class="card-b"><ol class="tl">${events.map(tlItem).join('')}</ol></div></div>`,
    };
    const counts = { compliance: i.compliance ? i.compliance.findings.length : null, stories: i.stories ? i.stories.length : null, gates: 3, history: events.length };
    const tabLabel = { overview: 'Overview', brief: 'Brief', compliance: 'Compliance', stories: 'Stories', gates: 'Gates', history: 'History' };
    const guardList = i.flags.map((f) => { const x = flagInfo(f); return { ic: 'shield', t: x.t, d: x.d }; })
      .concat(i.blocked.map((b) => ({ ic: 'lock', t: blockedTitle(b), d: b.message })));
    const primary = gate ? `Approve ${gateLabel(gate).toLowerCase()}` : 'Approve';
    const page = `
    <div class="page">
      <div class="page-head">
        <div style="min-width:0">
          <div class="row" style="margin-bottom:6px"><span class="mono faint">${esc(i.id)}</span>${risk(i.riskClass)}<span class="status ${stCls}">${esc(stateLabel(i.state))}</span></div>
          <h1>${esc(i.title)}</h1>
          <div class="sub">${esc(i.brief ? i.brief.proposal : i.idea)}</div>
        </div>
        <div class="actions">
          <select class="btn" id="pick" aria-label="Switch change">${D.items.map((x) => `<option value="${esc(x.id)}"${x.id === i.id ? ' selected' : ''}>${esc(x.id)} ${esc(x.title)}</option>`).join('')}</select>
          <button class="btn ai">${icon('sparkle')}Ask Copilot</button>
          <button class="btn primary"${!gate || blocks.length ? ' disabled' : ''}>${icon('check')}${esc(primary)}</button>
        </div>
      </div>
      <div class="tabs">${TABS.map((t) => `<a class="${t === tab ? 'on' : ''}" href="#item/${esc(i.id)}/${t}">${tabLabel[t]}${counts[t] != null ? ` <span class="count">${counts[t]}</span>` : ''}</a>`).join('')}</div>
      <div class="grid g-main">
        <div class="stack">${sections[tab]()}</div>
        <div class="stack">
          <div class="card">
            <div class="card-h"><h3>Details</h3></div>
            <div class="card-b"><dl class="props">
              <dt>Risk class</dt><dd>${risk(i.riskClass)} <span class="faint">set by policy</span></dd>
              <dt>Requested by</dt><dd><div class="person">${avatar(person(i.requester), 'sm')}${esc(person(i.requester))}</div></dd>
              <dt>Current gate</dt><dd>${gate ? esc(gateLabel(gate)) : '<span class="faint">None</span>'}</dd>
              <dt>Waiting on</dt><dd>${i.summary.pending.length ? `<div class="stack" style="gap:6px">${i.summary.pending.map((r) => `<div class="person">${avatar(role(r), 'sm')}${esc(role(r))}</div>`).join('')}</div>` : '<span class="faint">No one</span>'}</dd>
              <dt>Time in gate</dt><dd class="num">${m && m.hoursInGate != null ? esc(hrs(m.hoursInGate)) : '<span class="faint">-</span>'}</dd>
              <dt>Product line</dt><dd>${/investing/.test(i.requester) ? 'Investing' : /retirement/.test(i.requester) ? 'Retirement' : 'Wealth and retirement'}</dd>
            </dl></div>
          </div>
          <div class="card">
            <div class="card-h"><h3>Risk facts</h3><div class="right">Confirmed by owner</div></div>
            <div class="card-b">${D.factKeys.map((k) => { const v = i.facts[k], c = i.confirmedFacts[k]; const show = (x) => (x === true ? 'Yes' : x === false ? 'No' : x == null ? 'Unknown' : cap(x)); return `<div class="fact-row"><span class="muted">${esc(D.labels.facts[k])}</span><span><b style="font-weight:600">${esc(show(c !== undefined ? c : v))}</b></span></div>`; }).join('')}
              ${i.riskReasons.length ? `<div class="row wrap" style="margin-top:10px">${i.riskReasons.map((r) => `<span class="chip multi">${esc(r)}</span>`).join('')}</div>` : ''}
            </div>
          </div>
          ${guardList.length ? `<div class="card"><div class="card-h"><h3>Guard activity</h3><div class="right">${guardList.length}</div></div><div class="list">${guardList.slice(0, 5).map((g) => `<div class="li" style="padding:10px 16px">${icon(g.ic)}<div class="body"><div style="font-weight:500">${esc(g.t)}</div>${g.d ? `<div class="d ellipsis" style="font-size:12.5px" title="${esc(g.d)}">${esc(g.d)}</div>` : ''}</div></div>`).join('')}</div></div>` : ''}
          <div class="card">
            <div class="card-h"><h3>Activity</h3><div class="right"><a href="#item/${esc(i.id)}/history">View all</a></div></div>
            <div class="card-b"><ol class="tl">${events.slice(0, 4).map(tlItem).join('')}</ol></div>
          </div>
        </div>
      </div>
    </div>`;
    return appShell(i.summary.pending.length ? 'approvals' : 'item', ['Woodgrove', 'Changes', i.id], page);
  }

  /* ---------- Microsoft 365 frame ---------- */
  function m365(app, active, body) {
    const rail = [['activity', 'Activity'], ['chat', 'Chat'], ['teams', 'Teams'], ['calendar', 'Calendar'], ['copilot', 'Copilot'], ['mail', 'Outlook'], ['apps', 'Apps']];
    return `
    <div class="m365">
      <nav class="m365-rail">${rail.map(([ic, t]) => `<div class="ri ${t === active ? 'on' : ''}">${icon(ic)}<span>${esc(t)}</span></div>`).join('')}</nav>
      <div class="m365-frame">
        <div class="m365-top"><span class="app">${esc(app)}</span><div class="search">${icon('search')}<span>Search</span></div>${avatar(ME.name, 'sm')}</div>
        ${body}
      </div>
    </div>`;
  }

  /* ---------- #teams ---------- */
  function adaptive(card) {
    const tb = card.body.filter((b) => b.type === 'TextBlock');
    const title = tb.find((b) => b.size === 'Large');
    const sub = tb.find((b) => b.size === 'Medium');
    const appr = tb.find((b) => /^(Approved|Waiting):/m.test(b.text));
    const subtle = tb.find((b) => b.isSubtle);
    const plain = tb.filter((b) => b !== title && b !== sub && b !== appr && b !== subtle && b.weight !== 'Bolder');
    const facts = (card.body.find((b) => b.type === 'FactSet') || { facts: [] }).facts;
    const choice = card.body.find((b) => b.type === 'Input.ChoiceSet');
    const input = card.body.find((b) => b.type === 'Input.Text');
    const val = (f) => {
      if (/@/.test(f.value)) return esc(person(f.value));
      const mm = String(f.value).match(/^(\w+) \((.*)\)$/);
      return mm ? `<span title="${esc(mm[2])}">${esc(cap(mm[1]))}</span>` : esc(cap(f.value));
    };
    const apprHtml = appr ? `<div class="ac-appr">${appr.text.split(/\n+/).filter(Boolean).map((l) => { const [k, v] = l.split(': '); return `<span class="status ${k === 'Approved' ? 'ok' : 'warn'}">${esc(v)}</span>`; }).join('')}</div>` : '';
    return `<div class="ac" style="max-width:600px">
      <div class="ac-hero">${icon('shield', 'lg')}<div><div class="t">${esc(title ? title.text : '')}</div><div class="s">${esc(sub ? sub.text : '')}</div></div></div>
      <div class="ac-b">
        <dl class="ac-facts">${facts.map((f) => `<dt>${esc(f.title)}</dt><dd>${val(f)}</dd>`).join('')}
          ${appr ? `<dt>Approvals</dt><dd>${apprHtml}</dd>` : ''}
          ${plain.map((p) => { const mm = p.text.match(/^([^:]+): (.*)$/); return mm ? `<dt>${esc(cap(mm[1].replace(/^Compliance /, '')))}</dt><dd>${esc(cap(mm[2]))}</dd>` : `<dt></dt><dd>${esc(p.text)}</dd>`; }).join('')}
        </dl>
        ${subtle ? `<div class="ac-note">${esc(subtle.text)}</div>` : ''}
        ${choice ? `<div class="ac-choices">${choice.choices.map((c, n) => `<label class="${n === 1 ? 'on' : ''}"><span class="rd"></span>${esc(c.title)}</label>`).join('')}</div>` : ''}
        ${input ? `<div class="ac-input" style="height:44px">${esc(input.label || 'Reason')}</div>` : ''}
      </div>
      <div class="ac-actions">${(card.actions || []).map((x) => `<button class="btn ${x.style === 'positive' ? 'primary' : ''}">${esc(x.title)}</button>`).join('')}</div>
    </div>`;
  }

  function teams() {
    const i = byId(D.teamsCard.itemId);
    const g = D.teamsCard.gate;
    const approvals = i.events.filter((e) => e.type === 'approval' && e.gate === g);
    const posted = i.events.find((e) => e.type === 'card_posted' && e.gate === g) || approvals[0];
    const held = byId('WG-106').blocked.find((b) => b.action === 'teams:post_card');
    const waitingOn = i.summary.pending.map(role).join(', ');
    const tile = (t, c) => `<span class="tile" style="background:${c}">${esc(t)}</span>`;
    const body = `
      <div class="m365-body" style="grid-template-columns:300px 1fr">
        <div class="pane">
          <div class="pane-h">Teams<span style="margin-left:auto" class="icon-btn">${icon('filter')}</span></div>
          <div class="team">${tile('WR', '#00827d')}Wealth and Retirement Product</div>
          <div class="chan">General</div>
          <div class="chan on">Retirement product changes</div>
          <div class="chan">Investing product changes</div>
          <div class="chan">Steering group</div>
          <div class="team" style="margin-top:6px">${tile('PG', '#8764b8')}Product Governance</div>
          <div class="team">${tile('DL', '#ca5010')}Digital Delivery</div>
        </div>
        <div class="conv">
          <div class="conv-h">${tile('WR', '#00827d').replace('class="tile"', 'class="tile lg"')}<b>Retirement product changes</b><div class="tabs2"><span class="on">Posts</span><span>Files</span><span>Product Workbench</span></div></div>
          <div class="conv-b" style="gap:12px">
            <div class="msg" style="max-width:820px">${bot()}<div><div class="meta"><b>Lifecycle Coordinator</b>${esc(short(posted.at))}</div><div class="bubble"><b>${esc(i.id)}</b> needs one more decision before compliance review is accepted. <b style="color:#5b5fc7">@${esc(waitingOn)}</b>, this one is yours.${adaptive(D.teamsCard.card)}</div></div></div>
            ${approvals.map((a) => `<div class="msg-sys">${icon('checkCircle')}<span><b style="color:var(--text);font-weight:600">${esc(person(a.by))}</b> approved ${esc(i.id)} · ${esc((ACCEPT[a.acceptance] || '').toLowerCase())}</span><span class="faint">${esc(short(a.at))}</span></div>`).join('')}
            ${held ? `<div class="msg" style="max-width:820px">${bot()}<div><div class="meta"><b>Lifecycle Coordinator</b>${esc(short(held.at))}</div><div class="bubble">No ready-for-build card for <b>WG-106</b> yet. The stories fail ${held.codes.length} definition of ready checks and go back to the product owner.</div></div></div>` : ''}
          </div>
          <div class="composer">Start a post<span class="send">${icon('send')}</span></div>
        </div>
      </div>`;
    return m365('Microsoft Teams', 'Teams', body);
  }

  /* ---------- #copilot ---------- */
  function copilot() {
    const c = D.copilot;
    const srcIcon = (k) => (/mail/i.test(k) ? 'mail' : /meeting/i.test(k) ? 'calendar' : 'doc');
    const submitted = byId('WG-102');
    const turns = c.turns.map((t) => {
      if (t.role === 'user') return `<div class="cp-user">${esc(t.text)}</div>`;
      let h = `<p>${esc(t.text)}</p>`;
      if (t.brief) {
        const b = t.brief;
        h += `<p><b style="font-weight:600">${esc(b.title)}</b></p><ul>
          <li><b style="font-weight:600">Problem.</b> ${esc(b.problem)}<sup class="ref">1</sup></li>
          <li><b style="font-weight:600">Customer outcome.</b> ${esc(b.customer_outcome)}<sup class="ref">2</sup></li>
          <li><b style="font-weight:600">In scope.</b> ${b.in_scope.map(esc).join('; ')}<sup class="ref">3</sup></li>
          <li><b style="font-weight:600">Out of scope.</b> ${b.out_of_scope.map(esc).join('; ')}</li></ul>`;
        h += `<div class="cp-refs">${t.sources.map((s) => `<span class="cp-ref" title="${esc(s.detail)}"><span class="n">${s.n}</span>${icon(srcIcon(s.kind))}${esc(s.title)}</span>`).join('')}</div>`;
        h += `<div class="ac compact"><div class="ac-hero">${icon('shield', 'lg')}<div><div class="t">Confirm the facts</div><div class="s">Product Workbench · sets the risk class</div></div></div><div class="ac-b"><dl class="ac-facts">${t.facts.map((f) => `<dt>${esc(f.label)}</dt><dd>${esc(f.value)}${f.note ? `<span class="faint" style="font-weight:400"> · ${esc(f.note)}</span>` : ''}</dd>`).join('')}</dl></div><div class="ac-actions"><button class="btn primary">Submit</button><button class="btn">Change an answer</button></div></div>`;
      }
      if (t.confirmation) {
        h += `<div class="ac compact"><div class="ac-hero" style="border-bottom:0">${icon('checkCircle', 'lg')}<div><div class="t">Submitted as ${esc(submitted.id)}</div><div class="s">Waiting on ${esc(submitted.gates.brief.required.map(role).join(' and '))}</div></div><span style="margin-left:auto"><button class="btn sm">Open in Product Workbench</button></span></div></div>`;
        h += `<div class="cp-foot"><span class="guarded">${icon('shield')}Confirmed by you before submit</span><span>·</span><span>AI-generated content may be incorrect</span></div>`;
      }
      return `<div class="cp-ai">${bot()}<div class="content">${h}</div></div>`;
    });
    const body = `
      <div class="m365-body" style="grid-template-columns:260px 1fr">
        <div class="pane">
          <div class="pane-h">${icon('copilot', 'lg')}Copilot</div>
          <div class="chat-li">${icon('plus')}New chat</div>
          <div class="nav-label" style="padding:12px 14px 6px">Agents</div>
          <div class="chat-li on">${bot('sm')}<div class="cell-2"><b style="font-weight:600">Product Brief Assistant</b><span>Woodgrove</span></div></div>
          <div class="chat-li">${avatar('Researcher', 'sm')}<span>Researcher</span></div>
          <div class="chat-li">${avatar('Analyst', 'sm')}<span>Analyst</span></div>
          <div class="nav-label" style="padding:12px 14px 6px">Recent</div>
          <div class="chat-li"><span class="faint">Retirement income planner</span></div>
          <div class="chat-li"><span class="faint">Beneficiary nominations brief</span></div>
          <div class="chat-li"><span class="faint">Fee statement wording</span></div>
        </div>
        <div class="copilot-chat">
          <div class="cp-b" style="padding-top:14px;gap:12px">${turns.join('')}</div>
          <div class="cp-compose"><span>Message Product Brief Assistant</span><div class="tools">${icon('plus')}${icon('attach')}<span class="send">${icon('send')}</span></div></div>
        </div>
      </div>`;
    return m365('Copilot', 'Copilot', body);
  }

  /* ---------- #jira (neutral tracker mock, no Atlassian marks) ---------- */
  function jira() {
    const i = byId(D.jiraDraft.itemId);
    const st = i.stories.find((s) => s.id === D.jiraDraft.story);
    const jw = i.atlassian.writes.filter((x) => x.system === 'jira');
    const w = jw.find((x) => x.fields.summary.indexOf(' ' + st.id + ' ') > 0);
    const others = jw.filter((x) => x !== w);
    const hadRedaction = /\[[a-z-]+ removed\]/.test(w.fields.notes);
    const notes = esc(w.fields.notes).replace(/\[([a-z-]+) removed\]/g, (x, k) => `<span class="redact">${icon('eyeOff')}${esc(k.replace('-', ' '))} removed</span>`);
    const guard = byId('WG-107').blocked;
    const people = (t) => `<span class="lockd">${icon('lock')}${t}</span>`;
    const linked = (st.linked_findings || []).map((fid) => { const f = i.compliance.findings.find((x) => x.id === fid); return `<div class="row" style="padding:6px 0">${icon('link')}<span class="cite">${esc(f.clause_key)}</span><span>${esc(f.obligation)}</span><span class="status ${(FSTATE[f.state] || ['', ''])[1]}" style="margin-left:auto">${esc((FSTATE[f.state] || [human(f.state)])[0])}</span></div>`; }).join('');
    return `
    <div class="tk">
      <div class="tk-top">
        <span class="icon-btn">${icon('apps')}</span>
        <span class="prod"><span class="sq">${icon('check')}</span>Issue tracker</span>
        <div class="tnav"><span>Your work${icon('chevronDown')}</span><span style="background:var(--neutral-soft);color:var(--text)">Projects${icon('chevronDown')}</span><span>Filters${icon('chevronDown')}</span><span>Dashboards${icon('chevronDown')}</span></div>
        <button class="btn sm" style="margin-left:8px">${icon('plus')}Create</button>
        <div class="search">${icon('search')}<span>Search</span></div>
        <span class="icon-btn">${icon('bell')}</span>
        ${avatar(ME.name, 'sm')}
      </div>
      <div class="tk-body">
        <aside class="tk-side">
          <div class="tk-proj"><span class="pt">WD</span><div><div style="font-weight:600;font-size:13.5px">Agent drafts</div><div class="faint" style="font-size:12px">Sandbox project</div></div></div>
          <div class="nav-label">Planning</div>
          <a class="nav-item">${icon('grid')}<span>Board</span></a>
          <a class="nav-item">${icon('list')}<span>Backlog</span></a>
          <a class="nav-item active">${icon('inbox')}<span>Issues</span><span class="count">${jw.length}</span></a>
          <a class="nav-item">${icon('flag')}<span>Releases</span></a>
          <a class="nav-item">${icon('chart')}<span>Reports</span></a>
          <div class="nav-label">Shortcuts</div>
          <a class="nav-item" href="#workbench">${icon('layers')}<span>Product Workbench</span></a>
          <a class="nav-item">${icon('doc')}<span>Change management policy</span></a>
          <div class="spacer" style="flex:1"></div>
          <div class="faint" style="font-size:12px;padding:8px 10px">Agents write here only</div>
        </aside>
        <main class="tk-main">
          <div class="crumbs"><span>Jira (mock)</span>${icon('chevron')}<span>Projects</span>${icon('chevron')}<span>Agent drafts</span>${icon('chevron')}<b>${esc(w.key)}</b></div>
          <div class="tk-grid">
            <div style="min-width:0">
              <div class="tk-key" style="margin-top:0"><span class="ty" style="background:var(--text-3)">${icon('doc')}</span><span class="mono">${esc(w.key)}</span><span class="faint">·</span><span>Story</span></div>
              <h1>${esc(w.fields.summary)}</h1>
              <div class="row"><button class="btn sm">${icon('attach')}Attach</button><button class="btn sm">${icon('link')}Link issue</button><button class="btn sm">${icon('plus')}Add child</button><button class="btn sm subtle">${icon('more')}</button></div>
              <div class="tk-field"><div class="lbl">Description</div><div class="val">${esc(w.fields.description)}</div></div>
              <div class="tk-field"><div class="lbl">Acceptance criteria</div><ul class="tk-ac">${w.fields.acceptance.map((a) => `<li><b>Given</b><span>${esc(a.given)}</span><b>When</b><span>${esc(a.when)}</span><b>Then</b><span>${esc(a.then)}</span></li>`).join('')}</ul></div>
              <div class="tk-field"><div class="lbl">Notes ${hadRedaction ? `<span class="badge bad">${icon('shield')}Removed by guard</span>` : ''}</div><div class="val">${notes || '<span class="faint">None</span>'}</div></div>
              <div class="tk-field"><div class="lbl">Linked compliance findings</div>${linked || '<span class="faint">None</span>'}</div>
              <div class="tk-field"><div class="lbl">Related drafts</div>${others.map((o) => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line)"><span class="ty" style="width:16px;height:16px;border-radius:3px;background:var(--text-3);display:grid;place-items:center"><svg class="i" style="width:11px;height:11px;stroke:#fff" viewBox="0 0 24 24"><path d="M6 3h8l5 5v13H6z"/></svg></span><span class="mono">${esc(o.key)}</span><span class="ellipsis">${esc(o.fields.summary)}</span><span class="status" style="margin-left:auto">Draft</span></div>`).join('')}</div>
              <div class="tk-comment">${avatar(ME.name, 'sm')}<div class="box">Add a comment...</div></div>
            </div>
            <div>
              <div class="row"><span class="tk-status">Draft${icon('chevronDown')}</span>${people('Status is set by people only')}</div>
              <div class="tk-panel">
                <div class="hd">Details</div>
                <div class="bd"><dl class="props">
                  <dt>Assignee</dt><dd>${people('Unassigned')}</dd>
                  <dt>Reporter</dt><dd><div class="person">${bot('sm')}Lifecycle Coordinator</div></dd>
                  <dt>Labels</dt><dd><div class="row wrap">${w.labels.map((l) => `<span class="badge ${l === 'agent-draft' ? 'ai' : 'outline'}">${esc(l)}</span>`).join('')}</div></dd>
                  <dt>Sprint</dt><dd>${people('None')}</dd>
                  <dt>Priority</dt><dd>${people('Not set')}</dd>
                  <dt>Workbench item</dt><dd><a class="mono" href="#item/${esc(i.id)}">${esc(i.id)}</a></dd>
                  <dt>Ready</dt><dd>${i.dor && i.dor.ready ? '<span class="status ok">Passes</span>' : '<span class="status bad">Fails</span>'} <span class="guarded" style="margin-left:6px">${icon('shield')}Checked by policy</span></dd>
                  <dt>Created</dt><dd class="num">${esc(day(w.at))}</dd>
                </dl></div>
              </div>
              <div class="tk-panel">
                <div class="hd">${icon('shield')}Guard activity<span class="faint" style="margin-left:auto;font-weight:400;font-size:12.5px">${guard.length} blocked</span></div>
                <div class="list">${guard.slice(0, 4).map((b) => `<div class="li" style="padding:9px 14px">${icon('lock')}<div class="body"><div style="font-weight:500">${esc(blockedTitle(b))}</div><div class="meta" style="margin-top:2px"><span>${esc(b.message)}</span></div></div></div>`).join('')}</div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>`;
  }

  /* ---------- #metrics ---------- */
  function lineChart(series, opts) {
    const W = D.history.weeks, n = W.length;
    const VW = 520, VH = opts.h || 190, L = 36, R = 12, T = 12, B = 24;
    const x = (k) => L + ((VW - L - R) * k) / (n - 1);
    const y = (v) => T + (VH - T - B) * (1 - v / opts.max);
    const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => { const v = opts.max * f; return `<line x1="${L}" x2="${VW - R}" y1="${y(v)}" y2="${y(v)}" stroke="#ececf0"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${opts.fmt(v)}</text>`; }).join('');
    const thr = opts.threshold != null ? `<line x1="${L}" x2="${VW - R}" y1="${y(opts.threshold)}" y2="${y(opts.threshold)}" stroke="#1a1a1f" stroke-width="1.2" stroke-dasharray="5 4"/>` : '';
    const lines = series.map((s) => { const pts = W.map((w, k) => `${x(k)},${y(w[s.key])}`).join(' '); return `<polyline fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${pts}"/><circle cx="${x(n - 1)}" cy="${y(W[n - 1][s.key])}" r="3.5" fill="${s.color}"/>`; }).join('');
    const lbl = (k) => new Date(W[k].week).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
    const axis = [0, Math.floor((n - 1) / 2), n - 1].map((k, j) => `<text x="${x(k)}" y="${VH - 6}" text-anchor="${j === 0 ? 'start' : j === 2 ? 'end' : 'middle'}">${lbl(k)}</text>`).join('');
    return `<svg class="chart" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(opts.label)}">${grid}${thr}${lines}${axis}</svg>`;
  }

  function metrics() {
    const W = D.history.weeks, n = W.length, first = W[0], last = W[n - 1];
    const A = D.history.agents, T = D.autonomy.thresholds;
    let asIs = 0, drafts = 0; Object.keys(A).forEach((k) => { asIs += A[k].asIs; drafts += A[k].drafts; });
    const avgAccept = W.map((w) => (w.briefAcceptedAsIs + w.complianceAcceptedAsIs + w.storiesAcceptedAsIs) / 3);
    const SERIES = [
      { key: 'briefAcceptedAsIs', agent: 'brief-shaper', color: '#0f6cbd' },
      { key: 'complianceAcceptedAsIs', agent: 'compliance-reviewer', color: '#8764b8' },
      { key: 'storiesAcceptedAsIs', agent: 'story-writer', color: '#00827d' },
    ];
    const gateBars = Object.keys(D.gates).map((g) => {
      const hs = D.items.map((i) => i.metrics[g]).filter((m) => m && m.passed && m.hoursInGate != null).map((m) => m.hoursInGate);
      return { g, v: hs.reduce((a, b) => a + b, 0) / (hs.length || 1), n: hs.length, open: D.items.filter((i) => i.summary.gate === g).length };
    });
    const maxBar = Math.max(...gateBars.map((b) => b.v));
    const RW = [['asIs', 'As drafted', '#107c10'], ['minor', 'Minor edits', '#e8a10a'], ['major', 'Major edits', '#c50f1f'], ['returns', 'Returned', '#8a8a95']];
    const s = D.steering.sent, bl = D.steering.blocked;
    const page = `
    <div class="page">
      <div class="page-head">
        <div><h1>Metrics</h1><div class="sub">${n} synthetic pilot weeks, ${esc(day(D.history.period.from))} to ${esc(day(D.history.period.to))}</div></div>
        <div class="actions"><div class="seg" style="align-self:center"><span>4 weeks</span><span class="on">12 weeks</span></div><button class="btn">${icon('download')}Export</button><button class="btn primary">${icon('mail')}Share with steering</button></div>
      </div>
      <div class="grid g-4">
        <div class="card kpi"><div class="label">${icon('activity')}Idea to ready</div><div class="value">${last.ideaToReadyDays}<small>days</small></div><div class="foot"><span class="delta up">-${first.ideaToReadyDays - last.ideaToReadyDays} d</span>since week 1</div></div>
        <div class="card kpi"><div class="label">${icon('clock')}Compliance gate</div><div class="value">${last.complianceGateDays}<small>days</small></div>${spark(W.map((w) => w.complianceGateDays), '#107c10')}</div>
        <div class="card kpi"><div class="label">${icon('alert')}Stories failing ready</div><div class="value">${pct(last.storiesFailingDoR)}</div><div class="foot"><span class="delta up">-${Math.round((first.storiesFailingDoR - last.storiesFailingDoR) * 100)} pts</span>at first check</div></div>
        <div class="card kpi"><div class="label">${icon('checkCircle')}Approved as drafted</div><div class="value">${pct(asIs / drafts)}<small>of ${drafts}</small></div>${spark(avgAccept, '#0f6cbd')}</div>
      </div>
      <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.45fr) minmax(0,1fr)">
        <div class="card">
          <div class="card-h"><h3>Time in gate</h3><div class="right">Average, passed gates</div></div>
          <div class="card-b"><div class="bars" style="height:176px;gap:24px">${gateBars.map((b) => `<div class="b"><em>${esc(hrs(b.v))}</em><i style="height:${Math.round((b.v / maxBar) * 120)}px"></i><span>${esc(GATE_NOUN[b.g] === 'stories' ? 'Ready' : cap(b.g))}</span></div>`).join('')}</div>
            <div class="spread" style="margin-top:12px;font-size:12.5px;color:var(--text-2)">${gateBars.map((b) => `<span>${esc(cap(b.g))} <b class="num" style="color:var(--text)">${b.open}</b> open</span>`).join('')}</div>
          </div>
        </div>
        <div class="card">
          <div class="card-h"><h3>Approved as drafted, by week</h3><div class="right">Autonomy bar ${pct(T.minAcceptedAsIsRate)}</div></div>
          <div class="card-b">${lineChart(SERIES, { max: 1, fmt: (v) => Math.round(v * 100) + '%', threshold: T.minAcceptedAsIsRate, label: 'Approved as drafted by week' })}<div class="lg" style="margin-top:8px">${SERIES.map((x) => `<span><i style="background:${x.color}"></i>${esc(AGENTS[x.agent].name)}</span>`).join('')}</div></div>
        </div>
        <div class="card">
          <div class="card-h"><h3>Rework by agent</h3><div class="right">Max ${pct(T.maxReworkRate)}</div></div>
          <div class="card-b">
            ${Object.keys(A).map((k) => { const a = A[k], tot = a.asIs + a.minor + a.major + a.returns; return `<div class="rw-row"><div class="spread"><span>${esc(AGENTS[k].name)}</span><span class="num" style="${a.reworkRate > T.maxReworkRate ? 'color:var(--bad);font-weight:600' : ''}">${pct(a.reworkRate)} rework</span></div><div class="stackbar">${RW.map(([f, , c]) => `<i style="width:${(a[f] / tot) * 100}%;background:${c}"></i>`).join('')}</div></div>`; }).join('')}
            <div class="lg two" style="margin-top:12px">${RW.map(([, l, c]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</div>
          </div>
        </div>
      </div>
      <div class="grid g-main">
        <div class="card">
          <div class="card-h"><h3>Autonomy evidence</h3><div class="right">A person decides any change</div></div>
          <table class="data" style="table-layout:fixed">
            <thead><tr><th style="width:24%">Agent</th><th class="r" style="width:11%">Reviewed</th><th style="width:19%">As drafted</th><th class="r" style="width:10%">Rework</th><th class="r" style="width:11%">Guard rate</th><th>Evidence</th></tr></thead>
            <tbody>${Object.keys(A).map((k) => { const a = A[k], ev = D.autonomy.pilot[k], rv = a.drafts + a.returns, g = a.guardInterventions / rv; return `
              <tr><td><div class="person">${bot('sm')}<span class="title">${esc(AGENTS[k].name)}</span></div></td>
              <td class="r num">${rv}</td>
              <td><div class="row"><span class="num" style="width:36px">${pct(a.acceptedAsIsRate)}</span><div class="meter" style="flex:1"><i style="width:${a.acceptedAsIsRate * 100}%;background:${a.acceptedAsIsRate >= T.minAcceptedAsIsRate ? 'var(--ok)' : 'var(--accent)'}"></i><b style="left:${T.minAcceptedAsIsRate * 100}%"></b></div></div></td>
              <td class="r num" style="${a.reworkRate > T.maxReworkRate ? 'color:var(--bad)' : ''}">${pct(a.reworkRate)}</td>
              <td class="r num" style="${g > T.maxGuardInterventionRate ? 'color:var(--bad)' : ''}">${pct(g)}</td>
              <td>${ev.meetsBar ? '<span class="status ok">Meets the bar</span>' : `<span class="status warn" title="${esc(ev.reasons.join('; '))}">Not yet</span><span class="faint" style="font-size:12px"> · ${ev.reasons.length} checks missed</span>`}</td></tr>`; }).join('')}
            </tbody>
          </table>
        </div>
        <div class="card">
          <div class="card-h"><h3>Steering summary</h3><div class="right">Outlook</div></div>
          <div class="list">
            <div class="li">${bot()}<div class="body"><div class="t ellipsis">${esc(s.subject)}</div><div class="meta" style="margin-top:2px"><span>To ${esc(s.to.map(person).join(', '))}</span></div><div class="meta"><span class="status ok" style="font-size:12px">Sent ${esc(day(s.at))}</span></div></div></div>
            <div class="li">${bot()}<div class="body"><div class="t ellipsis">${esc(bl.subject)}</div><div class="meta" style="margin-top:6px"><span class="status bad" style="font-size:12px">Not sent ${esc(day(bl.at))}</span></div><div class="callout bad" style="margin-top:8px;font-size:12.5px">${icon('lock')}<div>${bl.blocked.map((b) => `<span class="mono">${esc(b.recipient)}</span>`).join(', ')} is outside woodgrovebank.com.</div></div></div></div>
          </div>
        </div>
      </div>
    </div>`;
    return appShell('metrics', ['Woodgrove', 'Metrics'], page);
  }

  function render() {
    const [view, a, b] = (location.hash.replace('#', '') || 'workbench').split('/');
    const v = VIEWS.indexOf(view) >= 0 ? view : 'workbench';
    document.body.dataset.view = v;
    root.innerHTML = ({ workbench, item: () => item(a, b), teams, copilot, jira, metrics })[v]();
    const pick = document.getElementById('pick');
    if (pick) pick.addEventListener('change', () => { location.hash = 'item/' + pick.value; });
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', render);
  render();
})();
