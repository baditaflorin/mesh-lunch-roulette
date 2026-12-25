import { MeshButton, MeshNameInput } from "@baditaflorin/mesh-common";

type Props = {
  myName: string;
  onMyNameChange: (next: string) => void;
};

export function SettingsExtras({ myName, onMyNameChange }: Props) {
  const clearHistory = () => {
    const fn = (window as unknown as { __lunchClearHistory?: () => void }).__lunchClearHistory;
    if (fn) fn();
  };

  return (
    <section className="lunch-settings" aria-label="Lunch preferences">
      <MeshNameInput
        value={myName}
        onChange={onMyNameChange}
        label="Your name"
        placeholder="Used to highlight your table"
        hint="This stays on this device; it is not added to the shared roster automatically."
        showCounter
        maxLength={48}
      />

      <p className="mesh-settings-help">
        Each phone keeps a copy of the list and the past tables, so they are still here next week.
      </p>

      <MeshButton type="button" variant="danger" size="sm" onClick={clearHistory}>
        Clear pairing history
      </MeshButton>
    </section>
  );
}
