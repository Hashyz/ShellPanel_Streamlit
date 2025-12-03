import ServerCard from "../ServerCard";

export default function ServerCardExample() {
  return (
    <div className="p-4 space-y-4 max-w-sm">
      <ServerCard
        id="1"
        name="Production Server"
        host="192.168.1.100"
        port={22}
        username="admin"
        status="connected"
        lastActive="2 minutes ago"
        onConnect={(id) => console.log("Connect:", id)}
        onEdit={(id) => console.log("Edit:", id)}
        onDelete={(id) => console.log("Delete:", id)}
      />
      <ServerCard
        id="2"
        name="Dev Server"
        host="dev.example.com"
        port={2222}
        username="developer"
        status="disconnected"
        lastActive="1 hour ago"
        onConnect={(id) => console.log("Connect:", id)}
        onEdit={(id) => console.log("Edit:", id)}
        onDelete={(id) => console.log("Delete:", id)}
      />
      <ServerCard
        id="3"
        name="Staging"
        host="10.0.0.5"
        port={22}
        username="root"
        status="connecting"
        onConnect={(id) => console.log("Connect:", id)}
        onEdit={(id) => console.log("Edit:", id)}
        onDelete={(id) => console.log("Delete:", id)}
      />
    </div>
  );
}
