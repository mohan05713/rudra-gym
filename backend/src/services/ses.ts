import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

function getSesClient() {
  return new SESClient({
    region: env.awsRegion,
    ...(env.awsAccessKeyId && env.awsSecretAccessKey && !env.awsAccessKeyId.startsWith('YOUR_')
      ? {
          credentials: {
            accessKeyId: env.awsAccessKeyId,
            secretAccessKey: env.awsSecretAccessKey,
          },
        }
      : {}),
  });
}

function interpolate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => variables[key] ?? '');
}

export async function sendTemplateEmail(params: {
  templateKey: string;
  toEmail: string;
  variables: Record<string, string>;
}): Promise<{ sent: boolean; mode: 'SES' | 'LOGGED_ONLY' }> {
  const tpl = await prisma.emailTemplate.findUnique({ where: { key: params.templateKey } });
  const subject = tpl
    ? interpolate(tpl.subject, params.variables)
    : `Notification from ${env.sesFromName}`;
  const htmlBody = tpl
    ? interpolate(tpl.htmlBody, params.variables)
    : `<p>${params.variables.message ?? ''}</p>`;
  const textBody = tpl
    ? interpolate(tpl.textBody, params.variables)
    : params.variables.message ?? '';

  if (!env.sesEnabled) {
    console.info(`[SES dry-run] To: ${params.toEmail} | Template: ${params.templateKey} | Subject: ${subject}`);
    return { sent: false, mode: 'LOGGED_ONLY' };
  }

  try {
    const ses = getSesClient();
    await ses.send(
      new SendEmailCommand({
        Source: `${env.sesFromName} <${env.sesFromEmail}>`,
        Destination: { ToAddresses: [params.toEmail] },
        Message: {
          Subject: { Data: subject, Charset: 'UTF-8' },
          Body: {
            Html: { Data: htmlBody, Charset: 'UTF-8' },
            Text: { Data: textBody, Charset: 'UTF-8' },
          },
        },
      }),
    );
    return { sent: true, mode: 'SES' };
  } catch (err) {
    console.error('SES send error:', err);
    return { sent: false, mode: 'LOGGED_ONLY' };
  }
}
