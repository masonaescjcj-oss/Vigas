'use client';

import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Gift,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  Percent,
  Send,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { PRODUCTS, TASKS, money, num, tr, type Prize, type Quest, type Task } from './shop-data';
import { useStore } from './shop-store';
import { CopyButton, ProductArt } from './shop-ui';

export function TaskIcon({ task, size = 44 }: { task: Task; size?: number }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const Icon = { channel: Megaphone, group: Users, app: Smartphone, follow: AtSign, invite: Users }[task.kind];
  const showImg = Boolean(task.imageUrl && failedUrl !== task.imageUrl);
  return (
    <span className="relative grid shrink-0 place-items-center rounded-2xl text-white" style={{ width: size, height: size, background: task.color }}>
      {showImg && task.imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={task.imageUrl}
          alt={task.title.en}
          loading="lazy"
          onError={() => setFailedUrl(task.imageUrl ?? null)}
          className="size-full rounded-2xl object-cover"
        />
      ) : (
        <Icon style={{ width: size * 0.45, height: size * 0.45 }} />
      )}
      {(task.kind === 'channel' || task.kind === 'group') && (
        <span className="absolute -bottom-1 -end-1 grid size-[18px] place-items-center rounded-full bg-[#2aabee] ring-2 ring-surface">
          <Send className="size-2.5" />
        </span>
      )}
    </span>
  );
}

export function RewardPill({ usd, className = '' }: { usd: number; className?: string }) {
  const { lang, rate } = useStore();
  return (
    <span className={`inline-flex items-center gap-1 rounded-md bg-mint/12 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-mint ${className}`} dir="ltr">
      +{money(usd, lang, { short: lang === 'fa', rate })}
      {lang === 'fa' && <span className="font-sans text-[9.5px]">تومان</span>}
    </span>
  );
}

