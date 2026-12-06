import { SignOfferControls } from '@/app/(site)/franchise/FranchiseForms';
import type { SignOffer, Team } from '@/lib/types';
import styles from './PendingSignOffers.module.css';
import TeamLogo from './TeamLogo';

export default function PendingSignOffers({
  offers,
  teamById,
}: {
  offers: SignOffer[];
  teamById: Map<string, Team>;
}) {
  if (offers.length === 0) return null;

  return (
    <section className={styles.card} aria-label="Team signing offers">
      <h2 className={styles.title}>Team signing offers ({offers.length})</h2>
      <p className={styles.subtitle}>Accept an offer below to join that team&apos;s roster.</p>
      <ul className={styles.list}>
        {offers.map((offer) => {
          const team = teamById.get(offer.teamId);
          return (
            <li key={offer.id} className={styles.row}>
              <div className={styles.team}>
                {team && <TeamLogo team={team} size={32} />}
                <div>
                  <strong>{team?.name ?? offer.teamId}</strong>
                  {offer.note && <div className={styles.note}>{offer.note}</div>}
                </div>
              </div>
              <SignOfferControls offerId={offer.id} mode="player" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
