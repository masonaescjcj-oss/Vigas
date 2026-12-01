'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  AtSign,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Gift,
  Loader2,
  Lock,
  Mail,
  Send,
  Share2,
  Sparkles,
  Tag,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { ShopFigmaTaskDef, ShopFigmaTaskKind, ShopFigmaTaskStatus, ShopPrizeSpec, ShopQuestDef, ShopUserCouponView } from '@vigas/db';
import { formatMoney, formatNum, tr, useShopStore } from './shop-store';
import { CopyButton, Price, Segmented } from './shop-ui';

export function TaskIcon({ kind, color, size = 40 }: { kind: ShopFigmaTaskKind; color: string; size?: number }) {
  const Icon =
    kind === 'channel'
      ? Send
      : kind === 'group'
        ? Users
        : kind === 'app'
          ? Download
          : kind === 'invite'
            ? UserPlus
            : AtSign;
  return (
    <span
      style={{
        display: 'grid',
        placeItems: 'center',
        width: size,
        height: size,
        borderRadius: 13,
        background: `color-mix(in srgb, ${color} 16%, var(--vg-raised))`,
        color,
        border: `1px solid color-mix(in srgb, ${color} 28%, transparent)`,
        flexShrink: 0,
      }}
    >
      <Icon size={Math.round(size * 0.46)} />
    </span>
  );
}

export function PrizePill({ prize, rewardUsd }: { prize?: ShopPrizeSpec; rewardUsd: number }) {
  const { lang, rate } = useShopStore();
  if (prize?.type === 'none') return null;
  if (prize?.type === 'product') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          borderRadius: 999,
          background: 'rgba(220,174,92,0.16)',
          color: 'var(--vg-gold)',
          padding: '4px 10px',
          fontSize: 11,
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        <Gift size={12} />
        {tr(prize.label, lang)}
      </span>
    );
  }
  if (prize?.type === 'discount') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          borderRadius: 999,
          background: 'rgba(255,91,31,0.16)',
          color: 'var(--vg-accent)',
          padding: '4px 10px',
          fontSize: 11,
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        <Tag size={12} />
        {formatNum(prize.percent, lang)}٪ {lang === 'fa' ? 'تخفیف' : 'off'}
      </span>
    );
  }
  if (rewardUsd <= 0) return null;
  return (
    <span
      className="vgs-num"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: 999,
        background: 'rgba(63,214,139,0.15)',
        color: 'var(--vg-mint)',
        padding: '4px 10px',
        fontSize: 11.5,
        fontWeight: 800,
        whiteSpace: 'nowrap',
      }}
    >
      +{formatMoney(rewardUsd, lang, { short: true, rate })}
      {lang === 'fa' ? ' ت' : ''}
    </span>
  );
}

export function TaskFilters({
  value,
  onChange,
}: {
  value: 'all' | 'todo' | 'done';
  onChange: (v: 'all' | 'todo' | 'done') => void;
}) {
  const { lang } = useShopStore();
  return (
    <Segmented
      value={value}
      onChange={onChange}
      options={[
        { v: 'todo', label: lang === 'fa' ? 'آماده انجام' : 'Available' },
        { v: 'done', label: lang === 'fa' ? 'انجام‌شده' : 'Completed' },
        { v: 'all', label: lang === 'fa' ? 'همه' : 'All' },
      ]}
    />
  );
}

export function filterShopTasks(
  filter: 'all' | 'todo' | 'done',
  tasks: ShopFigmaTaskDef[],
  taskStates: Record<string, { status: ShopFigmaTaskStatus }>,
): ShopFigmaTaskDef[] {
  return tasks.filter((tk) => {
    const st = taskStates[tk.id]?.status ?? 'todo';
    if (filter === 'done') return st === 'done' || st === 'review';
    if (filter === 'todo') return st !== 'done';
    return true;
  });
}

