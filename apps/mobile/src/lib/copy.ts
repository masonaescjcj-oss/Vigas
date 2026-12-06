import * as Clipboard from 'expo-clipboard';

import { haptics } from './haptics';
import { toast } from './toast';

/** Copies text and confirms with a toast. */
export async function copyText(text: string, label = 'Copied'): Promise<void> {
  try {
    await Clipboard.setStringAsync(text);
    haptics.success();
    toast(label, 'success');
  } catch {
    toast('Couldn’t copy. Try again.', 'error');
  }
}
