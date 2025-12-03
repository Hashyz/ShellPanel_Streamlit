import ScreenSessionCard from "../ScreenSessionCard";

export default function ScreenSessionCardExample() {
  return (
    <div className="p-4 space-y-3 max-w-md">
      <ScreenSessionCard
        id="1"
        name="web-server"
        pid={12345}
        status="running"
        uptime="2h 34m"
        command="npm run dev"
        onAttach={(id) => console.log("Attach:", id)}
        onDetach={(id) => console.log("Detach:", id)}
        onKill={(id) => console.log("Kill:", id)}
      />
      <ScreenSessionCard
        id="2"
        name="database-backup"
        pid={12346}
        status="attached"
        uptime="45m"
        command="/usr/local/bin/backup.sh"
        onAttach={(id) => console.log("Attach:", id)}
        onDetach={(id) => console.log("Detach:", id)}
        onKill={(id) => console.log("Kill:", id)}
      />
      <ScreenSessionCard
        id="3"
        name="monitoring"
        pid={12347}
        status="detached"
        uptime="5h 12m"
        onAttach={(id) => console.log("Attach:", id)}
        onDetach={(id) => console.log("Detach:", id)}
        onKill={(id) => console.log("Kill:", id)}
      />
    </div>
  );
}
