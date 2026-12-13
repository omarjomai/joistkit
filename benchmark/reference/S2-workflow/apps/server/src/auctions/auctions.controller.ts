import { api, type AuctionDetail, type AuctionInput, type AuctionList, type AuctionQuery, type BidInput } from '@app/contracts';
import { Body, Controller, Param, Query } from '@nestjs/common';
import { CurrentAuth, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { IdPipe, ZodPipe } from '../common/validation.js';
import { AuctionsService } from './auctions.service.js';

@Controller()
export class AuctionsController {
  constructor(private readonly auctions: AuctionsService) {}

  @Op('listAuctions')
  async list(@CurrentAuth() auth: AuthContext, @Query(new ZodPipe(api.listAuctions.query)) query: AuctionQuery): Promise<AuctionList> {
    return { items: await this.auctions.list(auth, query.status) };
  }

  @Op('createAuction')
  create(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.createAuction.body)) input: AuctionInput): Promise<AuctionDetail> {
    return this.auctions.create(auth, input);
  }

  @Op('getAuction')
  get(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<AuctionDetail> {
    return this.auctions.get(auth, id);
  }

  @Op('publishAuction')
  publish(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<AuctionDetail> {
    return this.auctions.transition(auth, id, 'publish');
  }

  @Op('startAuction')
  start(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<AuctionDetail> {
    return this.auctions.transition(auth, id, 'start');
  }

  @Op('closeAuction')
  close(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<AuctionDetail> {
    return this.auctions.transition(auth, id, 'close');
  }

  @Op('placeBid')
  bid(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string, @Body(new ZodPipe(api.placeBid.body)) input: BidInput): Promise<AuctionDetail> {
    return this.auctions.placeBid(auth, id, input.amount);
  }
}
