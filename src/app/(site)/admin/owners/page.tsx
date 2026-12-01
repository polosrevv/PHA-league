import TeamLogo from '@/components/TeamLogo';
import { getOwners, getTeams } from '@/data/repo';
import { removeFranchiseOwnerAction } from '../actions';
import styles from '../admin.module.css';
import OwnerForm from './OwnerForm';

// Assign Discord users as franchise owners so they can sign free agents, propose/accept trades,
// and self-schedule games in /franchise.
export default async function AdminOwners() {
  const [teams, owners] = await Promise.all([getTeams(), getOwners()]);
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
        <h3 style={{ marginTop: 0 }}>Assign a franchise owner</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Enter the owner&apos;s numeric Discord User ID. Once assigned, signing in with Discord gives them access to{' '}
          <code>/franchise</code> for their team.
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
