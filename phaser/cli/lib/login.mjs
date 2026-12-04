// The account commands: login, whoami, logout. Signing in itself is signin.mjs, which every command that talks to
// phaser.io uses when it has no token, so `login` is only needed to sign in again or as someone else.

import { forgetToken, rememberToken, siteFor } from './config.mjs';
import { signIn } from './signin.mjs';
import { siteClient } from './site.mjs';
import { ok } from './ui.mjs';

export { openBrowser } from './signin.mjs';

export async function login(argv, { site: siteArg, token: given } = {})
{
    const site = siteFor({ site: siteArg });
    if (given)
    {
        rememberToken(site, given);
        return whoami(site, 'Token saved.');
    }
    await signIn(site, { force: true });
    return whoami(site);
}

export async function whoami(siteArg, lead = '')
{
    const site = siteFor({ site: siteArg });
    const me = await siteClient({ site }).get('/api/ae/me');
    ok(`${lead ? `${lead} ` : ''}You're ${me.username} on ${site}${me.tier ? ` (${me.tier})` : ''}.`);
    return me;
}

export function logout(siteArg)
{
    const site = siteFor({ site: siteArg });
    forgetToken(site);
    ok(`Signed out of ${site} on this machine. The token still works until you revoke it in your account.`);
}
