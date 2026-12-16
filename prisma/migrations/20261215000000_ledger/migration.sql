ALTER TABLE transactions ALTER COLUMN amount TYPE numeric(20,2) USING amount::numeric(20,2),
 ADD COLUMN request_id text UNIQUE,
 ADD CHECK (amount > 0 AND amount <> 'NaN'::numeric AND account_from IS DISTINCT FROM account_to);
CREATE INDEX ON transactions(account_from);
CREATE INDEX ON transactions(account_to);
CREATE INDEX ON transactions(parent_id);
CREATE INDEX ON accounts(user_id);
CREATE UNIQUE INDEX ON users(name);
SELECT setval(pg_get_serial_sequence('users','id'),max(id)) FROM users;
SELECT setval(pg_get_serial_sequence('accounts','id'),max(id)) FROM accounts;
SELECT setval(pg_get_serial_sequence('transactions','id'),max(id)) FROM transactions;

CREATE VIEW postings AS
SELECT t.id, p.account_id, p.other_id, t.created_at,
 CASE WHEN t.status='COMPLETED' THEN p.delta ELSE 0 END AS settled,
 CASE WHEN t.status='HELD' AND p.delta<0 AND NOT EXISTS
 (SELECT 1 FROM transactions c WHERE c.parent_id=t.id AND c.status IN ('COMPLETED','FAILED'))
 THEN -p.delta ELSE 0 END AS reserved, t.status
FROM transactions t CROSS JOIN LATERAL
 (VALUES (account_from,account_to,-amount),(account_to,account_from,amount)) p(account_id,other_id,delta)
WHERE p.account_id IS NOT NULL;
