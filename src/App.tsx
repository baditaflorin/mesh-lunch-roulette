import { useEffect, useState } from "react";
import { MeshShell, initialMeshRoomId } from "@baditaflorin/mesh-common";
import { Lunch } from "./features/lunch/Lunch";
import { SettingsExtras } from "./features/settings/SettingsExtras";
import { appConfig } from "./shared/config";

const STORAGE = {
  room: `${appConfig.storagePrefix}:room`,
  myName: `${appConfig.storagePrefix}:myName`,
};

function readString(key: string, fallback: string): string {
  return localStorage.getItem(key) ?? fallback;
}

export function App() {
  const [roomId, setRoomId] = useState(() => initialMeshRoomId(appConfig));
  const [myName, setMyName] = useState(() => readString(STORAGE.myName, ""));

  useEffect(() => {
    localStorage.setItem(STORAGE.room, roomId);
  }, [roomId]);
  useEffect(() => {
    localStorage.setItem(STORAGE.myName, myName);
  }, [myName]);

  return (
    <MeshShell
      config={appConfig}
      roomId={roomId}
      onRoomChange={setRoomId}
      settingsExtras={<SettingsExtras myName={myName} onMyNameChange={setMyName} />}
    >
      <Lunch roomId={roomId} myName={myName} />
    </MeshShell>
  );
}
