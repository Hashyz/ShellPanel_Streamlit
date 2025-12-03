import { useState } from "react";
import TerminalPanel, { TerminalOutput } from "../TerminalPanel";

export default function TerminalPanelExample() {
  const [outputs, setOutputs] = useState<TerminalOutput[]>([
    {
      id: "1",
      command: "ls -la",
      output: `total 48
drwxr-xr-x  12 user  staff   384 Oct 31 10:23 .
drwxr-xr-x   6 user  staff   192 Oct 30 15:42 ..
-rw-r--r--   1 user  staff  1024 Oct 31 09:15 server.log`,
      timestamp: new Date(Date.now() - 300000),
      success: true,
    },
    {
      id: "2",
      command: "whoami",
      output: "admin",
      timestamp: new Date(Date.now() - 120000),
      success: true,
    },
  ]);

  const handleExecute = (command: string) => {
    const newOutput: TerminalOutput = {
      id: Date.now().toString(),
      command,
      output: `Executed: ${command}\nCommand output would appear here...`,
      timestamp: new Date(),
      success: true,
    };
    setOutputs([...outputs, newOutput]);
  };

  const handleClear = () => {
    setOutputs([]);
  };

  return (
    <div className="h-[600px] p-4">
      <TerminalPanel
        serverId="prod-1"
        serverName="Production Server"
        outputs={outputs}
        onExecute={handleExecute}
        onClear={handleClear}
      />
    </div>
  );
}
