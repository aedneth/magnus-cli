import { z } from 'zod';
import { execa } from 'execa';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';
import { ExitCode } from '../agent/exit.js';

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

async function which(bin: string, args: string[]): Promise<{ ok: boolean; detail: string }> {
  try {
    const { stdout } = await execa(bin, args, { reject: true });
    return { ok: true, detail: stdout.split('\n')[0]?.trim() ?? 'present' };
  } catch {
    return { ok: false, detail: 'not found on PATH' };
  }
}

async function pingBgutil(): Promise<{ ok: boolean; detail: string }> {
  try {
    const res = await fetch('http://127.0.0.1:4416/ping', {
      signal: AbortSignal.timeout(1500),
    });
    return { ok: res.ok, detail: res.ok ? 'reachable on 127.0.0.1:4416' : `status ${res.status}` };
  } catch {
    return { ok: false, detail: 'unreachable on 127.0.0.1:4416 (needed for YouTube capture)' };
  }
}

async function runDoctor(ctx: CommandContext): Promise<CommandResult> {
  const ytdlp = await which(ctx.config.ytdlp.binPath, ['--version']);
  const ffmpeg = await which('ffmpeg', ['-version']);
  const bgutil = await pingBgutil();
  const apify = process.env.APIFY_TOKEN
    ? { ok: true, detail: 'APIFY_TOKEN set' }
    : { ok: false, detail: 'APIFY_TOKEN not set (needed for capture)' };

  const checks: Check[] = [
    { name: 'yt-dlp', ...ytdlp },
    { name: 'ffmpeg', ...ffmpeg },
    { name: 'apify-token', ...apify },
    { name: 'bgutil-pot-provider', ...bgutil },
  ];

  // Required for the core download path: yt-dlp + ffmpeg.
  const coreOk = ytdlp.ok && ffmpeg.ok;
  for (const c of checks) {
    const mark = c.ok ? '✓' : '✗';
    (c.ok ? ctx.log.success : ctx.log.warn).call(ctx.log, `${mark} ${c.name}: ${c.detail}`);
  }

  return {
    data: { ok: coreOk, dependencies: checks },
    human: coreOk ? 'Core dependencies OK.' : 'Missing core dependencies (yt-dlp/ffmpeg).',
    exitCode: coreOk ? ExitCode.Success : ExitCode.MissingDependency,
  };
}

export const doctorCommand: Command = {
  name: 'doctor',
  summary: 'Verify yt-dlp, ffmpeg, Apify token, and bgutil PO-token provider',
  args: [],
  flags: [],
  exitCodes: ['Success', 'MissingDependency'],
  examples: ['magnus doctor', 'magnus doctor --json | jq .data.dependencies'],
  inputSchema: z.object({}),
  run: runDoctor,
};
