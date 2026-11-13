import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { desc } from 'drizzle-orm';
import nodemailer, { type Transporter } from 'nodemailer';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { InjectDb, type Db } from '../db/db.module.js';
import { emailOutbox } from '../db/schema.js';

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: string;
  /** A link that stops these emails with one click (RFC 8058), for mail apps to offer. */
  listUnsubscribe?: string;
}

/**
 * Sends email over SMTP (Amazon SES in production). With MAIL_TRANSPORT=log
 * nothing leaves the server: messages are stored in the outbox for staff to
 * read on the admin page, which is how development and demos work.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport?: Transporter;

  constructor(
    @InjectDb() private readonly db: Db,
    @InjectEnv() private readonly env: Env,
  ) {
    if (env.MAIL_TRANSPORT === 'smtp') {
      if (!env.SMTP_URL) throw new Error('Set SMTP_URL when MAIL_TRANSPORT=smtp');
      this.transport = nodemailer.createTransport(env.SMTP_URL);
    }
  }

  async send({ listUnsubscribe, ...mail }: Mail): Promise<boolean> {
    if (!this.transport) {
      await this.db.insert(emailOutbox).values({ ...mail, status: 'logged' });
      this.logger.log(`Email (not sent, MAIL_TRANSPORT=log) to ${mail.to}: ${mail.subject}`);
      return true;
    }
    try {
      await this.transport.sendMail({
        from: this.env.MAIL_FROM,
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: listUnsubscribe
          ? { 'List-Unsubscribe': `<${listUnsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
          : undefined,
      });
      await this.db.insert(emailOutbox).values({ ...mail, status: 'sent' });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Email to ${mail.to} failed: ${message}`);
      await this.db.insert(emailOutbox).values({ ...mail, status: 'failed', error: message });
      return false;
    }
  }

  async recent(limit = 50) {
    return this.db.select().from(emailOutbox).orderBy(desc(emailOutbox.createdAt)).limit(limit);
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}
