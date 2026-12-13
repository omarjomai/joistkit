import { api, type BulkStatusInput, type BulkStatusResult, type Candidate, type CandidateFilters, type CandidateInput, type CandidateList } from '@app/contracts';
import { Body, Controller, Param, Query } from '@nestjs/common';
import { CurrentAuth, type AuthContext } from '../common/auth.js';
import { Op } from '../common/operation.js';
import { IdPipe, ZodPipe } from '../common/validation.js';
import { CandidatesService } from './candidates.service.js';

@Controller()
export class CandidatesController {
  constructor(private readonly candidates: CandidatesService) {}

  @Op('listCandidates')
  async list(@CurrentAuth() auth: AuthContext, @Query(new ZodPipe(api.listCandidates.query)) filters: CandidateFilters): Promise<CandidateList> {
    return { items: await this.candidates.list(auth, filters) };
  }

  @Op('createCandidate')
  create(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.createCandidate.body)) input: CandidateInput): Promise<Candidate> {
    return this.candidates.create(auth, input);
  }

  @Op('setCandidateStatuses')
  setStatuses(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(api.setCandidateStatuses.body)) input: BulkStatusInput): Promise<BulkStatusResult> {
    return this.candidates.setStatuses(auth, input);
  }

  @Op('getCandidate')
  get(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<Candidate> {
    return this.candidates.get(auth, id);
  }

  @Op('hireCandidate')
  hire(@CurrentAuth() auth: AuthContext, @Param('id', IdPipe) id: string): Promise<Candidate> {
    return this.candidates.hire(auth, id);
  }
}