export function PrizePill({ prize, cash, className = '' }: { prize?: Prize; cash: number; className?: string }) {
  const { lang, t } = useStore();
  if (!prize || prize.type === 'cash') return <RewardPill usd={cash} className={className} />;
  if (prize.type === 'none') return null;
  if (prize.type === 'product')
    return (
      <span className={`inline-flex min-w-0 items-center gap-1 rounded-md bg-violet/12 px-1.5 py-0.5 text-[10.5px] font-bold text-violet ${className}`}>
        <Gift className="size-3 shrink-0" />
        <span className="truncate">{tr(prize.label, lang)}</span>
      </span>
    );
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 rounded-md bg-gold/12 px-1.5 py-0.5 text-[10.5px] font-bold text-gold ${className}`}>
      <Percent className="size-3 shrink-0" />
      <span className="truncate">
        {num(prize.percent, lang)}٪ {t({ en: 'off', fa: 'تخفیف' })} {tr(prize.scope, lang)}
      </span>
    </span>
  );
}

const kindLabel = {
  channel: { en: 'Channel', fa: 'کانال' },
  group: { en: 'Group', fa: 'گروه' },
  app: { en: 'App sign-up', fa: 'نصب اپ' },
  follow: { en: 'Social', fa: 'شبکه اجتماعی' },
  invite: { en: 'Referral', fa: 'دعوت' },
};

export function TaskCard({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { lang, t, tasks, startTask, verifyTask } = useStore();
  const st = tasks[task.id] ?? 'todo';
  const join = task.kind === 'channel' || task.kind === 'group' || task.kind === 'follow';

  let action: React.ReactNode;
  if (st === 'done')
    action = (
      <span className="inline-flex items-center gap-1 rounded-full bg-mint/12 px-3 py-1.5 text-[12px] font-bold text-mint">
        <Check className="size-3.5" strokeWidth={3} />
        {t({ en: 'Done', fa: 'انجام شد' })}
      </span>
    );
  else if (st === 'review')
    action = (
      <span className="inline-flex items-center gap-1 rounded-full bg-gold/12 px-3 py-1.5 text-[12px] font-bold text-gold">
        <Clock className="size-3.5" />
        {t({ en: 'In review', fa: 'در حال بررسی' })}
      </span>
    );
  else if (st === 'checking')
    action = (
      <span className="grid h-8 w-16 place-items-center rounded-full bg-raised">
        <Loader2 className="size-4 animate-spin text-accent" />
      </span>
    );
  else if (join && (st === 'started' || st === 'failed'))
    action = (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          verifyTask(task.id);
        }}
        className="btn-accent rounded-full px-4 py-1.5 text-[12.5px] font-bold"
      >
        {t({ en: 'Verify', fa: 'تأیید' })}
      </button>
    );
  else if (join)
    action = (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          startTask(task.id);
        }}
        className="rounded-full border border-line-strong bg-raised px-4 py-1.5 text-[12.5px] font-bold text-ink"
      >
        {task.kind === 'follow' ? t({ en: 'Follow', fa: 'فالو' }) : t({ en: 'Join', fa: 'عضویت' })}
      </button>
    );
  else
    action = (
      <span className="rounded-full border border-line-strong bg-raised px-4 py-1.5 text-[12.5px] font-bold text-ink">{t({ en: 'Start', fa: 'شروع' })}</span>
    );

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`relative cursor-pointer rounded-2xl border bg-surface p-3.5 transition hover:border-line-strong ${st === 'failed' ? 'border-danger/40' : 'border-line'} ${st === 'done' ? 'opacity-70' : ''}`}
    >
      <div className="flex items-center gap-3">
        <TaskIcon task={task} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13.5px] font-bold">{tr(task.title, lang)}</span>
            {task.tag === 'hot' && <Flame className="size-3.5 shrink-0 text-accent" />}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <PrizePill prize={task.prize} cash={task.reward} />
            <span className="shrink-0 truncate text-[11px] text-ink-3">
              {task.prize?.type === 'none' ? <span dir="ltr">{task.handle}</span> : tr(kindLabel[task.kind], lang)}
            </span>
          </div>
        </div>
        {action}
      </div>
      {task.progress && (
        <div className="mt-3 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-gold" style={{ width: `${(task.progress[0] / task.progress[1]) * 100}%` }} />
          </div>
          <span className="font-mono text-[10.5px] text-ink-3">
            {num(task.progress[0], lang)}/{num(task.progress[1], lang)}
          </span>
        </div>
      )}
      {st === 'failed' && (
        <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-danger">
          <AlertCircle className="size-3.5" />
          {t({ en: "We couldn't find you as a member yet — join first, then verify.", fa: 'هنوز عضو نشده‌اید؛ اول عضو شوید و بعد تأیید را بزنید.' })}
        </div>
      )}
    </div>
  );
}

/** Step-by-step task screen (used in mini-app sheet and web modal) */
export function TaskDetail({ task, onClose, backLabel }: { task: Task; onClose: () => void; backLabel?: string }) {
  const { lang, t, tasks, taskEmails, startTask, verifyTask, grants, referralBotLink } = useStore();
  const isSub = task.prize?.type === 'none';
  const BackIc = lang === 'fa' ? ArrowRight : ArrowLeft;
  const st = tasks[task.id] ?? 'todo';
  const [email, setEmail] = useState(taskEmails[task.id] ?? '');
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const started = st !== 'todo' && st !== 'failed';
  const finished = st === 'done' || st === 'review';
  const Chev = lang === 'fa' ? ChevronLeft : ChevronRight;
  const inviteDisplay = referralBotLink.replace(/^https?:\/\//, '');

  type S = { title: string; body?: React.ReactNode; done: boolean };
  let steps: S[];
  if (task.kind === 'app') {
    steps = [
      {
        title: t({ en: `Download ${task.handle}`, fa: `دانلود ${task.handle}` }),
        done: started,
        body: (
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {['App Store', 'Google Play', lang === 'fa' ? 'دانلود مستقیم' : 'Direct APK'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => startTask(task.id)}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-bg text-[11.5px] font-semibold text-ink hover:border-line-strong"
              >
                <Download className="size-3.5" />
                {s}
              </button>
            ))}
          </div>
        ),
      },
      {
        title: t({ en: 'Create an account with your email', fa: 'با ایمیل خودتان ثبت‌نام کنید' }),
        done: started && (validEmail || finished),
        body: (
          <p className="mt-1 text-[12px] leading-5 text-ink-3">
            {t({ en: 'Use a real email — we match it with the partner.', fa: 'از ایمیل واقعی استفاده کنید؛ ایمیل با سیستم همکار تطبیق داده می‌شود.' })}
          </p>
        ),
      },
      {
        title: t({ en: 'Enter the email you signed up with', fa: 'ایمیلی که ثبت‌نام کردید را بنویسید' }),
        done: finished,
        body: (
          <label className={`mt-2.5 flex h-11 items-center gap-2 rounded-xl border bg-bg px-3 ${email && !validEmail ? 'border-danger/60' : 'border-line focus-within:border-accent'}`}>
            <Mail className="size-4 text-ink-3" />
            <input
              dir="ltr"
              type="email"
              disabled={finished}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="flex-1 bg-transparent font-mono text-[13px] text-ink outline-none placeholder:text-ink-3 disabled:opacity-60"
            />
            {validEmail && <Check className="size-4 text-mint" />}
          </label>
        ),
      },
    ];
  } else if (task.kind === 'invite') {
    steps = [
      {
        title: t({ en: 'Share your invite link', fa: 'لینک دعوت را برای دوستانتان بفرستید' }),
        done: true,
        body: (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-bg p-1.5 ps-3">
            <span dir="ltr" className="flex-1 truncate font-mono text-[12px] text-ink-2">
              {inviteDisplay}
            </span>
            <CopyButton text={referralBotLink} />
          </div>
        ),
      },
      {
        title: t({ en: 'Friends make their first purchase', fa: 'دوستانتان اولین خرید را انجام دهند' }),
        done: false,
        body: (
          <p className="mt-1 text-[12px] text-ink-3">
            {num(task.progress?.[0] ?? 1, lang)} {t({ en: 'of', fa: 'از' })} {num(task.progress?.[1] ?? 3, lang)} {t({ en: 'friends done', fa: 'دوست انجام داده‌اند' })}
          </p>
        ),
      },
    ];
  } else {
    steps = [
      {
        title:
          task.kind === 'follow'
            ? t({ en: `Follow ${task.handle}`, fa: `${task.handle} را فالو کنید` })
            : t({ en: `Join ${task.handle}`, fa: `در ${task.handle} عضو شوید` }),
        done: started,
        body: (
          <button
            type="button"
            onClick={() => startTask(task.id)}
            className="mt-2.5 flex h-10 items-center gap-2 rounded-xl border border-line bg-bg px-3 text-[12.5px] font-semibold text-ink hover:border-line-strong"
          >
            <Send className="size-3.5 text-[#2aabee]" />
            {task.kind === 'follow' ? t({ en: 'Open profile', fa: 'باز کردن پروفایل' }) : t({ en: 'Open in Telegram', fa: 'باز کردن در تلگرام' })}
            <ExternalLink className="size-3.5 text-ink-3" />
          </button>
        ),
      },
      {
        title: t({ en: 'Come back and tap Verify', fa: 'برگردید و دکمه تأیید را بزنید' }),
        done: finished,
        body: (
          <p className="mt-1 text-[12px] text-ink-3">
            {t({ en: 'Our bot checks your membership automatically.', fa: 'ربات ما عضویت شما را به‌صورت خودکار بررسی می‌کند.' })}
          </p>
        ),
      },
    ];
  }

  const canVerify = task.kind === 'app' ? started && validEmail : task.kind === 'invite' ? false : true;

  return (
    <div className="anim-fade">
      <div className="flex justify-end">
        {backLabel ? (
          <button type="button" onClick={onClose} className="me-auto flex items-center gap-1 text-[13px] font-semibold text-ink-2">
            <BackIc className="size-4" />
            {backLabel}
          </button>
        ) : (
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full border border-line bg-raised text-ink">
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className={`flex flex-col items-center text-center ${backLabel ? 'mt-3' : '-mt-4'}`}>
        <TaskIcon task={task} size={64} />
        <h3 className="mt-4 text-[19px] font-extrabold">{tr(task.title, lang)}</h3>
        {tr(task.desc, lang) && <p className="mt-1.5 max-w-xs text-[13px] leading-6 text-ink-2">{tr(task.desc, lang)}</p>}
        {!isSub && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-[12px] text-ink-3">{t({ en: 'Reward', fa: 'جایزه' })}</span>
            <PrizePill prize={task.prize} cash={task.reward} className="!text-[12px]" />
          </div>
        )}
      </div>

      <ol className="mt-6 space-y-0">
        {steps.map((s, i) => (
          <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 && <span className={`absolute start-[13px] top-8 bottom-1 w-px ${s.done ? 'bg-mint/50' : 'bg-line-strong'}`} />}
            <span
              className={`relative z-10 grid size-7 shrink-0 place-items-center rounded-full font-mono text-[12px] font-bold ${
                s.done ? 'bg-mint text-bg' : 'border border-line-strong bg-raised text-ink-2'
              }`}
            >
              {s.done ? <Check className="size-3.5" strokeWidth={3} /> : num(i + 1, lang)}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="text-[13.5px] font-semibold">{s.title}</div>
              {s.body}
            </div>
          </li>
        ))}
      </ol>

      {st === 'failed' && (
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-[12px] font-medium text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {t({ en: "We couldn't find you as a member yet. Open the link, join, then verify again.", fa: 'هنوز عضویت شما پیدا نشد. لینک را باز کنید، عضو شوید و دوباره تأیید را بزنید.' })}
        </div>
      )}
      {st === 'review' && (
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/10 p-3 text-[12px] font-medium text-ink">
          <Clock className="mt-0.5 size-4 shrink-0 text-gold" />
          <span>
            {t({ en: 'Submitted with ', fa: 'با ایمیل ' })}
            <b dir="ltr" className="font-mono">
              {taskEmails[task.id] ?? email}
            </b>
            {t({ en: '. Our team verifies sign-ups within 24h — your reward is delivered automatically.', fa: ' ثبت شد. ثبت‌نام تا ۲۴ ساعت بررسی می‌شود و جایزه به‌صورت خودکار برای شما ارسال می‌شود.' })}
          </span>
        </div>
      )}
      {st === 'done' &&
        (isSub ? (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-mint/30 bg-mint/10 p-3 text-[12.5px] font-semibold text-mint anim-pop">
            <Check className="size-4" strokeWidth={3} />
            {t({ en: 'Task completed', fa: 'این تسک انجام شد' })}
          </div>
        ) : (
          <div className="mt-5">
            <PrizeReveal prize={task.prize ?? { type: 'cash' }} cash={task.reward} code={grants[task.id]} compact />
          </div>
        ))}

      {!finished && task.kind !== 'invite' && (
        <button
          type="button"
          disabled={!canVerify || st === 'checking'}
          onClick={() => verifyTask(task.id, task.needsEmail ? email : undefined)}
          className="btn-accent mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-bold disabled:opacity-40 disabled:shadow-none"
        >
          {st === 'checking' ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              {t({ en: 'Checking…', fa: 'در حال بررسی…' })}
            </>
          ) : task.needsEmail ? (
            t({ en: 'Confirm & submit', fa: 'تأیید و ثبت' })
          ) : (
            t({ en: 'Verify', fa: 'تأیید' })
          )}
        </button>
      )}
      {finished && (
        <button type="button" onClick={onClose} className="mt-6 flex h-12 w-full items-center justify-center gap-1 rounded-full border border-line bg-raised text-[14px] font-semibold text-ink">
          {backLabel ?? t({ en: 'Back to tasks', fa: 'بازگشت به تسک‌ها' })}
          <Chev className="size-4" />
        </button>
      )}
    </div>
  );
}

export function TasksSummary() {
  const { lang, rate, t, tasks, taskList, txns } = useStore();
  const done = taskList.filter((x) => tasks[x.id] === 'done').length;
  const earned = txns.filter((x) => x.kind === 'task').reduce((a, b) => a + b.usd, 0);
  const left = taskList.filter((x) => !['done', 'review'].includes(tasks[x.id] ?? 'todo')).reduce((a, b) => a + b.reward, 0);
  const totalCount = Math.max(1, taskList.length);
  return (
    <div className="tape-card relative isolate overflow-hidden rounded-[24px] p-5">
      <div className="font-mono text-[10px] tracking-[0.16em] text-[#3ee39b]">{lang === 'fa' ? 'درآمد از تسک‌ها' : 'EARNED FROM TASKS'}</div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-[34px] font-black leading-none tabular-nums">{money(earned, lang, { short: true, rate })}</span>
        {lang === 'fa' && <span className="text-[13px] text-white/60">تومان</span>}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-[#3ee39b] to-[#e3b65c]" style={{ width: `${(done / totalCount) * 100}%` }} />
        </div>
        <span className="font-mono text-[11px] text-white/70">
          {num(done, lang)}/{num(taskList.length, lang)}
        </span>
      </div>
      <div className="mt-2 text-[11.5px] text-white/55">
        {t({ en: 'Still available:', fa: 'قابل کسب:' })} <b className="text-white/90">{money(left, lang, { rate })}</b>
      </div>
    </div>
  );
}

/** Server rewards (performShopDailyCheckin): $0.10 a day, $0.30 on day 7. */
const CHECKIN_REWARD_USD = [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.3];

export function DailyCheckin() {
  const { lang, rate, t, streak, checkedToday, checkIn } = useStore();
  // After a full week the next check-in starts a new cycle.
  const doneCount = !checkedToday && streak >= 7 ? 0 : Math.min(7, streak);
  const todayIdx = checkedToday ? -1 : doneCount;
  const nextReward = CHECKIN_REWARD_USD[Math.max(0, todayIdx)] ?? 0.1;
  return (
    <section aria-label={t({ en: 'Daily check-in', fa: 'ورود روزانه' })} className="gold-card relative overflow-hidden rounded-[24px] p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-gold">
            <Flame className="size-3.5" />
            {t({ en: 'Daily check-in', fa: 'ورود روزانه' })}
          </div>
          <div className="mt-1 text-[16px] font-bold text-ink">
            {checkedToday
              ? t({ en: `Day ${doneCount} saved · back tomorrow`, fa: `روز ${num(doneCount, lang)} ثبت شد · فردا برگرد` })
              : t({ en: `Day ${todayIdx + 1} is waiting`, fa: `روز ${num(todayIdx + 1, lang)} منتظر توئه` })}
          </div>
        </div>
        <span className="serif-num text-[44px] text-gold">{num(doneCount, lang)}</span>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {CHECKIN_REWARD_USD.map((usd, d) => {
          const on = d < doneCount;
          const today = d === todayIdx;
          return (
            <div
              key={d}
              className={`flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[14px] ${
                on ? 'bg-gold text-[#1a1208]' : today ? 'border-[1.5px] border-dashed border-gold text-gold' : 'bg-ink/5 text-ink-3'
              }`}
            >
              {on ? (
                <Check className="size-4" strokeWidth={3} />
              ) : (
                <span className="text-[10.5px] font-semibold" dir="ltr">
                  {d === 6 ? '🎁' : lang === 'fa' ? '+' : `$${usd.toFixed(2)}`}
                </span>
              )}
              <span className="text-[10.5px] font-semibold">
                {t({ en: 'D', fa: 'روز ' })}
                {num(d + 1, lang)}
              </span>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        disabled={checkedToday}
        onClick={checkIn}
        className={`mt-3.5 h-[46px] w-full rounded-full text-[14.5px] font-bold transition ${
          checkedToday ? 'bg-gold/12 text-gold' : 'bg-gold text-[#1a1208] active:scale-[0.99]'
        }`}
      >
        {checkedToday
          ? t({ en: "Today's reward claimed", fa: 'جایزه امروز گرفته شد' })
          : t({ en: `Claim today · +${money(nextReward, 'en', { rate })}`, fa: `دریافت جایزه امروز · ${money(nextReward, 'fa', { rate })}` })}
      </button>
    </section>
  );
}

export function TaskFilters({ value, onChange }: { value: 'all' | 'todo' | 'done'; onChange: (v: 'all' | 'todo' | 'done') => void }) {
  const { t } = useStore();
  return (
    <div className="inline-flex rounded-full border border-line bg-surface p-0.5">
      {(
        [
          ['all', t({ en: 'All', fa: 'همه' })],
          ['todo', t({ en: 'Available', fa: 'فعال' })],
          ['done', t({ en: 'Completed', fa: 'انجام‌شده' })],
        ] as const
      ).map(([v, l]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${value === v ? 'bg-ink text-bg' : 'text-ink-2'}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function filterTasks(f: 'all' | 'todo' | 'done', status: Record<string, string>, list: Task[] = TASKS) {
  return list.filter((x) => {
    const s = status[x.id] ?? 'todo';
    if (f === 'done') return s === 'done' || s === 'review';
    if (f === 'todo') return s !== 'done' && s !== 'review';
    return true;
  });
}

/* ───────────── Prizes, coupons and reward boxes ───────────── */

export function CouponTicket({ percent, scope, code, used, from }: { percent: number; scope: string; code?: string; used?: boolean; from?: string }) {
  const { lang, t } = useStore();
  return (
    <div className={`relative flex overflow-hidden rounded-2xl border border-gold/35 bg-gold/[0.08] ${used ? 'opacity-50' : ''}`}>
      <div className="flex w-[34%] shrink-0 flex-col items-center justify-center py-4">
        <span className="text-[30px] font-black leading-none text-gold">
          {num(percent, lang)}
          <span className="text-[18px]">٪</span>
        </span>
        <span className="mt-1 text-[10.5px] font-bold uppercase tracking-wide text-gold/80">{t({ en: 'off', fa: 'تخفیف' })}</span>
      </div>
      {/* perforation */}
      <div className="relative w-0 border-s-2 border-dashed border-gold/35">
        <span className="absolute -top-2.5 left-1/2 size-5 -translate-x-1/2 rounded-full bg-bg" />
        <span className="absolute -bottom-2.5 left-1/2 size-5 -translate-x-1/2 rounded-full bg-bg" />
      </div>
      <div className="min-w-0 flex-1 p-3.5">
        <div className="truncate text-[13px] font-bold">{scope}</div>
        {from && <div className="truncate text-[11px] text-ink-3">{from}</div>}
        {code ? (
          <div className="mt-2 flex items-center gap-2">
            <span dir="ltr" className="flex-1 truncate rounded-lg border border-dashed border-gold/40 bg-bg/60 px-2 py-1.5 text-center font-mono text-[12.5px] font-bold tracking-wider">
              {code}
            </span>
            {used ? <span className="text-[11px] font-bold text-ink-3">{t({ en: 'Used', fa: 'استفاده شد' })}</span> : <CopyButton text={code} />}
          </div>
        ) : (
          <div className="mt-2 text-[11.5px] text-ink-3">{t({ en: 'One-time code · applied at checkout', fa: 'کد یک‌بارمصرف · قابل استفاده در پرداخت' })}</div>
        )}
      </div>
    </div>
  );
}

export function CouponList() {
  const { coupons, lang, t } = useStore();
  if (!coupons.length) return null;
  return (
    <div className="space-y-2.5">
      {coupons.map((c) => (
        <CouponTicket key={c.code} percent={c.percent} scope={tr(c.scope, lang)} code={c.code} used={c.used} from={`${t({ en: 'From', fa: 'از' })} ${tr(c.from, lang)}`} />
      ))}
    </div>
  );
}

/** Celebratory reveal once a prize has been delivered */
export function PrizeReveal({ prize, cash, code, compact }: { prize: Prize; cash: number; code?: string; compact?: boolean }) {
  const { lang, t, products } = useStore();
  if (prize.type === 'cash' || prize.type === 'none')
    return (
      <div className="flex items-center gap-2 rounded-xl border border-mint/30 bg-mint/10 p-3 text-[12.5px] font-semibold text-mint anim-pop">
        <Check className="size-4" strokeWidth={3} />
        {t({ en: 'Reward added to your wallet', fa: 'پاداش به کیف پول شما اضافه شد' })}
        <RewardPill usd={cash} className="ms-auto" />
      </div>
    );
  if (prize.type === 'discount')
    return (
      <div className="anim-pop">
        {!compact && <div className="mb-2 text-center text-[12.5px] font-semibold text-gold">{t({ en: 'Your discount code is ready', fa: 'کد تخفیف شما آماده است' })}</div>}
        <CouponTicket percent={prize.percent} scope={tr(prize.scope, lang)} code={code ?? 'VG50-K7QX'} />
        <p className="mt-2 text-center text-[11px] text-ink-3">{t({ en: 'Saved to Wallet · pick it at checkout', fa: 'در کیف پول ذخیره شد · هنگام پرداخت انتخابش کنید' })}</p>
      </div>
    );
  const p = products.find((x) => x.id === prize.productId) ?? products[0] ?? PRODUCTS[0]!;
  return (
    <div className="overflow-hidden rounded-2xl border border-violet/30 bg-violet/[0.07] anim-pop">
      <div className="flex items-center gap-3 p-3">
        <ProductArt p={p} size="xs" className="h-12 w-[72px] shrink-0 rounded-xl ring-1 ring-line" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold text-violet">{t({ en: 'Gift delivered', fa: 'هدیه تحویل شد' })}</div>
          <div className="truncate text-[13.5px] font-bold">{tr(prize.label, lang)}</div>
        </div>
        <Gift className="size-5 text-violet" />
      </div>
      <div className="flex items-center gap-2 border-t border-violet/20 p-2.5 ps-3">
        <span dir="ltr" className="flex-1 truncate font-mono text-[12px] font-semibold">
          {code ?? 'VG-GEM6-8K2Q-PL4D'}
        </span>
        <CopyButton text={code ?? 'VG-GEM6-8K2Q-PL4D'} />
      </div>
      {!compact && <div className="border-t border-violet/20 px-3 py-2 text-[11px] text-ink-3">{t({ en: 'Also saved in Orders.', fa: 'در بخش سفارش‌ها هم ذخیره شد.' })}</div>}
    </div>
  );
}

function useQuestState(q: Quest) {
  const { quests, tasks } = useStore();
  const done = q.tasks.filter((x) => tasks[x.id] === 'done').length;
  const locked = q.lockedBy ? quests[q.lockedBy] !== 'claimed' : false;
  const st = quests[q.id] ?? 'closed';
  return { done, total: q.tasks.length, locked, st, complete: q.tasks.length > 0 && done === q.tasks.length };
}

function BoxArt({ q, open, size = 'md' }: { q: Quest; open?: boolean; size?: 'md' | 'lg' }) {
  const big = size === 'lg';
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImg = Boolean(q.imageUrl && failedUrl !== q.imageUrl);
  return (
    <div className="relative isolate flex items-center justify-center overflow-hidden" style={{ background: q.theme, height: big ? 190 : 132 }}>
      {showImg && q.imageUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={q.imageUrl}
          alt={q.title.en}
          loading="lazy"
          onError={() => setFailedUrl(q.imageUrl ?? null)}
          className="absolute inset-0 -z-20 size-full object-cover opacity-55"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_60%,rgba(255,255,255,0.35),transparent)]" />
      <div className="absolute inset-0 -z-10 opacity-25 [background-image:radial-gradient(rgba(255,255,255,0.7)_1px,transparent_1px)] [background-size:14px_14px]" />
      {/* 3D gift box with animated tilting lid */}
      <div className={`relative ${open ? 'anim-pop' : ''}`} style={{ width: big ? 96 : 68, height: big ? 86 : 60 }}>
        {/* Ribbon bow */}
        <div
          className="absolute left-1/2 -translate-x-1/2 transition-transform duration-500"
          style={{ top: big ? -10 : -7, transform: open ? 'translate(-50%, -26px) rotate(-14deg)' : 'translateX(-50%)' }}
        >
          <span className="inline-block rounded-full border-2 border-[var(--vg-accent)] bg-white/90" style={{ width: big ? 16 : 12, height: big ? 12 : 9, transform: 'rotate(-18deg)' }} />
          <span className="-ms-1 inline-block rounded-full border-2 border-[var(--vg-accent)] bg-white/90" style={{ width: big ? 16 : 12, height: big ? 12 : 9, transform: 'rotate(18deg)' }} />
        </div>
        <div
          className="absolute inset-x-[-6%] rounded-[10px] bg-white/95 shadow-[0_10px_28px_rgba(0,0,0,0.32)] transition-transform duration-500"
          style={{ top: 0, height: '31%', transform: open ? 'translateY(-55%) rotate(-14deg)' : 'none' }}
        >
          <div className="absolute inset-y-0 left-1/2 w-[18%] -translate-x-1/2 bg-[var(--vg-accent)]" />
        </div>
        <div className="absolute inset-x-0 bottom-0 rounded-b-[11px] bg-white/88 shadow-[0_14px_32px_rgba(0,0,0,0.35)]" style={{ top: '29%' }}>
          <div className="absolute inset-x-0 top-0 h-[3px] bg-black/10" />
          <div className="absolute inset-y-0 left-1/2 w-[18%] -translate-x-1/2 bg-[var(--vg-accent)]" />
        </div>
        {open && <div className="absolute -top-6 left-1/2 size-16 -translate-x-1/2 rounded-full bg-white/60 blur-xl" />}
      </div>
    </div>
  );
}

export function QuestCard({ q, onOpen, className = '' }: { q: Quest; onOpen: () => void; className?: string }) {
  const { lang, t, questList } = useStore();
  const { done, total, locked, st, complete } = useQuestState(q);
  const Chev = lang === 'fa' ? ChevronLeft : ChevronRight;
  let cta: React.ReactNode;
  if (locked)
    cta = (
      <span className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-line bg-raised text-[12.5px] font-bold text-ink-3">
        <Lock className="size-3.5" />
        {t({ en: 'Locked', fa: 'قفل' })}
      </span>
    );
  else if (st === 'claimed')
    cta = (
      <span className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-mint/12 text-[12.5px] font-bold text-mint">
        <Check className="size-4" strokeWidth={3} />
        {t({ en: 'Prize received', fa: 'جایزه دریافت شد' })}
      </span>
    );
  else if (st === 'closed')
    cta = <span className="btn-accent flex h-10 w-full items-center justify-center rounded-full text-[13px] font-bold">{t({ en: 'Open box', fa: 'باز کردن باکس' })}</span>;
  else if (complete)
    cta = (
      <span className="btn-accent flex h-10 w-full animate-pulse items-center justify-center gap-1.5 rounded-full text-[13px] font-bold">
        <Gift className="size-4" />
        {t({ en: 'Claim prize', fa: 'دریافت جایزه' })}
      </span>
    );
  else
    cta = (
      <span className="flex h-10 w-full items-center justify-center gap-1 rounded-full border border-line-strong bg-raised text-[13px] font-bold">
        {t({ en: 'Continue', fa: 'ادامه' })} · {num(done, lang)}/{num(total, lang)}
        <Chev className="size-4" />
      </span>
    );
  const lockTarget = q.lockedBy ? questList.find((x) => x.id === q.lockedBy) : null;
  return (
    <button type="button" onClick={onOpen} className={`group relative flex h-full flex-col overflow-hidden rounded-[22px] border border-line bg-surface text-start transition hover:border-line-strong ${className}`}>
      <div className="relative w-full shrink-0">
        <BoxArt q={q} open={st !== 'closed' && !locked} />
        {locked && (
          <div className="absolute inset-0 grid place-items-center bg-black/45 backdrop-blur-[2px]">
            <span className="grid size-11 place-items-center rounded-full bg-black/60 text-white">
              <Lock className="size-5" />
            </span>
          </div>
        )}
        <span className="absolute start-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[10.5px] font-bold text-white backdrop-blur">
          {num(total, lang)} {t({ en: 'tasks', fa: 'تسک' })}
        </span>
        <span className="absolute end-2.5 top-2.5 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur">
          <Clock className="size-3" />
          {tr(q.ends, lang)}
        </span>
      </div>
      <div className="flex w-full flex-1 flex-col p-3.5">
        <div className="flex items-center gap-2">
          <span className="truncate text-[15px] font-extrabold">{tr(q.title, lang)}</span>
          {q.tag && <span className="shrink-0 rounded-md bg-accent/12 px-1.5 py-0.5 text-[10px] font-bold text-accent">{tr(q.tag, lang)}</span>}
        </div>
        <div className="mt-1.5">
          <PrizePill prize={q.prize} cash={q.value} />
        </div>
        <div className="mt-auto pt-3">
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
              <div className="h-full rounded-full bg-gradient-to-r from-accent-2 to-accent transition-all" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
            </div>
            <span className="font-mono text-[10.5px] text-ink-3">
              {num(done, lang)}/{num(total, lang)}
            </span>
          </div>
          {locked && lockTarget && (
            <div className="mt-2 truncate text-[11px] text-ink-3">
              {t({ en: 'Unlocks after', fa: 'بعد از' })} {tr(lockTarget.title, lang)} {lang === 'fa' ? 'باز می‌شود' : ''}
            </div>
          )}
          <div className="mt-3">{cta}</div>
        </div>
      </div>
    </button>
  );
}

export function QuestDetail({ q, onClose, forceView, initialSub }: { q: Quest; onClose: () => void; forceView?: 'reward'; initialSub?: string }) {
  const { lang, t, openQuest, claimQuest, grants } = useStore();
  const { done, total, locked, st, complete } = useQuestState(q);
  const [sub, setSub] = useState<Task | null>(initialSub ? q.tasks.find((x) => x.id === initialSub) ?? null : null);

  if (sub) return <TaskDetail task={sub} onClose={() => setSub(null)} backLabel={tr(q.title, lang)} />;

  const view = forceView === 'reward' ? 'claimed' : st;
  return (
    <div className="anim-fade">
      <div className="flex justify-end">
        <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full border border-line bg-raised text-ink">
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 overflow-hidden rounded-[22px] ring-1 ring-line-strong">
        <BoxArt q={q} open={view !== 'closed'} size="lg" />
      </div>
      <div className="mt-4 text-center">
        <h3 className="text-[21px] font-extrabold">{tr(q.title, lang)}</h3>
        <p className="mx-auto mt-1.5 max-w-xs text-[13px] leading-6 text-ink-2">{tr(q.desc, lang)}</p>
      </div>

      {view === 'claimed' ? (
        <div className="mt-5">
          <PrizeReveal prize={q.prize} cash={q.value} code={grants[q.id]} />
          <button type="button" onClick={onClose} className="mt-5 h-12 w-full rounded-full border border-line bg-raised text-[14px] font-semibold">
            {t({ en: 'Back to tasks', fa: 'بازگشت به تسک‌ها' })}
          </button>
        </div>
      ) : view === 'claiming' ? (
        <div className="mt-8 flex flex-col items-center text-center">
          <Loader2 className="size-8 animate-spin text-accent" />
          <div className="mt-3 text-[14px] font-bold">{t({ en: 'Final check of your tasks…', fa: 'در حال بررسی نهایی تسک‌ها…' })}</div>
          <div className="mt-1 text-[12px] text-ink-3">{t({ en: 'Your prize is being prepared', fa: 'جایزه شما در حال آماده‌سازی است' })}</div>
        </div>
      ) : (
        <>
          <div className="mt-5 rounded-2xl border border-line bg-surface p-3.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-ink-2">{t({ en: 'Prize', fa: 'جایزه' })}</span>
              <PrizePill prize={q.prize} cash={q.value} />
            </div>
            {view !== 'closed' && (
              <div className="mt-3 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
                  <div className="h-full rounded-full bg-gradient-to-r from-accent-2 to-accent transition-all" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
                </div>
                <span className="font-mono text-[11px] font-semibold">
                  {num(done, lang)}/{num(total, lang)}
                </span>
              </div>
            )}
          </div>

          <div className="kicker mb-2 mt-5">
            {num(total, lang)} {t({ en: 'tasks inside', fa: 'تسک داخل باکس' })}
          </div>
          <div className="space-y-2">
            {q.tasks.map((task, i) =>
              view === 'closed' || locked ? (
                <div key={task.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 opacity-60">
                  <span className="grid size-11 place-items-center rounded-2xl bg-raised font-mono text-[13px] font-bold text-ink-3">{num(i + 1, lang)}</span>
                  <span className="flex-1 truncate text-[13px] font-semibold blur-[3px]">{tr(task.title, lang)}</span>
                  <Lock className="size-4 text-ink-3" />
                </div>
              ) : (
                <TaskCard key={task.id} task={task} onOpen={() => setSub(task)} />
              ),
            )}
          </div>

          {locked ? (
            <div className="mt-5 flex items-center justify-center gap-1.5 rounded-full border border-line bg-raised py-3 text-[13px] font-bold text-ink-3">
              <Lock className="size-4" />
              {t({ en: 'Finish the previous box first', fa: 'اول باکس قبلی را کامل کنید' })}
            </div>
          ) : view === 'closed' ? (
            <button type="button" onClick={() => openQuest(q.id)} className="btn-accent mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-bold">
              <Gift className="size-4" />
              {t({ en: 'Open the box', fa: 'باز کردن باکس' })}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={!complete}
                onClick={() => claimQuest(q.id)}
                className="btn-accent mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-bold disabled:opacity-40 disabled:shadow-none"
              >
                <Gift className="size-4" />
                {t({ en: 'Final confirm & claim prize', fa: 'تأیید نهایی و دریافت جایزه' })}
              </button>
              {!complete && (
                <p className="mt-2 text-center text-[11.5px] text-ink-3">
                  {num(total - done, lang)} {t({ en: 'tasks left to unlock the prize', fa: 'تسک دیگر تا باز شدن جایزه' })}
                </p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Inline gift-code field (wallet credit codes from /api/shop/gift/redeem). */
export function GiftCodeInline() {
  const { lang, rate, t, redeemGiftCode } = useStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; msg: string } | null>(null);
  const submit = async () => {
    const clean = code.trim();
    if (clean.length < 3 || busy) return;
    setBusy(true);
    setRes(null);
    const r = await redeemGiftCode(clean);
    setBusy(false);
    if (r.ok) {
      setCode('');
      setRes({
        ok: true,
        msg: t({
          en: `${money(r.amountUsd ?? 0, 'en', { rate })} added to your wallet.`,
          fa: `${money(r.amountUsd ?? 0, 'fa', { rate })} به کیف پول شما اضافه شد.`,
        }),
      });
    } else {
      setRes({ ok: false, msg: r.error || t({ en: 'Invalid gift code.', fa: 'کد هدیه معتبر نیست.' }) });
    }
  };
  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          dir="ltr"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 40))}
          aria-label={t({ en: 'Gift code', fa: 'کد هدیه' })}
          placeholder={lang === 'fa' ? 'کد هدیه داری؟ اینجا وارد کن' : 'Got a gift code?'}
          className="h-12 min-w-0 flex-1 rounded-2xl border border-dashed border-line-strong bg-transparent px-4 font-mono text-[14px] text-ink outline-none placeholder:font-sans placeholder:text-ink-3 focus:border-accent"
        />
        <button type="submit" disabled={busy || code.trim().length < 3} className="h-12 rounded-2xl bg-raised px-5 text-[14px] font-semibold text-ink disabled:opacity-40">
          {busy ? '…' : t({ en: 'Redeem', fa: 'ثبت' })}
        </button>
      </form>
      {res && (
        <p role="status" className={`mt-2 text-[12.5px] font-semibold ${res.ok ? 'text-mint' : 'text-danger'}`}>
          {res.msg}
        </p>
      )}
    </div>
  );
}
