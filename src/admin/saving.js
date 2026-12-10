// The one place that saves: shows progress, explains failures in plain words, and starts
// following the change until it is live on the website.
import { describeError } from './github.js';
import { ask, busy, toast } from './ui.js';

/**
 * Saves a change (see ContentStore.save). Returns true when it was saved.
 * On failure the owner's edits stay on screen, so nothing typed is lost — except when the
 * website changed elsewhere, where the only safe way forward is to reload the latest version.
 */
export async function saveChanges(ctx, change) {
  const cover = busy('Saving your changes…');
  try {
    const saved = await ctx.store.save(change, ({ uploaded, total }) => {
      if (total && uploaded < total) cover.update(`Uploading photo ${uploaded + 1} of ${total}…`);
      else cover.update('Saving your changes…');
    });
    ctx.deploy.follow(saved.sha, saved.date);
    toast('Saved! Your website will show it in about a minute.', { tone: 'success' });
    return true;
  } catch (error) {
    console.error(error);
    cover.close();
    if (error.kind === 'out-of-date') {
      await ask({
        title: 'Please reload first',
        message: `${describeError(error)} Tap Reload to get the latest version, then make your change again.`,
        buttons: [{ label: 'Reload', tone: 'primary', icon: 'sync' }],
      });
      ctx.reload();
      return false;
    }
    await ask({
      title: 'Not saved yet',
      message: `${describeError(error)} Your changes are still on this page.`,
      buttons: [{ label: 'OK', tone: 'primary' }],
    });
    return false;
  } finally {
    cover.close();
  }
}
