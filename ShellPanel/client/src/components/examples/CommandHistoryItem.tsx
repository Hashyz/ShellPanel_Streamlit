import CommandHistoryItem from "../CommandHistoryItem";

export default function CommandHistoryItemExample() {
  return (
    <div className="max-w-md border rounded-md">
      <CommandHistoryItem
        id="1"
        command="ls -la /var/www"
        timestamp={new Date(Date.now() - 300000)}
        success={true}
        output="total 48\ndrwxr-xr-x  12 user  staff   384 Oct 31 10:23 ."
        onExecute={(cmd) => console.log("Execute:", cmd)}
      />
      <CommandHistoryItem
        id="2"
        command="systemctl restart nginx"
        timestamp={new Date(Date.now() - 120000)}
        success={true}
        onExecute={(cmd) => console.log("Execute:", cmd)}
      />
      <CommandHistoryItem
        id="3"
        command="rm -rf /important/data"
        timestamp={new Date(Date.now() - 60000)}
        success={false}
        output="Permission denied"
        onExecute={(cmd) => console.log("Execute:", cmd)}
      />
    </div>
  );
}
