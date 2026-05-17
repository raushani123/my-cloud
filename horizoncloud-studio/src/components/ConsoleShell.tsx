import React, { useState, useEffect, useRef } from "react";
import { CloudNode } from "../types";
import { Terminal as TerminalIcon, Search, Database, Play, Code } from "lucide-react";

interface ConsoleShellProps {
  selectedNode: CloudNode | null;
  onTriggerStressTest: (nodeId: string, durationSec: number) => void;
  logs: Array<{ level: string; message: string }>;
}

export const ConsoleShell: React.FC<ConsoleShellProps> = ({
  selectedNode,
  onTriggerStressTest,
  logs,
}) => {
  const [terminalInput, setTerminalInput] = useState("");
  const [terminalHistory, setTerminalHistory] = useState<string[]>([
    "HorizonCloud Enterprise Console Shell client v2.4",
    'Type "help" to view available diagnostic tools and Linux commands.',
    "",
  ]);
  const [dbQueryInput, setDbQueryInput] = useState("");
  const [dbQueryResults, setDbQueryResults] = useState<string>("Run SQL or NoSQL statements to inspect tables/documents.");

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [terminalHistory]);

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalInput.trim()) return;

    const cmd = terminalInput.trim().toLowerCase();
    const cmdArgs = cmd.split(" ");
    const prevInputLine = `sandbox@horizon-cloud:~# ${terminalInput}`;

    let response: string[] = [];

    if (cmd === "clear") {
      setTerminalHistory([]);
      setTerminalInput("");
      return;
    }

    if (!selectedNode) {
      response = ["Error: Select a VM or Kubernetes node in the workspace to SSH into it."];
    } else if (selectedNode.type !== "vm" && selectedNode.type !== "k8s" && selectedNode.type !== "function") {
      response = [`Error: SSH not supported on managed asset type "${selectedNode.type}". Select a VM or Cluster.`];
    } else {
      // Diagnostic Unix commands
      switch (cmdArgs[0]) {
        case "help":
          response = [
            "Available Unix Diagnostic tools:",
            "  help                          Show this support instruction menu",
            "  clear                         Clear the terminal window console",
            "  env                           Print active session environment strings",
            "  uname -a                      Show kernel system architecture detail",
            "  df -h                         Inspect active mounted disk partitions",
            "  docker ps                     Inspect running container configurations",
            "  stress-test                   Boost CPU load (trigger horizontal autoscale)",
            "  ping <destination>            Ping target virtual network resource",
            "  linux-bench                   Audit server kernel security hardening parameters",
          ];
          break;
        case "env":
          response = [
            `CLOUD_PROVIDER=${selectedNode.provider.toUpperCase()}`,
            `INSTANCE_NAME=${selectedNode.name.replace(/\s+/g, "_")}`,
            `INTERNAL_IP=10.120.4.${Math.floor(Math.random() * 254) + 1}`,
            `VCPU_CORES=${selectedNode.specs.vcpu}`,
            `TOTAL_RAM_GB=${selectedNode.specs.ram}GB`,
            "NODE_ENV=production",
            "PORT=3000",
          ];
          break;
        case "uname":
          response = [
            `Linux horizon-node-${selectedNode.id} 6.1.0-8-amd64 #1 SMP Debian 6.1.76-1 x86_64 GNU/Linux`,
          ];
          break;
        case "df":
          response = [
            "Filesystem      Size  Used Avail Use% Mounted on",
            "udev            7.9G     0  7.9G   0% /dev",
            "tmpfs           1.6G  1.2M  1.6G   1% /run",
            `/dev/xvda1       ${selectedNode.specs.storageGb || 40}G  12.4G   25G  34% /`,
            "tmpfs           7.9G  8.0K  7.9G   1% /dev/shm",
          ];
          break;
        case "docker":
          if (cmdArgs[1] === "ps") {
            response = [
              "CONTAINER ID   IMAGE                 COMMAND                  CREATED         STATUS         PORTS                    NAMES",
              "ea492ebef2a3   node:18-alpine        \"node server.js\"         2 hours ago     Up 2 hours     0.0.0.0:3000->3000/tcp   web-service",
              "fbc2a188be20   redis:7-alpine        \"docker-entrypoint.s…\"   2 hours ago     Up 2 hours     6379/tcp                 redis-cache",
              "ab119df99e01   datadog/agent:latest  \"/init\"                  3 hours ago     Up 3 hours     8125/udp, 8126/tcp       monitoring-agent",
            ];
          } else {
            response = ["Error: Unsupported command. Try 'docker ps'."];
          }
          break;
        case "ping":
          const dest = cmdArgs[1] || "google.com";
          response = [
            `PING ${dest} (172.217.14.78) 56(84) bytes of data.`,
            `64 bytes from ${dest}: icmp_seq=1 ttl=118 time=8.45 ms`,
            `64 bytes from ${dest}: icmp_seq=2 ttl=118 time=7.11 ms`,
            `64 bytes from ${dest}: icmp_seq=3 ttl=118 time=9.24 ms`,
            `--- ${dest} ping statistics ---`,
            "3 packets transmitted, 3 received, 0% packet loss, time 2003ms",
            "rtt min/avg/max/mdev = 7.11/8.26/9.24/0.88 ms",
          ];
          break;
        case "linux-bench":
          response = [
            "[INFO] Starting Horizon Bench v1.4 Security Audit Checklist...",
            " [PASS] 1.1.1  Ensure mounting of cramfs is disabled",
            " [PASS] 1.4.1  Ensure bootloader permissions are robust",
            " [WARN] 2.1.4  Ensure DNS Server daemon is disabled (bind9 detected)",
            " [FAIL] 3.2.1  Ensure firewall configuration is complete (UFW inactive!)",
            " [PASS] 4.1.2  Ensure auditd logging daemon handles rotatings cleanly",
            "============================================================",
            "Bench audit summary: 4 Passed, 1 Warning, 1 Failed. Firewall checks failed.",
          ];
          break;
        case "stress-test":
          onTriggerStressTest(selectedNode.id, 15);
          response = [
            `[ALERT] Spawning multiprocessing stress workers on core vCPUs x${selectedNode.specs.vcpu}...`,
            "Running high CPU cycles to simulate massive scale out alerts...",
            "Autoscale scaling engine alerted. Watch replica count spike in real-time!",
          ];
          break;
        default:
          response = [
            `bash: command not found: ${cmdArgs[0]}`,
            'Type "help" to view full diagnostic suite.',
          ];
      }
    }

    setTerminalHistory((prev) => [...prev, prevInputLine, ...response, ""]);
    setTerminalInput("");
  };

  const handleDbQuerySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dbQueryInput.trim()) return;

    const query = dbQueryInput.trim().toLowerCase();
    let result = "";

    if (!selectedNode) {
      result = "Error: Please select a Relational DB or NoSQL DB in the canvas to run queries on.";
    } else if (selectedNode.type !== "db_sql" && selectedNode.type !== "db_nosql" && selectedNode.type !== "redis") {
      result = `Error: Node "${selectedNode.name}" does not support database index operations. Select SQL or NoSQL database.`;
    } else {
      const isSql = selectedNode.type === "db_sql";
      const isNosql = selectedNode.type === "db_nosql";

      if (isSql) {
        if (query.includes("select")) {
          result = `+----+----------------------+---------------+---------------------+
| id | user_email           | plan_status   | last_login_time     |
+----+----------------------+---------------+---------------------+
| 1  | admin@enterprise.com | Enterprise    | 2026-05-17 12:45:00 |
| 2  | developer@dev.io     | Core          | 2026-05-17 14:12:11 |
| 3  | guest_tester@cloud.it| Trial         | 2026-05-17 16:01:44 |
+----+----------------------+---------------+---------------------+
(3 rows returned successfully from primary database. Latency: 12ms)`;
        } else if (query.includes("insert") || query.includes("update") || query.includes("delete")) {
          result = `Query OK, 1 row affected (18ms). Relational WAL logs flushed.`;
        } else {
          result = `SQL Error: Syntax error or unknown query command near "${query.split(" ")[0]}". Try running:
"SELECT * FROM users;" or "INSERT INTO logs VALUES (1, 'App scaled out');"`;
        }
      } else if (isNosql) {
        if (query.includes("find") || query.includes("get")) {
          result = `[
  {
    "_id": "644da81b3ce9ff1004128bef",
    "name": "Metadata Asset Engine",
    "metadata": { "size_mb": 880, "mime_type": "image/webp" },
    "created_at": "2026-05-17T11:21:00Z"
  },
  {
    "_id": "644da81b3ce9ff1004128c00",
    "name": "Audit Security Log Core",
    "metadata": { "level": "warning", "code": 403 },
    "created_at": "2026-05-17T15:01:23Z"
  }
]
(2 JSON documents compiled from collection. Latency: 6ms)`;
        } else {
          result = `NoSQL Schema Error: Collection command near "${query.split(" ")[0]}". Try running:
"db.collection.find({})" or "db.users.insertOne({ name: 'Taylor' })"`;
        }
      } else {
        // Redis Cache
        if (query.startsWith("get") || query.startsWith("hget")) {
          result = `"{\\"cached_response\\": \\"success\\", \\"version\\": \\"1.0\\"}"`;
        } else if (query.startsWith("set") || query.startsWith("hset")) {
          result = "OK (Key indexed efficiently in cluster cache RAM. TTL: 3600s)";
        } else {
          result = `Redis Protocol Error: Unsupported action. Try "GET user:session:1" or "SET query:cache 'results'"`;
        }
      }
    }

    setDbQueryResults(result);
    setDbQueryInput("");
  };

  return (
    <div className="flex flex-col h-full bg-[#111216] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* Console Tab / Controls */}
      <div className="flex items-center justify-between p-4 bg-[#16181e] border-b border-gray-800">
        <div className="flex items-center gap-2">
          <TerminalIcon size={16} className="text-gray-400" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-gray-300">
            Node Diagnostic & Database Shell
          </span>
        </div>
        {selectedNode && (
          <span className="text-[10px] font-mono bg-[#242933] px-2.5 py-1 rounded text-blue-400 border border-blue-900/30">
            SSH Session: {selectedNode.name}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 flex-1 min-h-[300px] divide-y lg:divide-y-0 lg:divide-x divide-gray-800">
        {/* Linux SSH Terminal */}
        <div className="flex flex-col h-full bg-[#0a0a0d] p-4 text-xs font-mono text-gray-300">
          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-gray-900 text-gray-500">
            <span>Terminal SSH Client</span>
            <span>sandbox@horizon</span>
          </div>

          {/* Interactive lines log screen section */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto pr-2 space-y-1 select-text scrollbar-thin">
            {terminalHistory.map((line, idx) => (
              <div key={idx} className="whitespace-pre-wrap leading-relaxed">
                {line.startsWith("sandbox@horizon-cloud") ? (
                  <span className="text-green-400">{line}</span>
                ) : line.startsWith("Error:") ? (
                  <span className="text-red-400">{line}</span>
                ) : line.startsWith("[ALERT]") || line.startsWith("[INFO]") ? (
                  <span className="text-amber-400">{line}</span>
                ) : (
                  line
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleTerminalSubmit} className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-900">
            <span className="text-green-500 animate-pulse font-bold">~#</span>
            <input
              type="text"
              value={terminalInput}
              onChange={(e) => setTerminalInput(e.target.value)}
              placeholder={
                selectedNode && ["vm", "k8s", "function"].includes(selectedNode.type)
                  ? "Type diagnostic commands (e.g. stress-test, uname, df, df -h, env, ping)..."
                  : "Select a VM / Cluster node to trigger SSH console..."
              }
              className="flex-1 bg-transparent text-white focus:outline-none placeholder-gray-600 font-mono text-xs"
            />
          </form>
        </div>

        {/* Database Query Sandbox Console */}
        <div className="flex flex-col h-full bg-[#0a0a0d] p-4 text-xs font-mono text-gray-300">
          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-gray-900 text-gray-500">
            <span className="flex items-center gap-1.5">
              <Database size={13} />
              Database Query Console
            </span>
            <span>SQL / Document Raw Shell</span>
          </div>

          {/* Query Results pane */}
          <div className="flex-1 bg-black/40 border border-gray-900 rounded p-3 overflow-y-auto mb-3 whitespace-pre text-gray-400 leading-relaxed font-mono select-text scrollbar-thin">
            {dbQueryResults}
          </div>

          <form onSubmit={handleDbQuerySubmit} className="flex items-center gap-2 border-t border-gray-900 pt-2">
            <Code size={14} className="text-emerald-500 shrink-0" />
            <input
              type="text"
              value={dbQueryInput}
              onChange={(e) => setDbQueryInput(e.target.value)}
              placeholder={
                selectedNode?.type === "db_sql"
                  ? "Run SQL query (e.g., SELECT * FROM users;)"
                  : selectedNode?.type === "db_nosql"
                  ? "Run Document query (e.g., db.users.find({}))"
                  : selectedNode?.type === "redis"
                  ? "Run Cache command (e.g., GET key)"
                  : "Select a DB node in canvas to run SQL query commands..."
              }
              className="flex-1 bg-transparent text-white focus:outline-none placeholder-gray-600 text-xs font-mono"
            />
            <button
              type="submit"
              className="px-3 py-1 bg-emerald-950/40 text-emerald-400 border border-emerald-900/50 rounded flex items-center gap-1 hover:bg-emerald-900/30 text-[10px] font-bold uppercase tracking-wider transition"
            >
              <Play size={10} />
              Run
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
