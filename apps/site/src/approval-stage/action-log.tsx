export interface SentAction {
  renderer: string;
  event: string;
}

export function ActionLog({ actions }: { actions: readonly SentAction[] }) {
  return (
    <div className="action-log">
      <h2 id="action-log">Sent actions</h2>
      {actions.length === 0 ? (
        <p>None yet. Press a button in the block.</p>
      ) : (
        <ol aria-labelledby="action-log">
          {actions.map(({ renderer, event }, index) => (
            <li key={index}>
              <code>{event}</code> through {renderer}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
