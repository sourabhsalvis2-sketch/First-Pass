import TeamLogo from './TeamLogo';

// Who plays for which team in a match.
export default function Squads({ home, away, squads }) {
  return (
    <div className="squads">
      {[home, away].map((team) => (
        <div key={team.id}>
          <div className="cap" style={{ '--team': team.color }}><TeamLogo team={team} size={26} /><span>{team.name}</span></div>
          {(squads.get(team.id) || []).length === 0 ? <p className="quiet" style={{ paddingTop: 8 }}>No players yet</p> : (
            <ul>{squads.get(team.id).map((n) => <li key={n}>{n}</li>)}</ul>
          )}
        </div>
      ))}
    </div>
  );
}