export function TaskCard({ task, onOpen }: { task: ShopFigmaTaskDef; onOpen: () => void }) {
  const { lang, taskStates, user } = useShopStore();
  const st = taskStates[task.id]?.status ?? 'todo';
  const done = st === 'done';
  const review = st === 'review';
  const refCount = user?.referralCount ?? 1;

  return (
    <button
      type="button"
      onClick={onOpen}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        width: '100%',
        textAlign: 'start',
        borderRadius: 18,
        border: `1px solid ${done ? 'color-mix(in srgb, var(--vg-mint) 30%, transparent)' : 'var(--vg-line)'}`,
        background: 'var(--vg-surface)',
        padding: 13,
        transition: 'border-color 0.16s ease, transform 0.16s ease',
      }}
    >
      <TaskIcon kind={task.kind} color={task.color} size={42} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {tr(task.title, lang)}
          </span>
          {task.tag && !done && (
            <span
              style={{
                borderRadius: 999,
                padding: '1px 7px',
                fontSize: 10,
                fontWeight: 700,
                background: task.tag === 'hot' ? 'rgba(255,91,31,0.16)' : 'rgba(139,123,255,0.16)',
                color: task.tag === 'hot' ? 'var(--vg-accent)' : 'var(--vg-violet)',
              }}
            >
              {task.tag === 'hot' ? (lang === 'fa' ? 'داغ' : 'Hot') : lang === 'fa' ? 'جدید' : 'New'}
            </span>
          )}
        </div>
        <div style={{ marginTop: 2, fontSize: 11.5, color: 'var(--vg-ink-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {tr(task.desc, lang) || task.handle}
        </div>
        {task.progressTarget && (
          <div style={{ marginTop: 7, display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1, height: 5, borderRadius: 99, background: 'var(--vg-raised)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.min(100, (refCount / task.progressTarget) * 100)}%`,
                  borderRadius: 99,
                  background: 'var(--vg-gold)',
                }}
              />
            </div>
            <span className="vgs-mono" style={{ fontSize: 10.5, color: 'var(--vg-gold)', fontWeight: 700 }}>
              {formatNum(Math.min(refCount, task.progressTarget), lang)}/{formatNum(task.progressTarget, lang)}
            </span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
        {done ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              borderRadius: 999,
              background: 'rgba(63,214,139,0.15)',
              color: 'var(--vg-mint)',
              padding: '4px 9px',
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            <Check size={12} strokeWidth={3} />
            {lang === 'fa' ? 'تأیید شد' : 'Done'}
          </span>
        ) : review ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              borderRadius: 999,
              background: 'rgba(220,174,92,0.15)',
              color: 'var(--vg-gold)',
              padding: '4px 9px',
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            <Clock size={12} />
            {lang === 'fa' ? 'در حال بررسی' : 'In review'}
          </span>
        ) : (
          <PrizePill prize={task.prize} rewardUsd={task.rewardUsd} />
        )}
      </div>
    </button>
  );
}

