import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuctionsController } from './auctions/auctions.controller.js';
import { AuctionsService } from './auctions/auctions.service.js';
import { AutoCloseJob } from './auctions/auto-close.job.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthService } from './auth/auth.service.js';
import { AuthGuard } from './common/auth.js';
import { MailService } from './common/mail.js';
import { CONFIG, type Config } from './config.js';
import { DATABASE, type Database } from './db/database.js';
import { HealthController } from './health.controller.js';
import { MembersController } from './members/members.controller.js';
import { MembersService } from './members/members.service.js';

@Module({})
export class AppModule {
  static forRoot(config: Config, db: Database): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, AuthController, MembersController, AuctionsController],
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: DATABASE, useValue: db },
        { provide: APP_GUARD, useClass: AuthGuard },
        MailService,
        AuthService,
        MembersService,
        AuctionsService,
        AutoCloseJob,
      ],
    };
  }
}
