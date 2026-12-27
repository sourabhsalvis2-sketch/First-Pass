import TeamLogo from './TeamLogo';

// One match in a list: both teams under each other, and the score or the kick-off time.
export default function Pair({ home, away, score, lost = '', more }) {
  const line = (team, side) => (
    <div>
      <TeamLogo team={team} size={26} />
      <span className="n">{team?.name || 'To be decided'}</span>
      {score && <span className={lost === side ? 's lost' : 's'}>{score[side]}</span>}
    </div>
  );
  return <div className="pair">{line(home, 'home')}{line(away, 'away')}{more && <span className="more">{more}</span>}</div>;
}
