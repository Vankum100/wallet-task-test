import { Injectable } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { Prisma } from './generated/prisma/client.js';
import { PrismaService } from './prisma/prisma.service.js';

function reject(message: string): never {
  throw new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}
@Injectable()
export class Ledger {
  constructor(private readonly db: PrismaService) {}
  post(
    from: number | null,
    to: number | null,
    value: string,
    requestId: string,
  ) {
    if (from === to || !/^[\w-]{1,100}$/.test(requestId))
      reject('Invalid accounts or request ID');
    if (!/^(0|[1-9]\d{0,17})(\.\d{1,2})?$/.test(value))
      reject('Invalid decimal amount');
    const amount = new Prisma.Decimal(value);
    if (!amount.gt(0)) reject('Amount must be positive');
    return this.db.$transaction(
      async (tx) => {
        // Serialize retries even if the same key is submitted for unrelated accounts.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${requestId},0))`;
        const prior = await tx.transaction.findUnique({ where: { requestId } });
        if (prior) {
          if (
            prior.accountFromId !== from ||
            prior.accountToId !== to ||
            !prior.amount.eq(amount)
          )
            reject('Request ID conflict');
          return prior.id;
        }
        const rows = await tx.$queryRaw<{ currency: string }[]>`
 SELECT currency FROM accounts WHERE id IN (${from}::int,${to}::int) ORDER BY id FOR UPDATE`;
        if (rows.length !== Number(from !== null) + Number(to !== null))
          reject('Unknown account');
        if (rows.some((r) => r.currency !== rows[0].currency))
          reject('Currency mismatch');
        if (from !== null) {
          const [check] = await tx.$queryRaw<{ ok: boolean }[]>`
 SELECT coalesce(sum(settled-reserved),0)>=${value}::numeric AS ok FROM postings WHERE account_id=${from}`;
          if (!check.ok) reject('Insufficient available funds');
        }
        const entry = await tx.transaction.create({
          data: {
            requestId,
            accountFromId: from,
            accountToId: to,
            amount,
            status: 'COMPLETED',
            createdAt: new Date(),
          },
        });
        return entry.id;
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }
}
