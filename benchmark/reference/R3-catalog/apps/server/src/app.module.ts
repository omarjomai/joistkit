import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import { CandidatesController } from './candidates/candidates.controller.js';
import { CandidatesService } from './candidates/candidates.service.js';
import { AuthGuard } from './common/auth.js';
import { CONFIG, type Config } from './config.js';
import { DATABASE, type Database } from './db/database.js';
import { HealthController } from './health.controller.js';

@Module({})
export class AppModule {
  static forRoot(config: Config, db: Database): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, AuthController, CandidatesController],
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: DATABASE, useValue: db },
        { provide: APP_GUARD, useClass: AuthGuard },
        AuthService,
        CandidatesService,
      ],
    };
  }
}
