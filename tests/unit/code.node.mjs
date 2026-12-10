import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeCases, initialCodeState, selectCodePreset, submitCodeQuestion, toggleCodeEvidence, codeReference, copyCodeReference } from '../../src/features/code/model/code.ts';

test('initial scenario uses the actual V24 accident example and default question', () => {
  const state = initialCodeState();
  assert.equal(state.scenario, 'accident'); assert.equal(state.question, 'در ثبت حادثه قطعی چه کنترل‌هایی انجام می‌شود؟');
  assert.equal(state.noMatch, false); assert.equal(state.evidence, false);
  assert.equal(codeCases.accident.commit, 'a7f3c9d');
});
test('V24 question matching uses normalized keywords and premium > claim > accident priority', () => {
  for (const [question, scenario] of [['محاسبه حق بیمه حادثه و پرونده', 'premium'], ['پرداخت', 'premium'], ['HaghBimeh', 'premium'], ['ثبت پرونده حادثه', 'claim'], [' CLAIM ', 'claim'], ['حادثه تكراري', 'accident'], ['ACCIDENT', 'accident']]) {
    const result = submitCodeQuestion(initialCodeState(), question); assert.equal(result.scenario, scenario); assert.equal(result.noMatch, false);
  }
});
test('unrelated or blank question hides stale answer and evidence', () => {
  const state = toggleCodeEvidence(selectCodePreset('claim'));
  for (const question of ['سلام', '  ']) {
    const result = submitCodeQuestion(state, question); assert.equal(result.scenario, 'claim'); assert.equal(result.noMatch, true); assert.equal(result.evidence, false);
    assert.equal(toggleCodeEvidence(result), result);
  }
});
test('selecting a preset resets the question, no-match and evidence', () => {
  const state = selectCodePreset('premium'); assert.equal(state.question, 'در محاسبه حق بیمه چه کنترل‌هایی انجام می‌شود؟'); assert.equal(state.noMatch, false); assert.equal(state.evidence, false);
  assert.equal(toggleCodeEvidence(state).evidence, true); assert.equal(toggleCodeEvidence(toggleCodeEvidence(state)).evidence, false);
  assert.equal(submitCodeQuestion(toggleCodeEvidence(state), 'claim').evidence, false);
});
test('references use the exact sample file, method, lines and commit', () => {
  assert.equal(codeReference('accident'), 'HadesehService.java · createHadesehGhatei() · lines 140–152 · a7f3c9d');
  assert.equal(codeReference('premium'), 'HaghBimehService.java · calculateHaghBimeh() · lines 81–106 · b42f19a');
  assert.equal(codeReference('claim'), 'ParvandehKhesaratService.java · create() · lines 42–79 · d581e40');
});
test('clipboard copy uses exact reference and reports unavailable or rejected copy', async () => {
  let copied = ''; assert.equal(await copyCodeReference('claim', async (text) => { copied = text; }), true);
  assert.equal(copied, 'ParvandehKhesaratService.java · create() · lines 42–79 · d581e40');
  assert.equal(await copyCodeReference('claim'), false);
  assert.equal(await copyCodeReference('claim', async () => { throw new Error('denied'); }), false);
});
