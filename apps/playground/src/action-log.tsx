export interface PlaygroundAction {
  renderer: "A2UI" | "json-render";
  event: string;
  componentId: string;
}

export type ActionHandler = (action: PlaygroundAction) => void;

export interface LoggedAction extends PlaygroundAction {
  sentAt: Date;
}

export function ActionLog({ actions }: { actions: readonly LoggedAction[] }) {
  return (
    <section aria-labelledby="action-log">
      <h2 id="action-log">Actions</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Renderer</th>
            <th scope="col">Event</th>
            <th scope="col">Component id</th>
          </tr>
        </thead>
        <tbody>
          {actions.map(({ sentAt, renderer, event, componentId }, index) => (
            <tr key={index}>
              <td>
                <time dateTime={sentAt.toISOString()}>{sentAt.toLocaleTimeString("en-US")}</time>
              </td>
              <td>{renderer}</td>
              <td>{event}</td>
              <td>{componentId}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
