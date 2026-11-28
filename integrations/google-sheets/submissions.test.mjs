import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const source = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');
const id = '8ac6cd9c-e76c-43dd-b415-974385f2587e';
const input = { name: 'MAHADI', number: '07', size: 'M', phone: '01700000000', submissionId: id, confirmed: true, website: '', schemaVersion: 2, sleeve: 'half', paymentStatus: 'unpaid' };

function fixture({ busy = false } = {}) {
  const rows = [['Submitted at', 'Jersey name', 'Jersey number', 'Size', 'Phone number', 'Submission ID', 'Sleeve', 'Payment status']];
  const cache = new Map();
  const formats = [];
  let locked = false;
  const sheets = new Map();
  function makeSheet(data) {
    return {
      getLastRow: () => data.length,
      getMaxRows: () => 1000,
      hideSheet() {},
      getRange(row, column, height = 1, width = 1) {
        return {
          setNumberFormat(value) { formats.push({ row, column, width, value }); return this; },
          setValues(values) {
            for (let y = 0; y < height; y++) {
              data[row - 1 + y] ||= [];
              for (let x = 0; x < width; x++) data[row - 1 + y][column - 1 + x] = values[y][x];
            }
            return this;
          },
          getDisplayValues() { return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => String(data[row - 1 + y]?.[column - 1 + x] ?? ''))); },
          createTextFinder(needle) {
            return { matchEntireCell() { return this; }, useRegularExpression() { return this; }, findNext() {
              for (let index = row - 1; index < row - 1 + height; index++) {
                if (data[index]?.[column - 1] === needle) return { getRow: () => index + 1 };
              }
              return null;
            } };
          },
        };
      },
    };
  }
  const sheet = makeSheet(rows);
  const book = {
    getSheetById: sheetId => { assert.equal(sheetId, 0); return sheet; },
    getSheetByName: name => sheets.has(name) ? makeSheet(sheets.get(name)) : null,
    insertSheet: name => { const values = []; sheets.set(name, values); return makeSheet(values); },
  };
  const context = vm.createContext({
    Utilities: { DigestAlgorithm: { SHA_256: 'sha256' }, computeDigest: (algorithm, value) => Array.from(createHash(algorithm).update(value).digest()) },
    CacheService: { getScriptCache: () => ({ get: key => cache.get(key) || null, put: (key, value) => cache.set(key, value) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => { locked = !busy; return locked; }, hasLock: () => locked, releaseLock: () => { locked = false; } }) },
    SpreadsheetApp: { openById: spreadsheetId => {
      assert.equal(spreadsheetId, '1-OSdygwUTMObMTOfxnHPzn_ePCi7zvcNBy_L7CajHqE');
      return book;
    }, flush() {} },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) },
  });
  vm.runInContext(source, context);
  return { rows, formats, cache, sheets, post: value => JSON.parse(context.doPost({ postData: { contents: JSON.stringify(value) } }).text),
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

const updateId = 'f1234567-1234-4321-8321-123456789abc';
const laterId = 'f2234567-1234-4321-8321-123456789abc';

test('same phone fills old blank fields without modifying original data or creating a row', () => {
  for (const phone of ['01700000000', '8801700000000', '+880 1700-000000']) {
    const f = fixture();
    const original = [new Date(), 'ORIGINAL', '08', 'XL', '01700000000', id, '', ''];
    f.rows.push([...original]);
    const result = f.post({ ...input, submissionId: updateId, phone, sleeve: 'full', paymentStatus: 'paid' });
    assert.equal(result.ok, true);
    assert.equal(result.updated, true);
    assert.equal(f.rows.length, 2);
    assert.deepEqual(f.rows[1].slice(0, 6), original.slice(0, 6));
    assert.deepEqual(f.rows[1].slice(6), ['Full sleeve (+৳50)', 'Paid']);
  }
});

test('matching recognizes an international number already stored in the sheet', () => {
  const f = fixture();
  f.rows.push([new Date(), 'OLD', '09', 'L', '+8801700000000', id, '', '']);
  assert.equal(f.post({ ...input, submissionId: updateId }).updated, true);
  assert.equal(f.rows.length, 2);
  assert.equal(f.rows[1][4], '+8801700000000');
});

test('update receipt survives cache eviction and a stale retry cannot undo a newer update', () => {
  const f = fixture();
  f.rows.push([new Date(), 'OLD', '08', 'XL', input.phone, id, '', '']);
  const update = { ...input, submissionId: updateId, sleeve: 'full', paymentStatus: 'paid' };
  assert.equal(f.post(update).updated, true);
  f.cache.clear();
  assert.deepEqual(JSON.parse(f.get({ action: 'receipt', id: updateId })), { ok: true, updated: true, submissionId: updateId });
  assert.equal(f.post({ ...input, submissionId: laterId }).updated, true);
  f.cache.clear();
  assert.equal(f.post(update).ok, true);
  assert.equal(f.rows[1][6], 'Half sleeve');
  assert.equal(f.rows[1][7], 'Not paid');
  assert.equal(f.post({ ...update, paymentStatus: 'unpaid' }).ok, false);
  assert.equal(f.rows.length, 2);
  assert.equal(f.sheets.get('_Update receipts').length, 3);
});

test('ambiguous duplicate phone numbers are never updated or duplicated automatically', () => {
  const f = fixture();
  f.rows.push([new Date(), 'ONE', '08', 'M', input.phone, id, '', '']);
  f.rows.push([new Date(), 'TWO', '09', 'L', '+8801700000000', laterId, '', '']);
  const before = JSON.stringify(f.rows);
  const result = f.post({ ...input, submissionId: updateId });
  assert.equal(result.ok, false);
  assert.match(result.error, /More than one/);
  assert.equal(JSON.stringify(f.rows), before);
});

test('old forms do not blank out newly saved fields on a matching phone', () => {
  const f = fixture();
  f.rows.push([new Date(), 'OLD', '08', 'XL', input.phone, id, 'Full sleeve (+৳50)', 'Paid']);
  const { schemaVersion, sleeve, paymentStatus, ...legacy } = input;
  assert.equal(f.post({ ...legacy, submissionId: updateId }).ok, true);
  assert.equal(f.rows[1][6], 'Full sleeve (+৳50)');
  assert.equal(f.rows[1][7], 'Paid');
  assert.equal(f.rows.length, 2);
});

test('normalized phones share the cooldown while new phones still create rows', () => {
  const f = fixture();
  f.post(input);
  assert.equal(f.post({ ...input, phone: '+8801700000000', submissionId: updateId }).ok, false);
  assert.equal(f.post({ ...input, phone: '01800000000', submissionId: laterId }).ok, true);
  assert.equal(f.rows.length, 3);
});
