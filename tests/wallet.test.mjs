import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

async function run(query) {
  const res = await fetch(process.env.WALLET_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(res.status, 200);
  return res.json();
}

test('seed wallets match the published responses', async () => {
  const readme = readFileSync('README.md', 'utf8');
  for (const name of ['Alice', 'Bob', 'Charlie']) {
    const expected = JSON.parse(
      readme
        .split('### ' + name + '\n')[1]
        .split('```json')[1]
        .split('```')[0],
    );
    assert.deepEqual(
      await run(
        `{user(name:"${name}"){name accounts{currency balance available transactions{amount createdAt}} monthlyStats{month income expense count}}}`,
      ),
      expected,
    );
  }
  assert.deepEqual(await run('{user(name:"Nobody"){name}}'), {
    data: { user: null },
  });
});

test('retry, concurrent spending, transfer and validation', async () => {
  const deposit =
    'mutation {deposit(accountId:104,amount:"1.00",requestId:"initial")}';
  const results = await Promise.all(
    Array.from({ length: 6 }, () => run(deposit)),
  );
  assert.ok(results[0].data?.deposit > 70, JSON.stringify(results[0]));
  for (const result of results) assert.deepEqual(result, results[0]);
  const attempts = await Promise.all(
    [1, 2].map((i) =>
      run(`mutation {withdraw(accountId:104,amount:"0.60",requestId:"w${i}")}`),
    ),
  );
  assert.equal(attempts.filter((r) => r.data?.withdraw).length, 1);
  assert.equal(
    attempts.find((r) => r.errors).errors[0].message,
    'Insufficient available funds',
  );
  for (const operation of [
    'deposit(accountId:104,amount:"2",requestId:"initial")',
    'deposit(accountId:104,amount:"0.001",requestId:"scale")',
    'deposit(accountId:104,amount:"0",requestId:"zero")',
    'withdraw(accountId:102,amount:"302",requestId:"held")',
    'transfer(from:104,to:101,amount:"0.10",requestId:"fx")',
    'transfer(from:104,to:104,amount:"0.10",requestId:"self")',
    'withdraw(accountId:9999,amount:"1",requestId:"unknown")',
  ])
    assert.equal(
      (await run('mutation {' + operation + '}')).errors[0].extensions.code,
      'BAD_USER_INPUT',
    );
  const sent = await run(
    'mutation {transfer(from:104,to:302,amount:"0.40",requestId:"send")}',
  );
  assert.ok(sent.data?.transfer);
  const { data } = await run(
    '{a:user(name:"Alice"){accounts{available}} c:user(name:"Charlie"){accounts{available}}}',
  );
  assert.equal(data.a.accounts[3].available, '0.00');
  assert.equal(data.c.accounts[1].available, '0.40');
});
