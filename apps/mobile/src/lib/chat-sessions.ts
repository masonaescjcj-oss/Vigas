import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { ChatMsg } from '@/components/chat';

/** One saved conversation. Each signed-in account has its own file on the device. */
export interface ChatSession {
  id: string;
  title: string;
  model: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMsg[];
}

const MAX_SESSIONS = 60;

let owner: string | null = null;
let sessions: ChatSession[] = [];
let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const storeName = (userId: string) => `chats-${userId.replace(/[^A-Za-z0-9_-]/g, '')}`;

/** Saved chats live in a file in the app, and in localStorage in the web build. */
async function readStore(userId: string): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(`vigas.${storeName(userId)}`) ?? null;
  const file = new File(Paths.document, `${storeName(userId)}.json`);
  return file.exists ? file.text() : null;
}

function writeStore(userId: string, data: string) {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(`vigas.${storeName(userId)}`, data);
    return;
  }
  const file = new File(Paths.document, `${storeName(userId)}.json`);
  if (!file.exists) file.create();
  void file.write(data).catch(() => undefined);
}

export const newSessionId = () => `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Title of a conversation: the start of its first question. */
export function sessionTitle(messages: ChatMsg[]): string {
  const first = messages.find((m) => m.role === 'user')?.content.replace(/\s+/g, ' ').trim() ?? '';
  return first.length > 60 ? `${first.slice(0, 59)}…` : first;
}

/** Loads the signed-in account's conversations (or clears them when signed out). */
export async function loadChatSessions(userId: string | null): Promise<void> {
  if (userId === owner && loaded) return;
  owner = userId;
  loaded = false;
  sessions = [];
  emit();
  if (!userId) return;
  try {
    const raw = await readStore(userId);
    if (raw) {
      const parsed = JSON.parse(raw) as ChatSession[];
      if (owner !== userId) return;
      // An answer that was still streaming when the app closed is kept as stopped.
      sessions = parsed
        .filter((s) => s && Array.isArray(s.messages))
        .map((s) => ({
          ...s,
          messages: s.messages.map((m) => (m.status === 'streaming' ? { ...m, status: m.content ? 'stopped' : 'error' } : m)),
        }));
    }
  } catch {
    sessions = [];
  }
  loaded = true;
  emit();
}

function scheduleSave() {
  if (!owner) return;
  const userId = owner;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const data = JSON.stringify(sessions);
    try {
      writeStore(userId, data);
    } catch {
      // Storage full or unavailable: the chats stay in memory for this run.
    }
  }, 400);
}

/** Saves a conversation (new or changed) and moves it to the top of the list. */
export function saveChatSession(session: Omit<ChatSession, 'createdAt' | 'updatedAt' | 'title'> & { title?: string }) {
  if (!owner) return;
  const kept = session.messages.filter((m) => m.role === 'user' || m.content || m.status === 'streaming');
  const messages = kept.length === session.messages.length ? session.messages : kept;
  if (!messages.some((m) => m.role === 'user')) return;
  const now = Date.now();
  const existing = sessions.find((s) => s.id === session.id);
  // Opening a saved chat re-renders it unchanged; that should not move it to the top.
  if (existing && existing.messages === session.messages && existing.model === session.model) return;
  const next: ChatSession = {
    id: session.id,
    model: session.model,
    messages,
    title: session.title || existing?.title || sessionTitle(messages),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  sessions = [next, ...sessions.filter((s) => s.id !== session.id)].slice(0, MAX_SESSIONS);
  emit();
  scheduleSave();
}

export function deleteChatSession(id: string) {
  sessions = sessions.filter((s) => s.id !== id);
  emit();
  scheduleSave();
}

/** Removes every saved chat of this account from the device (used when the account is deleted). */
export function clearChatSessions(userId: string) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (owner === userId) {
    sessions = [];
    emit();
  }
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(`vigas.${storeName(userId)}`);
    else {
      const file = new File(Paths.document, `${storeName(userId)}.json`);
      if (file.exists) file.delete();
    }
  } catch {
    // Nothing saved, or storage unavailable.
  }
}

export function getChatSession(id: string): ChatSession | undefined {
  return sessions.find((s) => s.id === id);
}

export function useChatSessions(): ChatSession[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => sessions,
    () => sessions,
  );
}
