const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadWorkflow, code, items, run, nodes, gemini, dateOffset } = require('./n8n-runner');


const WF = loadWorkflow('feedback-intelligence-engine.json');

async function parse(geminiReplies) {
  const [cfg] = await run(code(WF, 'Config'));
  const trig = [
    { json: { id: 'rec1', fields: { 'Feedback ID': 1, Rating: 1, Comment: 'Waited 3 hours and they scratched my door.', 'Location Name': ['Wuse II'], 'Manager Chat ID': ['111'], 'Customer Name': ['Chidi O.'], 'Job ID': ['SW-1004'] } } },
    { json: { id: 'rec2', fields: { 'Feedback ID': 2, Rating: 5, Comment: 'Fast and friendly!', 'Location Name': ['Lekki'], 'Manager Chat ID': ['222'], 'Customer Name': ['Amaka E.'], 'Job ID': ['SW-1010'] } } },
  ];
  const n = { Config: items([cfg]), 'New Feedback (Airtable)': items(trig) };
  n['Prepare Prompt'] = items(await run(code(WF, 'Prepare Prompt'), { $: nodes(n) }));
  return run(code(WF, 'Parse & Validate'), { $: nodes(n), $input: items(geminiReplies) });
}

test('an angry review is scored negative and alerts the manager', async () => {
  const [r] = await parse([gemini('```json\n{"sentiment":"Negative","sentimentScore":-0.9,"urgency":"High","topic":"Quality of work","summary":"Long wait.","suggestedReply":"Sorry"}\n```'), gemini('{}')]);
  assert.equal(r.json.sentiment, 'Negative');
  assert.equal(r.json.needsAlert, true);
});

test('unreadable AI output is treated as urgent, so nothing is missed', async () => {
  const out = await parse([gemini('{}'), gemini('not json')]);
  assert.equal(out[1].json.urgency, 'High');
  assert.match(out[1].json.reviewNote, /Could not parse/);
});

test('the weekly scorecard puts the lowest-rated branch first', async () => {
  const [cfg] = await run(code(WF, 'Config'));
  const rows = [
    { json: { id: 'a', 'Location Name': ['Wuse II'], Rating: 2, Sentiment: 'Negative', Topic: 'Wait time' } },
    { json: { id: 'b', 'Location Name': ['Wuse II'], Rating: 4, Sentiment: 'Positive', Topic: 'Wait time' } },
    { json: { id: 'c', 'Location Name': ['Lekki'], Rating: 5, Sentiment: 'Positive', Topic: 'Staff attitude' } },
  ];
  const [out] = await run(code(WF, 'Build Scorecard'), { $: nodes({ 'Config (weekly)': items([cfg]) }), $input: items(rows) });
  assert.ok(out.json.text.indexOf('Wuse II') < out.json.text.indexOf('Lekki'));
});
