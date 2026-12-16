import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Ledger } from './ledger.js';
import { Wallet, WalletQuery } from './wallet.query.js';

@Resolver()
export class AppResolver {
  constructor(
    private readonly ledger: Ledger,
    private readonly wallets: WalletQuery,
  ) {}
  @Query(() => String) ping() {
    return 'pong';
  }
  @Query(() => Wallet, { nullable: true }) user(@Args('name') name: string) {
    return this.wallets.get(name);
  }
  @Mutation(() => Int) deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount') amount: string,
    @Args('requestId') requestId: string,
  ) {
    return this.ledger.post(null, accountId, amount, requestId);
  }
  @Mutation(() => Int) withdraw(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount') amount: string,
    @Args('requestId') requestId: string,
  ) {
    return this.ledger.post(accountId, null, amount, requestId);
  }
  @Mutation(() => Int) transfer(
    @Args('from', { type: () => Int }) from: number,
    @Args('to', { type: () => Int }) to: number,
    @Args('amount') amount: string,
    @Args('requestId') requestId: string,
  ) {
    return this.ledger.post(from, to, amount, requestId);
  }
}
