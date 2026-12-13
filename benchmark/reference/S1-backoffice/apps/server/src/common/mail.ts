import { Inject, Injectable } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { CONFIG, type Config } from '../config.js';

@Injectable()
export class MailService {
  private readonly transport: Transporter;

  constructor(@Inject(CONFIG) private readonly config: Config) {
    // The benchmark mail catcher has no authentication and no TLS.
    this.transport = nodemailer.createTransport({ host: config.smtpHost, port: config.smtpPort, secure: false, ignoreTLS: true });
  }

  async send(to: string, subject: string, text: string): Promise<void> {
    await this.transport.sendMail({ from: this.config.mailFrom, to, subject, text });
  }
}