export function TasksSummary() {
  const { lang, tasks, taskStates, rate } = useShopStore();
  const doneTasks = tasks.filter((tk) => taskStates[tk.id]?.status === 'done');
  const earnedUsd = doneTasks.reduce((s, tk) => s + tk.rewardUsd, 0);
  const availUsd = tasks.filter((tk) => taskStates[tk.id]?.status !== 'done').reduce((s, tk) => s + tk.rewardUsd, 0);
  const pct = tasks.length > 0 ? Math.round((doneTasks.length / tasks.length) * 100) : 0;

  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 22,
        border: '1px solid var(--vg-line-strong)',
        background: '#0d0b09',
        color: '#ffffff',
        padding: 20,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: -70,
          insetInlineEnd: -50,
          width: 210,
          height: 210,
          borderRadius: 999,
          background: 'radial-gradient(closest-side,rgba(63,214,139,0.42),transparent 72%)',
          pointerEvents: 'none',
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.58)' }}>
            {lang === 'fa' ? 'پاداش آماده دریافت' : 'Available to earn'}
          </div>
          <div className="vgs-num" style={{ marginTop: 4, fontSize: 28, fontWeight: 900, lineHeight: 1.05 }}>
            {formatMoney(availUsd, lang, { short: true, rate })}
            {lang === 'fa' && <span style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.55)', marginInlineStart: 6 }}>تومان</span>}
          </div>
        </div>
        <div
          style={{
            borderRadius: 14,
            border: '1px solid rgba(255,255,255,0.12)',
            background: 'rgba(255,255,255,0.06)',
            padding: '8px 12px',
            textAlign: 'center',
          }}
        >
          <div className="vgs-mono" style={{ fontSize: 15, fontWeight: 800, color: '#3fd68b' }}>
            {formatNum(doneTasks.length, lang)}/{formatNum(tasks.length, lang)}
          </div>
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.55)' }}>{lang === 'fa' ? 'تکمیل‌شده' : 'Completed'}</div>
        </div>
      </div>

      <div style={{ marginTop: 14, height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${Math.max(8, pct)}%`, borderRadius: 99, background: 'linear-gradient(90deg,#3fd68b,#ff8a3d)' }} />
      </div>
      <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'rgba(255,255,255,0.55)' }}>
        <span>{lang === 'fa' ? 'درآمد دریافت‌شده:' : 'Earned so far:'}</span>
        <strong style={{ color: '#3fd68b' }}>{formatMoney(earnedUsd, lang, { rate })}</strong>
      </div>
    </div>
  );
}

export function DailyCheckin() {
  const { lang, checkinDays, checkedToday, doCheckin } = useShopStore();
  return (
    <div style={{ borderRadius: 20, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{lang === 'fa' ? 'جایزه حضور روزانه' : 'Daily check-in'}</div>
          <div style={{ fontSize: 11.5, color: 'var(--vg-ink-3)' }}>
            {lang === 'fa' ? 'روز هفتم ۳ برابر پاداش بگیرید' : 'Day 7 pays 3× bonus'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void doCheckin()}
          disabled={checkedToday}
          className={checkedToday ? '' : 'vgs-btn-accent'}
          style={{
            borderRadius: 999,
            padding: '7px 14px',
            fontSize: 12,
            fontWeight: 700,
            ...(checkedToday ? { background: 'var(--vg-raised)', color: 'var(--vg-mint)', border: '1px solid var(--vg-line)' } : {}),
          }}
        >
          {checkedToday ? (lang === 'fa' ? '✓ ثبت شد' : '✓ Claimed') : lang === 'fa' ? 'دریافت امروز' : 'Check in'}
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const day = i + 1;
          const done = day <= checkinDays;
          const isBonus = day === 7;
          return (
            <div
              key={day}
              style={{
                borderRadius: 12,
                border: `1px solid ${done ? 'color-mix(in srgb, var(--vg-mint) 40%, transparent)' : isBonus ? 'color-mix(in srgb, var(--vg-gold) 40%, transparent)' : 'var(--vg-line)'}`,
                background: done ? 'rgba(63,214,139,0.12)' : isBonus ? 'rgba(220,174,92,0.08)' : 'var(--vg-bg)',
                padding: '8px 4px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 10, color: 'var(--vg-ink-3)' }}>{lang === 'fa' ? `روز ${formatNum(day, lang)}` : `D${day}`}</div>
              <div style={{ marginTop: 4, fontSize: 12, fontWeight: 800, color: done ? 'var(--vg-mint)' : isBonus ? 'var(--vg-gold)' : 'var(--vg-ink-2)' }}>
                {done ? '✓' : isBonus ? '×3' : '+1'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CouponTicket({ coupon }: { coupon: ShopUserCouponView }) {
  const { lang } = useShopStore();
  return (
    <div className={`vgs-ticket ${coupon.used ? 'is-used' : ''}`}>
      <div
        style={{
          minWidth: 56,
          textAlign: 'center',
          borderInlineEnd: '1px dashed var(--vg-line-strong)',
          paddingInlineEnd: 12,
        }}
      >
        <div className="vgs-num" style={{ fontSize: 22, fontWeight: 900, color: 'var(--vg-accent)', lineHeight: 1 }}>
          {formatNum(coupon.percent, lang)}٪
        </div>
        <div style={{ fontSize: 10, color: 'var(--vg-ink-3)', marginTop: 2 }}>{lang === 'fa' ? 'تخفیف' : 'OFF'}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="vgs-mono" style={{ fontSize: 13.5, fontWeight: 800, letterSpacing: '0.04em' }}>
          {coupon.code}
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--vg-ink-2)', marginTop: 2 }}>
          {tr(coupon.scope, lang)} · <span style={{ color: 'var(--vg-ink-3)' }}>{tr(coupon.from, lang)}</span>
        </div>
      </div>
      {coupon.used ? (
        <span style={{ fontSize: 11, color: 'var(--vg-ink-3)', fontWeight: 600 }}>{lang === 'fa' ? 'مصرف شده' : 'Used'}</span>
      ) : (
        <CopyButton text={coupon.code} />
      )}
    </div>
  );
}

export function CouponList() {
  const { coupons, lang } = useShopStore();
  if (coupons.length === 0) {
    return (
      <div style={{ borderRadius: 16, border: '1px solid var(--vg-line)', background: 'var(--vg-surface)', padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--vg-ink-3)' }}>
        {lang === 'fa' ? 'هنوز کد تخفیفی ندارید — تسک‌ها و باکس‌ها را انجام دهید.' : 'No discount tickets yet — complete tasks or boxes.'}
      </div>
    );
  }
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {coupons.map((c) => (
        <CouponTicket key={c.id || c.code} coupon={c} />
      ))}
    </div>
  );
}

export function BoxArt({ open, claimed, locked, size = 56 }: { open: boolean; claimed: boolean; locked: boolean; size?: number }) {
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        background: 'rgba(255,255,255,0.14)',
        border: '1px solid rgba(255,255,255,0.22)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        transition: 'transform 0.25s ease',
        transform: open && !claimed ? 'translateY(-2px) scale(1.04)' : 'none',
      }}
    >
      {locked ? (
        <Lock size={Math.round(size * 0.42)} color="#fff" />
      ) : claimed ? (
        <CheckCircle2 size={Math.round(size * 0.46)} color="#3fd68b" />
      ) : (
        <Gift size={Math.round(size * 0.46)} color="#fff" />
      )}
    </div>
  );
}

export function QuestCard({ q, onOpen }: { q: ShopQuestDef; onOpen: () => void }) {
  const { lang, questStates, taskStates, quests } = useShopStore();
  const state = questStates[q.id] ?? 'closed';
  const locked = Boolean(q.lockedBy && questStates[q.lockedBy] !== 'claimed');
  const lockQuest = q.lockedBy ? quests.find((x) => x.id === q.lockedBy) : null;
  const doneCount = q.tasks.filter((tk) => taskStates[tk.id]?.status === 'done').length;

  return (
    <button
      type="button"
      onClick={onOpen}
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 24,
        background: q.theme,
        color: '#ffffff',
        padding: 20,
        textAlign: 'start',
        width: '100%',
        border: '1px solid rgba(255,255,255,0.16)',
        opacity: locked ? 0.72 : 1,
        transition: 'transform 0.18s ease, box-shadow 0.2s ease',
        boxShadow: '0 16px 36px -18px rgba(0,0,0,0.65)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <BoxArt open={state === 'open'} claimed={state === 'claimed'} locked={locked} size={52} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          {q.tag && (
            <span
              style={{
                borderRadius: 999,
                background: 'rgba(0,0,0,0.32)',
                border: '1px solid rgba(255,255,255,0.2)',
                padding: '3px 10px',
                fontSize: 10.5,
                fontWeight: 700,
              }}
            >
              {tr(q.tag, lang)}
            </span>
          )}
          <span className="vgs-mono" style={{ fontSize: 10.5, opacity: 0.78 }}>
            {tr(q.ends, lang)}
          </span>
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: '-0.02em' }}>{tr(q.title, lang)}</div>
        <div style={{ marginTop: 5, fontSize: 12.5, opacity: 0.85, lineHeight: 1.55 }}>{tr(q.desc, lang)}</div>
      </div>

      <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            borderRadius: 999,
            background: 'rgba(0,0,0,0.32)',
            padding: '5px 11px',
            fontSize: 11.5,
            fontWeight: 700,
          }}
        >
          <Sparkles size={13} />
          {q.prize.type === 'product'
            ? tr(q.prize.label, lang)
            : q.prize.type === 'discount'
              ? `${formatNum(q.prize.percent, lang)}٪ ${tr(q.prize.scope, lang)}`
              : ''}
        </span>

        <span className="vgs-mono" style={{ fontSize: 11.5, fontWeight: 700 }}>
          {locked
            ? lang === 'fa'
              ? `قفل (${lockQuest ? tr(lockQuest.title, lang) : ''})`
              : 'Locked'
            : state === 'claimed'
              ? lang === 'fa'
                ? '✓ دریافت شد'
                : '✓ Claimed'
              : `${formatNum(doneCount, lang)}/${formatNum(q.tasks.length, lang)}`}
        </span>
      </div>
    </button>
  );
}

export function TaskDetail({ task, onClose }: { task: ShopFigmaTaskDef; onClose: () => void }) {
  const { lang, taskStates, startTask, verifyTask, referralBotLink, user } = useShopStore();
  const state = taskStates[task.id]?.status ?? 'todo';
  const [email, setEmail] = useState(taskStates[task.id]?.email ?? '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const openHref =
    task.targetUrl ||
    (task.handle.startsWith('@')
      ? task.kind === 'follow'
        ? `https://x.com/${task.handle.slice(1)}`
        : `https://t.me/${task.handle.slice(1)}`
      : 'https://vigas.app');

  const handleOpenLink = async () => {
    setFeedback(null);
    await startTask(task.id);
    if (typeof window !== 'undefined') window.open(openHref, '_blank', 'noopener,noreferrer');
  };

  const handleVerify = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await verifyTask(task.id, task.needsEmail ? email : undefined);
    setBusy(false);
    if (res.message) setFeedback(res.message);
  };

  return (
    <div className="vgs-backdrop" onClick={onClose}>
      <div className="vgs-modal vgs-anim-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <TaskIcon kind={task.kind} color={task.color} size={46} />
            <div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{tr(task.title, lang)}</div>
              <div style={{ fontSize: 12, color: 'var(--vg-ink-3)' }}>{task.handle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ width: 34, height: 34, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'var(--vg-raised)' }}
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ marginTop: 14, fontSize: 13.5, lineHeight: 1.7, color: 'var(--vg-ink-2)' }}>{tr(task.desc, lang)}</p>

        <div
          style={{
            marginTop: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderRadius: 16,
            border: '1px solid var(--vg-line)',
            background: 'var(--vg-bg)',
            padding: '12px 14px',
          }}
        >
          <span style={{ fontSize: 12.5, color: 'var(--vg-ink-2)' }}>{lang === 'fa' ? 'پاداش این تسک' : 'Reward'}</span>
          <PrizePill prize={task.prize} rewardUsd={task.rewardUsd} />
        </div>

        {state === 'done' ? (
          <div
            className="vgs-anim-pop"
            style={{
              marginTop: 18,
              borderRadius: 18,
              border: '1px solid color-mix(in srgb, var(--vg-mint) 35%, transparent)',
              background: 'rgba(63,214,139,0.1)',
              padding: 16,
              textAlign: 'center',
            }}
          >
            <CheckCircle2 size={32} color="var(--vg-mint)" style={{ margin: '0 auto 8px' }} />
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--vg-mint)' }}>
              {lang === 'fa' ? 'تسک با موفقیت تأیید و پاداش واریز شد!' : 'Verified — reward granted!'}
            </div>
            {taskStates[task.id]?.grantCode && (
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
                <code className="vgs-mono" style={{ fontSize: 13, fontWeight: 800 }}>
                  {taskStates[task.id]?.grantCode}
                </code>
                <CopyButton text={taskStates[task.id]?.grantCode || ''} />
              </div>
            )}
          </div>
        ) : state === 'review' ? (
          <div
            style={{
              marginTop: 18,
              borderRadius: 18,
              border: '1px solid color-mix(in srgb, var(--vg-gold) 35%, transparent)',
              background: 'rgba(220,174,92,0.1)',
              padding: 16,
              textAlign: 'center',
            }}
          >
            <Clock size={30} color="var(--vg-gold)" style={{ margin: '0 auto 8px' }} />
            <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--vg-gold)' }}>
              {lang === 'fa' ? 'در صف بررسی تیم ویگاس' : 'Submitted for verification'}
            </div>
            <p style={{ marginTop: 6, fontSize: 12.5, color: 'var(--vg-ink-2)' }}>
              {lang === 'fa'
                ? 'ایمیل ثبت‌نامی شما ارسال شد و حداکثر تا ۲۴ ساعت بررسی و پاداش واریز می‌شود.'
                : 'Your partner sign-up email was received and will be confirmed within 24 hours.'}
            </p>
          </div>
        ) : task.kind === 'invite' ? (
          <div style={{ marginTop: 18, display: 'grid', gap: 12 }}>
            <div
              style={{
                borderRadius: 16,
                border: '1px solid var(--vg-line)',
                background: 'var(--vg-bg)',
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12, color: 'var(--vg-ink-3)', marginBottom: 6 }}>
                {lang === 'fa' ? 'لینک اختصاصی دعوت شما' : 'Your personal invite link'}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="vgs-mono" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {referralBotLink}
                </span>
                <CopyButton text={referralBotLink} />
              </div>
              <div style={{ marginTop: 10, fontSize: 12, color: 'var(--vg-gold)', fontWeight: 700 }}>
                {lang === 'fa'
                  ? `پیشرفت فعلی: ${formatNum(user?.referralCount ?? 1, lang)} از ۳ دوست دعوت‌شده`
                  : `Progress: ${user?.referralCount ?? 1} / 3 invited friends`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.share) {
                  navigator.share({ title: 'Vigas Store', url: referralBotLink }).catch(() => undefined);
                } else {
                  navigator.clipboard?.writeText(referralBotLink).catch(() => undefined);
                }
              }}
              className="vgs-btn-accent"
              style={{ height: 46, borderRadius: 999, fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Share2 size={15} />
              {lang === 'fa' ? 'اشتراک‌گذاری لینک دعوت' : 'Share invite link'}
            </button>
          </div>
        ) : (
          <div style={{ marginTop: 18, display: 'grid', gap: 12 }}>
            {/* Step 1 */}
            <div style={{ borderRadius: 16, border: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: 14 }}>
              <div className="vgs-kicker">{lang === 'fa' ? 'مرحله ۱' : 'Step 1'}</div>
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  {task.needsEmail
                    ? lang === 'fa'
                      ? `باز کردن ${task.handle} و ثبت‌نام`
                      : `Open ${task.handle} & create account`
                    : lang === 'fa'
                      ? `باز کردن ${task.handle} و عضویت`
                      : `Open ${task.handle} and join`}
                </span>
                <button
                  type="button"
                  onClick={() => void handleOpenLink()}
                  className="vgs-btn-ghost"
                  style={{
                    borderRadius: 999,
                    padding: '7px 13px',
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    flexShrink: 0,
                  }}
                >
                  {lang === 'fa' ? 'باز کردن' : 'Open'}
                  <ArrowUpRight size={13} />
                </button>
              </div>
            </div>

            {/* Step 2 */}
            <div style={{ borderRadius: 16, border: '1px solid var(--vg-line)', background: 'var(--vg-bg)', padding: 14 }}>
              <div className="vgs-kicker">{lang === 'fa' ? 'مرحله ۲' : 'Step 2'}</div>
              {task.needsEmail ? (
                <div style={{ marginTop: 8 }}>
                  <div style={{ position: 'relative' }}>
                    <Mail size={15} color="var(--vg-ink-3)" style={{ position: 'absolute', top: '50%', insetInlineStart: 12, transform: 'translateY(-50%)' }} />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={lang === 'fa' ? 'ایمیلی که با آن ثبت‌نام کردید...' : 'Email you signed up with…'}
                      style={{
                        width: '100%',
                        height: 44,
                        borderRadius: 12,
                        border: '1px solid var(--vg-line-strong)',
                        background: 'var(--vg-surface)',
                        paddingInlineStart: 36,
                        paddingInlineEnd: 12,
                        fontSize: 13.5,
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>
              ) : (
                <p style={{ marginTop: 6, fontSize: 12.5, color: 'var(--vg-ink-2)' }}>
                  {lang === 'fa'
                    ? 'پس از عضویت، دکمه زیر را بزنید تا ربات ویگاس عضویت شما را فوراً بررسی کند.'
                    : 'Once you join, tap below so our bot verifies your membership instantly.'}
                </p>
              )}
            </div>

            {(state === 'failed' || feedback) && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  borderRadius: 14,
                  border: '1px solid color-mix(in srgb, var(--vg-danger) 40%, transparent)',
                  background: 'rgba(255,90,90,0.1)',
                  color: 'var(--vg-danger)',
                  padding: '10px 12px',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{feedback || (lang === 'fa' ? 'ابتدا در مرحله ۱ عضو شوید و سپس بررسی را بزنید.' : 'Join via Step 1 first, then tap verify.')}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleVerify()}
              disabled={busy || (task.needsEmail && !email.includes('@'))}
              className="vgs-btn-accent"
              style={{
                height: 48,
                borderRadius: 999,
                fontSize: 14,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                opacity: busy || (task.needsEmail && !email.includes('@')) ? 0.55 : 1,
              }}
            >
              {busy && <Loader2 size={16} className="vgs-spin" />}
              {task.needsEmail
                ? lang === 'fa'
                  ? 'ارسال ایمیل و تأیید'
                  : 'Submit & verify'
                : lang === 'fa'
                  ? 'بررسی عضویت و دریافت پاداش'
                  : 'Verify & claim reward'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function QuestDetail({
  quest,
  onClose,
  onSelectSubTask,
}: {
  quest: ShopQuestDef;
  onClose: () => void;
  onSelectSubTask: (t: ShopFigmaTaskDef) => void;
}) {
  const { lang, questStates, taskStates, openQuest, claimQuest, quests } = useShopStore();
  const state = questStates[quest.id] ?? 'closed';
  const locked = Boolean(quest.lockedBy && questStates[quest.lockedBy] !== 'claimed');
  const lockQuest = quest.lockedBy ? quests.find((x) => x.id === quest.lockedBy) : null;
  const doneCount = quest.tasks.filter((tk) => taskStates[tk.id]?.status === 'done').length;
  const allDone = doneCount === quest.tasks.length;
  const [claiming, setClaiming] = useState(false);
  const [prizeCode, setPrizeCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleOpen = async () => {
    await openQuest(quest.id);
  };

  const handleClaim = async () => {
    setClaiming(true);
    setErr(null);
    const res = await claimQuest(quest.id);
    setClaiming(false);
    if (res.ok) setPrizeCode(res.grantCode || 'GRANTED');
    else setErr(res.error || 'Error');
  };

  return (
    <div className="vgs-backdrop" onClick={onClose}>
      <div className="vgs-modal vgs-anim-sheet" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            borderRadius: 20,
            background: quest.theme,
            color: '#fff',
            padding: 18,
            position: 'relative',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              position: 'absolute',
              top: 12,
              insetInlineEnd: 12,
              width: 32,
              height: 32,
              borderRadius: 999,
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(0,0,0,0.35)',
              color: '#fff',
            }}
          >
            <X size={15} />
          </button>

          <BoxArt open={state === 'open'} claimed={state === 'claimed'} locked={locked} size={56} />
          <h3 style={{ marginTop: 14, fontSize: 22, fontWeight: 900 }}>{tr(quest.title, lang)}</h3>
          <p style={{ marginTop: 4, fontSize: 13, opacity: 0.88, lineHeight: 1.55 }}>{tr(quest.desc, lang)}</p>
          <div style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 999, background: 'rgba(0,0,0,0.3)', padding: '5px 11px', fontSize: 12, fontWeight: 700 }}>
            <Gift size={13} />
            {lang === 'fa' ? 'جایزه:' : 'Prize:'}{' '}
            {quest.prize.type === 'product'
              ? tr(quest.prize.label, lang)
              : quest.prize.type === 'discount'
                ? `${formatNum(quest.prize.percent, lang)}٪ ${tr(quest.prize.scope, lang)}`
                : ''}
            {' · '}
            <Price usd={quest.valueUsd} short />
          </div>
        </div>

        {locked ? (
          <div style={{ marginTop: 18, textAlign: 'center', padding: '16px 8px' }}>
            <Lock size={28} color="var(--vg-ink-3)" style={{ margin: '0 auto 8px' }} />
            <div style={{ fontSize: 15, fontWeight: 800 }}>{lang === 'fa' ? 'این باکس هنوز قفل است' : 'Box is locked'}</div>
            <p style={{ marginTop: 6, fontSize: 12.5, color: 'var(--vg-ink-2)' }}>
              {lang === 'fa'
                ? `ابتدا «${lockQuest ? tr(lockQuest.title, lang) : ''}» را تکمیل و جایزه‌اش را دریافت کنید تا این باکس باز شود.`
                : `Complete and claim "${lockQuest ? tr(lockQuest.title, lang) : ''}" first to unlock this box.`}
            </p>
          </div>
        ) : state === 'claimed' || prizeCode ? (
          <div className="vgs-anim-pop" style={{ marginTop: 18, textAlign: 'center', borderRadius: 18, border: '1px solid color-mix(in srgb, var(--vg-mint) 35%, transparent)', background: 'rgba(63,214,139,0.09)', padding: 18 }}>
            <CheckCircle2 size={36} color="var(--vg-mint)" style={{ margin: '0 auto 10px' }} />
            <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--vg-mint)' }}>
              {lang === 'fa' ? 'جایزه باکس با موفقیت تحویل شد!' : 'Box prize unlocked!'}
            </div>
            <p style={{ marginTop: 6, fontSize: 12.5, color: 'var(--vg-ink-2)' }}>
              {quest.prize.type === 'discount'
                ? lang === 'fa'
                  ? 'کد تخفیف به کیف پول شما اضافه شد و در مرحله چکاوت قابل انتخاب است.'
                  : 'Discount ticket added to your Wallet and ready at checkout.'
                : lang === 'fa'
                  ? 'اشتراک هدیه شما در بخش «سفارش‌ها» ثبت و تحویل داده شد.'
                  : 'Your free subscription is delivered and ready in Orders.'}
            </p>
            {prizeCode && prizeCode !== 'GRANTED' && (
              <div style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 10, borderRadius: 12, border: '1px solid var(--vg-line-strong)', background: 'var(--vg-bg)', padding: '8px 12px' }}>
                <code className="vgs-mono" style={{ fontSize: 13.5, fontWeight: 800 }}>
                  {prizeCode}
                </code>
                <CopyButton text={prizeCode} />
              </div>
            )}
          </div>
        ) : (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 800 }}>
                {lang === 'fa' ? 'تسک‌های داخل باکس' : 'Tasks inside this box'}
              </span>
              <span className="vgs-mono" style={{ fontSize: 11.5, color: 'var(--vg-accent)', fontWeight: 700 }}>
                {formatNum(doneCount, lang)}/{formatNum(quest.tasks.length, lang)}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gap: 8,
                filter: state === 'closed' ? 'blur(5px)' : 'none',
                pointerEvents: state === 'closed' ? 'none' : 'auto',
                transition: 'filter 0.25s ease',
              }}
            >
              {quest.tasks.map((tk) => (
                <TaskCard key={tk.id} task={tk} onOpen={() => onSelectSubTask(tk)} />
              ))}
            </div>

            {err && (
              <div style={{ marginTop: 10, color: 'var(--vg-danger)', fontSize: 12.5, fontWeight: 600 }}>{err}</div>
            )}

            <div style={{ marginTop: 16 }}>
              {state === 'closed' ? (
                <button
                  type="button"
                  onClick={() => void handleOpen()}
                  className="vgs-btn-accent"
                  style={{ width: '100%', height: 48, borderRadius: 999, fontSize: 14.5, fontWeight: 800 }}
                >
                  {lang === 'fa' ? 'باز کردن باکس و شروع تسک‌ها' : 'Open box & reveal tasks'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleClaim()}
                  disabled={!allDone || claiming}
                  className="vgs-btn-accent"
                  style={{
                    width: '100%',
                    height: 48,
                    borderRadius: 999,
                    fontSize: 14.5,
                    fontWeight: 800,
                    opacity: !allDone || claiming ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  {claiming && <Loader2 size={16} className="vgs-spin" />}
                  {allDone
                    ? lang === 'fa'
                      ? 'تأیید و دریافت جایزه باکس'
                      : 'Confirm & claim box prize'
                    : lang === 'fa'
                      ? `${formatNum(quest.tasks.length - doneCount, lang)} تسک باقی مانده`
                      : `${quest.tasks.length - doneCount} tasks remaining`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
