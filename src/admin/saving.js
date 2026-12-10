// The one place that saves: shows progress, explains failures in plain words, and starts
// following the change until it is live on the website.
import { ask, busy, toast } from './ui.js';

/** Plain-words explanation of a GitHubError (or anything else that went wrong). */
export function explain(error) {
  switch (error?.kind) {
    case 'offline':
      return 'There is no internet connection right now. Check your mobile data or Wi-Fi, then try again.';
    case 'auth':
    case 'notfound':
      return 'Your login has expired. Ask your website developer for a new login link.';
    case 'forbidden':
      return 'This login is not allowed to make changes. Ask your website developer for a new login link.';
    case 'conflict':
      return 'Another change was being saved at the same moment. Please try again.';
    default:
      return 'Something went wrong while talking to the website. Wait a minute, then try again.';
  }
}

/**
 * Saves a change (see ContentStore.save). Returns true when it was saved.
 * On failure the owner's edits stay on screen, so nothing typed is lost.
 */
export async function saveChanges(ctx, change) {
  const cover = busy('Saving your changes…');
  try {
    const saved = await ctx.store.save(change, ({ uploaded, total }) => {
      if (total) cover.update(`Uploading photo ${Math.min(uploaded + 1, total)} of ${total}…`);
      if (total && uploaded === total) cover.update('Saving your changes…');
    });
    ctx.deploy.follow(saved.sha, saved.date);
    toast('Saved! Your website will show it in about a minute.', { tone: 'success' });
    return true;
  } catch (error) {
    console.error(error);
    cover.close();
    await ask({
      title: 'Not saved yet',
      message: `${explain(error)} Your changes are still on this page.`,
      buttons: [{ label: 'OK', tone: 'primary' }],
    });
    return false;
  } finally {
    cover.close();
  }
}
