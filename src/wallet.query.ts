import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service.js';
import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
class Entry {
  @Field() amount!: string;
  @Field() createdAt!: Date;
}
@ObjectType()
class Account {
  @Field(() => Int) id!: number;
  @Field() currency!: string;
  @Field() balance!: string;
  @Field() available!: string;
  @Field(() => [Entry]) transactions!: Entry[];
}
@ObjectType()
class Month {
  @Field() month!: string;
  @Field() currency!: string;
  @Field() income!: string;
  @Field() expense!: string;
  @Field(() => Int) count!: number;
}
@ObjectType()
export class Wallet {
  @Field() name!: string;
  @Field(() => [Account]) accounts!: Account[];
  @Field(() => [Month]) monthlyStats!: Month[];
}

@Injectable()
export class WalletQuery {
  constructor(private readonly db: PrismaService) {}
  get(name: string) {
    return this.db.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { name },
          select: { id: true },
        });
        if (!user) return null;
        const accounts = await tx.$queryRaw<Omit<Account, 'transactions'>[]>`
 SELECT a.id,a.currency,(coalesce(sum(settled),0.00)+0.00)::text balance,
 (coalesce(sum(settled-reserved),0.00)+0.00)::text available
 FROM accounts a LEFT JOIN postings p ON p.account_id=a.id
 WHERE a.user_id=${user.id} GROUP BY a.id ORDER BY a.id`;
        const entries = await tx.$queryRaw<(Entry & { account: number })[]>`
 SELECT account_id AS account, settled::text amount,created_at AS "createdAt"
 FROM postings p JOIN accounts a ON a.id=p.account_id
 WHERE a.user_id=${user.id} AND status='COMPLETED' ORDER BY created_at,p.id`;
        const history = new Map<number, Entry[]>();
        for (const entry of entries) {
          const bucket = history.get(entry.account) ?? [];
          bucket.push(entry);
          history.set(entry.account, bucket);
        }
        const monthlyStats = await tx.$queryRaw<Month[]>`
 SELECT to_char(created_at AT TIME ZONE 'UTC','YYYY-MM') AS month,a.currency,
 sum(greatest(settled,0.00))::text income,sum(greatest(-settled,0.00))::text expense,count(*)::int count
 FROM postings p JOIN accounts a ON a.id=p.account_id LEFT JOIN accounts b ON b.id=p.other_id
 WHERE a.user_id=${user.id} AND b.user_id IS DISTINCT FROM a.user_id AND status='COMPLETED'
 GROUP BY 1,2 ORDER BY 1,2`;
        return {
          name,
          accounts: accounts.map((a) => ({
            ...a,
            transactions: history.get(a.id) ?? [],
          })),
          monthlyStats,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
