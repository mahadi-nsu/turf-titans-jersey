import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');
const id = '8ac6cd9c-e76c-43dd-b415-974385f2587e';
const input = { name: 'MAHADI', number: '07', size: 'M', phone: '01700000000', submissionId: id, confirmed: true, website: '', schemaVersion: 2, sleeve: 'half', paymentStatus: 'unpaid' };

function fixture({ busy = false } = {}) {
  const rows = [['Submitted at', 'Jersey name', 'Jersey number', 'Size', 'Phone number', 'Submission ID', 'Sleeve', 'Payment status']];
  const cache = new Map();
  const formats = [];
  let locked = false;
  const sheet = {
    getLastRow: () => rows.length,
    getMaxRows: () => 1000,
    getRange(row, column, height = 1, width = 1) {
      return {
        setNumberFormat(value) { formats.push({ row, column, width, value }); return this; },
        setValues(values) { rows[row - 1] = values[0]; return this; },
        getDisplayValues() { return [rows[row - 1].slice(column - 1, column - 1 + width).map(String)]; },
        createTextFinder(needle) {
          return { matchEntireCell() { return this; }, useRegularExpression() { return this; }, findNext() {
            const found = rows.findIndex((entry, index) => index > 0 && entry[5] === needle);
            return found < 0 ? null : { getRow: () => found + 1 };
          } };
        },
      };
    },
  };
  const context = vm.createContext({
    CacheService: { getScriptCache: () => ({ get: key => cache.get(key) || null, put: (key, value) => cache.set(key, value) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => { locked = !busy; return locked; }, hasLock: () => locked, releaseLock: () => { locked = false; } }) },
    SpreadsheetApp: { openById: spreadsheetId => {
      assert.equal(spreadsheetId, '1-OSdygwUTMObMTOfxnHPzn_ePCi7zvcNBy_L7CajHqE');
      return { getSheetById: sheetId => { assert.equal(sheetId, 0); return sheet; } };
    }, flush() {} },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) },
  });
  vm.runInContext(source, context);
  return { rows, formats, post: value => JSON.parse(context.doPost({ postData: { contents: JSON.stringify(value) } }).text),
    get: params => context.doGet({ parameter: params }).text };
}

test('stores a valid jersey in the fixed Sheet and keeps leading zeroes as text', () => {
  const f = fixture();
  assert.equal(f.post(input).ok, true);
  assert.equal(f.rows.length, 2);
  assert.deepEqual(Array.from(f.rows[1].slice(1)), ['MAHADI', '07', 'M', '01700000000', id, 'Half sleeve', 'Not paid']);
  assert.ok(f.formats.some(format => format.column === 2 && format.width === 7 && format.value === '@'));
});

test('retrying the same ID acknowledges the existing row without a duplicate', () => {
  const f = fixture();
  assert.equal(f.post(input).ok, true);
  assert.equal(f.post(input).ok, true);
  assert.equal(f.rows.length, 2);
});

test('reusing an ID with changed details cannot overwrite a submitted row', () => {
  const f = fixture();
  f.post(input);
  assert.equal(f.post({ ...input, name: 'MESSI' }).ok, false);
  assert.equal(f.rows.length, 2);
  assert.equal(f.rows[1][1], 'MAHADI');
});

test('rejects invalid fields, missing confirmation and honeypot submissions', () => {
  for (const change of [{ name: '=IMPORTXML()' }, { number: '100' }, { size: '4XL' }, { phone: '123' }, { confirmed: false }, { website: 'spam' }, { sleeve: 'other' }, { sleeve: undefined }, { paymentStatus: '' }, { paymentStatus: undefined }, { paymentStatus: 'verified' }, { schemaVersion: 3 }]) {
    const f = fixture();
    assert.equal(f.post({ ...input, ...change }).ok, false);
    assert.equal(f.rows.length, 1);
  }
});

test('receipt lookup reports success without exposing player data', () => {
  const f = fixture();
  f.post(input);
  const receipt = JSON.parse(f.get({ action: 'receipt', id }));
  assert.deepEqual(receipt, { ok: true, submissionId: id });
  assert.ok(!JSON.stringify(receipt).includes(input.phone));
  assert.ok(!JSON.stringify(receipt).includes(input.name));
});

test('unknown receipt lookup does not create a submission', () => {
  const f = fixture();
  assert.equal(JSON.parse(f.get({ action: 'receipt', id })).pending, true);
  assert.equal(f.rows.length, 1);
  assert.match(f.get({ action: 'receipt', id, callback: 'turfReceipt_test' }), /^turfReceipt_test\(/);
  assert.doesNotMatch(f.get({ action: 'receipt', id, callback: 'alert(1)' }), /alert\(/);
});

test('a busy writer cannot append an unprotected row', () => {
  const f = fixture({ busy: true });
  assert.equal(f.post(input).ok, false);
  assert.equal(f.rows.length, 1);
});


test('stores every sleeve and self-reported payment combination with the correct extra charge', () => {
  for (const sleeve of ['half', 'full']) {
    for (const paymentStatus of ['paid', 'unpaid']) {
      const f = fixture();
      assert.equal(f.post({ ...input, sleeve, paymentStatus }).ok, true);
      assert.equal(f.rows[1][6], sleeve === 'full' ? 'Full sleeve (+৳50)' : 'Half sleeve');
      assert.equal(f.rows[1][7], paymentStatus === 'paid' ? 'Paid' : 'Not paid');
    }
  }
});

test('a retry cannot change sleeve or payment status under an existing submission ID', () => {
  const f = fixture();
  f.post(input);
  assert.equal(f.post({ ...input, sleeve: 'full' }).ok, false);
  assert.equal(f.post({ ...input, paymentStatus: 'paid' }).ok, false);
  assert.equal(f.rows.length, 2);
  assert.equal(f.rows[1][6], 'Half sleeve');
  assert.equal(f.rows[1][7], 'Not paid');
});

test('already-open older forms still submit and retry with the new fields left unknown', () => {
  const { schemaVersion, sleeve, paymentStatus, ...legacy } = input;
  const f = fixture();
  assert.equal(f.post(legacy).ok, true);
  assert.equal(f.post(legacy).ok, true);
  assert.equal(f.rows.length, 2);
  assert.equal(f.rows[1][6], '');
  assert.equal(f.rows[1][7], '');
});
