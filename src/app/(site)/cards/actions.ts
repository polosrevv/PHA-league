'use server';
import { revalidatePath } from 'next/cache';
import { upsertPlayerCard } from '@/data/franchiseMutations';
import { updateDB } from '@/data/store';
import { getCurrentUser } from '@/lib/auth/current';
import type { MessageState } from '../admin/actions';

function field(form: FormData, key: string): string {
  const val = form.get(key);
  return typeof val === 'string' ? val.trim() : '';
}

export async function saveMyCardAction(_prev: MessageState, form: FormData): Promise<MessageState> {
  const user = await getCurrentUser();
  if (!user) return { error: 'Please sign in with Discord first.' };
  if (!user.robloxUserId) {
    return { error: 'Your Discord account does not have a Bloxlink-verified Roblox account linked yet.' };
  }

  const rawJersey = field(form, 'jerseyNumber');
  let jerseyNumber: number | null = null;
  if (rawJersey !== '') {
    const parsed = Number(rawJersey);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 99) {
      return { error: 'Jersey number must be a whole number from 0 to 99.' };
    }
    jerseyNumber = parsed;
  }

  try {
    await updateDB((db) => {
      const existing = db.players.find((p) => p.robloxUserId === user.robloxUserId);
      const username = user.robloxUsername ?? existing?.username ?? `Roblox_${user.robloxUserId}`;
      upsertPlayerCard(db, {
        robloxUserId: user.robloxUserId!,
        username,
        position: field(form, 'position'),
        secondaryPosition: field(form, 'secondaryPosition') || null,
        jerseyNumber,
        height: field(form, 'height'),
        archetype: field(form, 'archetype'),
        bio: field(form, 'bio'),
        theme: field(form, 'theme'),
        lookingForTeam: form.get('lookingForTeam') === 'on',
      });
    });
  } catch (e) {
    return { error: (e as Error).message };
  }

  revalidatePath('/', 'layout');
  return { ok: 'Your player card has been saved.' };
}
