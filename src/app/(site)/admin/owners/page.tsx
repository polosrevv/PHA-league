import TeamLogo from '@/components/TeamLogo';
import { getLeagueAdmins, getOwners, getTeams } from '@/data/repo';
import { envAdminIds } from '@/lib/auth/admin';
import { removeFranchiseOwnerAction, removeLeagueAdminAction } from '../actions';
import styles from '../admin.module.css';
import LeagueAdminForm from './LeagueAdminForm';
import OwnerForm from './OwnerForm';

// Manage full league admins (/admin) and per-team franchise owners (/franchise).
export default async function AdminOwners() {
  const [teams, owners, dbAdmins] = await Promise.all([getTeams(), getOwners(), getLeagueAdmins()]);
  const envIds = [...envAdminIds()];
  const envSet = new Set(envIds);
  const extraAdmins = dbAdmins.filter((a) => !envSet.has(a.discordUserId));
  const sorted = [...teams].sort((a, b) => a.name.localeCompare(b.name));
  const ownersByTeam = new Map<string, typeof owners>();
  for (const o of owners) {
    const list = ownersByTeam.get(o.teamId) ?? [];
    list.push(o);
    ownersByTeam.set(o.teamId, list);
  }

  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <h3 style={{ marginTop: 0 }}>League admins (<code>/admin</code>)</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          League admins have full commissioner access to <code>/admin</code>. You can add co-admins here without
          redeploying, or list them in <code>ADMIN_DISCORD_IDS</code>. Make sure their numeric Discord User ID matches
          the one shown on their <code>/account</code> page (and that they signed in with Discord within the last 7 days).
        </p>
        <LeagueAdminForm />
        <ul className={styles.games} style={{ marginTop: 14 }}>
          {envIds.map((id) => (
            <li key={`env-${id}`}>
              <span className={styles.matchup}>
                <strong>Server env admin</strong>
                <code className="muted">{id}</code>
              </span>
              <span className="muted" style={{ fontSize: '0.84rem' }}>
                From ADMIN_DISCORD_IDS
              </span>
            </li>
          ))}
          {extraAdmins.map((admin) => (
            <li key={`db-${admin.discordUserId}`}>
              <span className={styles.matchup}>
                <strong>{admin.label || 'League admin'}</strong>
                <code className="muted">{admin.discordUserId}</code>
              </span>
              <form action={removeLeagueAdminAction}>
                <input type="hidden" name="discordUserId" value={admin.discordUserId} />
                <button type="submit" className={styles.danger}>
                  Remove
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.panel}>
        <h3 style={{ marginTop: 0 }}>Assign a franchise owner (<code>/franchise</code>)</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Franchise owners only manage their assigned team&apos;s roster offers, trades, and games at{' '}
          <code>/franchise</code> (not full <code>/admin</code> access).
        </p>
        <OwnerForm teams={sorted.map((t) => ({ id: t.id, name: t.name }))} />
      </section>

      <h2 style={{ marginBottom: 0 }}>Current franchise owners ({owners.length})</h2>
      {sorted.map((team) => {
        const list = ownersByTeam.get(team.id) ?? [];
        return (
          <section key={team.id} className={styles.panel}>
            <div className={styles.row} style={{ justifyContent: 'space-between', marginBottom: list.length ? 10 : 0 }}>
              <span className={styles.row} style={{ fontWeight: 700 }}>
                <TeamLogo team={team} size={24} /> {team.name}
              </span>
              {list.length === 0 && <span className="muted">No owner assigned</span>}
            </div>
            {list.length > 0 && (
              <ul className={styles.games}>
                {list.map((owner) => (
                  <li key={`${owner.teamId}-${owner.discordUserId}`}>
                    <span className={styles.matchup}>
                      <strong>{owner.label || 'Discord owner'}</strong>
                      <code className="muted">{owner.discordUserId}</code>
                    </span>
                    <form action={removeFranchiseOwnerAction}>
                      <input type="hidden" name="teamId" value={owner.teamId} />
                      <input type="hidden" name="discordUserId" value={owner.discordUserId} />
                      <button type="submit" className={styles.danger}>
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
