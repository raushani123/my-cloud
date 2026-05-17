import React, { useState, useEffect, useRef } from "react";
import { CloudNode, CloudLink, LogEntry, AuditResult, Provider, NodeType } from "./types";
import { TopologyCanvas } from "./components/TopologyCanvas";
import { ConsoleShell } from "./components/ConsoleShell";
import { CostChart } from "./components/CostChart";
import { PRESET_TOPOLOGIES } from "./utils/presets";
import { getReplicaMaxRps, calculateNodeCost } from "./utils/cloudEstimator";
import {
  Globe,
  Cpu,
  Database,
  Activity,
  Sparkles,
  Zap,
  HardDrive,
  GitFork,
  ArrowRight,
  TrendingUp,
  LineChart,
  RefreshCw,
  PlusCircle,
  AlertTriangle,
  Play,
  Pause,
  Info,
  CheckCircle2,
  Settings,
  XCircle,
  Copy,
  Check,
  Code,
} from "lucide-react";

export default function App() {
  // Simulator State
  const [activeProvider, setActiveProvider] = useState<Provider>("aws");
  const [nodes, setNodes] = useState<CloudNode[]>([]);
  const [links, setLinks] = useState<CloudLink[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Traffic Levels (Requests Per Second)
  const [trafficRate, setTrafficRate] = useState<number>(100);
  const [simulationRunning, setSimulationRunning] = useState<boolean>(true);
  const [stressActiveNodeId, setStressActiveNodeId] = useState<string | null>(null);

  // App Logs
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: "init",
      timestamp: new Date().toLocaleTimeString(),
      level: "success",
      message: "Cloud Simulator & Stress-Testing Canvas initialized. Ready for operations.",
    },
  ]);

  // AI Architect Audit States
  const [auditLoading, setAuditLoading] = useState<boolean>(false);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [showAuditPanel, setShowAuditPanel] = useState<boolean>(false);
  const [copiedTerraform, setCopiedTerraform] = useState<boolean>(false);

  // Load the initial dataset from preset HA architecture
  useEffect(() => {
    const defaultData = PRESET_TOPOLOGIES[0];
    setNodes(JSON.parse(JSON.stringify(defaultData.nodes)));
    setLinks(JSON.parse(JSON.stringify(defaultData.links)));
    setActiveProvider("aws");
  }, []);

  // Sync Provider when loading a preset with a different cloud provider
  const handleLoadPreset = (index: number) => {
    const preset = PRESET_TOPOLOGIES[index];
    setNodes(JSON.parse(JSON.stringify(preset.nodes)));
    setLinks(JSON.parse(JSON.stringify(preset.links)));
    setSelectedNodeId(null);
    setStressActiveNodeId(null);

    const firstNode = preset.nodes[0];
    if (firstNode) {
      setActiveProvider(firstNode.provider);
    }

    addLog(
      "info",
      `Loaded Preset Architecture: "${preset.name}". Recalibrating cluster states...`
    );
  };

  const addLog = (level: LogEntry["level"], message: string, nodeId?: string, name?: string) => {
    const newLog: LogEntry = {
      id: Math.random().toString(),
      timestamp: new Date().toLocaleTimeString(),
      level,
      message,
      nodeId,
      nodeName: name,
    };
    setLogs((prev) => [newLog, ...prev.slice(0, 48)]); // maintain max 50 logs of memory constraints
  };

  const triggerStressTest = (nodeId: string, durationSec: number) => {
    const targetNode = nodes.find((n) => n.id === nodeId);
    if (!targetNode) return;

    setStressActiveNodeId(nodeId);
    addLog(
      "warning",
      `[STRESS ALERT] Launching high parallel execution workers onto VM Instance: ${targetNode.name}.`
    );

    setTimeout(() => {
      setStressActiveNodeId(null);
      addLog("success", `[STRESS COMPLETED] Finished synthetic stress testing load routines on ${targetNode.name}.`);
    }, durationSec * 1000);
  };

  // Traverses connection matrices to route dynamic load values (RPS) in absolute parallel
  useEffect(() => {
    if (!simulationRunning) return;

    const interval = setInterval(() => {
      setNodes((prevNodes) => {
        // Build initial maps
        const mutableNodes = prevNodes.map((n) => ({
          ...n,
          metrics: { ...n.metrics, rps: 0 },
        }));

        // Compute Ingress Nodes (which receive base traffic)
        // Public entrances: load balancers, api gateways, or nodes with zero incoming links
        const nodeIncomingCounts: Record<string, number> = {};
        links.forEach((link) => {
          nodeIncomingCounts[link.target] = (nodeIncomingCounts[link.target] || 0) + 1;
        });

        const ingressNodes = mutableNodes.filter(
          (n) =>
            !nodeIncomingCounts[n.id] ||
            n.type === "apigw" ||
            n.type === "lb"
        );

        // Distribute root global Traffic rate evenly over identified gateways
        if (ingressNodes.length > 0) {
          const splitBaseRps = trafficRate / ingressNodes.length;
          ingressNodes.forEach((ingress) => {
            const corresponding = mutableNodes.find((n) => n.id === ingress.id);
            if (corresponding) {
              corresponding.metrics.rps = splitBaseRps;
            }
          });
        }

        // Propagate traffic levels standard 3-layer cascades (Ingress -> Web VMs -> Backend DB / Cache)
        for (let iteration = 0; iteration < 3; iteration++) {
          links.forEach((link) => {
            const src = mutableNodes.find((n) => n.id === link.source);
            const dst = mutableNodes.find((n) => n.id === link.target);

            if (src && dst && src.metrics.rps > 0) {
              // Find all out-going connections from source node to distribute load proportionally
              const outboundSiblings = links.filter((l) => l.source === src.id);
              const rpsDistributionValue = src.metrics.rps / (outboundSiblings.length || 1);

              // Accumulate target load
              dst.metrics.rps += rpsDistributionValue;
            }
          });
        }

        // Apply Stress testing inject workload
        if (stressActiveNodeId) {
          const stressed = mutableNodes.find((n) => n.id === stressActiveNodeId);
          if (stressed) {
            stressed.metrics.rps += 800; // Inject massive synthetic peak spike
          }
        }

        // Recalculate dynamic CPU/RAM consumption rates and autoscale thresholds per item
        return mutableNodes.map((node) => {
          if (node.type === "bucket") {
            return {
              ...node,
              metrics: { ...node.metrics, rps: node.metrics.rps, cpu: 0, memory: 0, status: "healthy" },
            };
          }

          const capacitySingleReplica = getReplicaMaxRps(node.type);
          const totalResourceCapacity = node.metrics.instances * capacitySingleReplica;

          // Compute utilization %
          const utilization = totalResourceCapacity > 0 ? node.metrics.rps / totalResourceCapacity : 0;

          // Smoothed CPU scaling simulation
          const baseCpu = 4;
          const targetCpu = Math.min(100, Math.round(baseCpu + utilization * 95 + (Math.random() - 0.5) * 5));
          const nextCpu = Math.max(1, Math.round(node.metrics.cpu * 0.7 + targetCpu * 0.3));

          // Smoothed Memory simulation
          const targetMem = Math.min(99, Math.round(15 + utilization * 70 + (Math.random() - 0.5) * 3));
          const nextMem = Math.max(5, Math.round(node.metrics.memory * 0.85 + targetMem * 0.15));

          // Latency performance calculation
          const baselineLatency =
            node.type === "ai_gateway" ? 250 : node.type === "db_sql" ? 18 : node.type === "lb" ? 2 : 10;
          let latencyPenalty = 0;
          if (utilization > 0.8) {
            // Quadratic performance degradation at network choke limits
            latencyPenalty = Math.pow(utilization - 0.75, 2) * 2200;
          }
          const nextLatency = Math.round(baselineLatency + latencyPenalty);

          // Work out autoscaling replica expansion
          let nextInstances = node.metrics.instances;
          if (node.specs.autoscaleEnabled) {
            if (nextCpu > node.specs.scaleCpuThreshold && nextInstances < node.specs.maxInstances) {
              nextInstances += 1;
              // Log dynamic callback alert
              setTimeout(() => {
                addLog(
                  "warning",
                  `[AUTOSCALER ALERT] ${node.name} workload exceeded threshold (${node.specs.scaleCpuThreshold}% CPU). Up-scaling instance pool x${nextInstances}.`,
                  node.id,
                  node.name
                );
              }, 100);
            } else if (nextCpu < 30 && nextInstances > node.specs.minInstances && Math.random() < 0.2) {
              // Graceful scale-down (reduced check rate to avoid flickering)
              nextInstances -= 1;
              setTimeout(() => {
                addLog(
                  "info",
                  `[AUTOSCALER DOWN] Workload stabilized on ${node.name}. Scaling down instances pool to x${nextInstances}.`,
                  node.id,
                  node.name
                );
              }, 100);
            }
          }

          // Evaluate operational health states
          let nextStatus: "idle" | "healthy" | "overloaded" | "throttled" | "offline" = "healthy";
          if (node.metrics.rps === 0) {
            nextStatus = "idle";
          } else if (utilization > 1.05) {
            nextStatus = "overloaded";
            if (Math.random() < 0.2) {
              setTimeout(() => {
                addLog(
                  "error",
                  `[OVERLOAD INCIDENT] ${node.name} hit 100% capacity limit! Packets dropping or returning HTTP 503 Service Unavailable.`,
                  node.id,
                  node.name
                );
              }, 100);
            }
          }

          return {
            ...node,
            metrics: {
              ...node.metrics,
              cpu: nextCpu,
              memory: nextMem,
              instances: nextInstances,
              rps: node.metrics.rps,
              latencyMs: nextLatency,
              status: nextStatus,
            },
          };
        });
      });
    }, 1200);

    return () => clearInterval(interval);
  }, [links, trafficRate, simulationRunning, stressActiveNodeId]);

  // Invoke Gemini-powered Cloud Audit Review report
  const handleTriggerAIAudit = async () => {
    setAuditLoading(true);
    setAuditResult(null);
    setShowAuditPanel(true);

    try {
      const response = await fetch("/api/architect/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodes, links, activeProvider }),
      });

      if (!response.ok) {
        throw new Error("Failure calling Cloud Review endpoint.");
      }

      const result = await response.json();
      setAuditResult(result);
      addLog("success", "[AI AUDIT] Managed architecture review successfully completed by Google Gemini Cloud Architect.");
    } catch (error: any) {
      console.error(error);
      addLog("error", `[AI AUDIT ERROR] Failed to run automated diagnostics review: ${error.message || error}`);
    } finally {
      setAuditLoading(false);
    }
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  // Handle tuner changes
  const updateSelectedNodeSpecs = (field: string, val: any) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === selectedNodeId) {
          return {
            ...n,
            specs: { ...n.specs, [field]: val },
          };
        }
        return n;
      })
    );
  };

  const handleCopyTerraform = () => {
    if (!auditResult) return;
    navigator.clipboard.writeText(auditResult.terraform);
    setCopiedTerraform(true);
    setTimeout(() => setCopiedTerraform(false), 2000);
  };

  let systemLatencyAverage = 0;
  const activeRoutingNodes = nodes.filter((n) => n.metrics.rps > 0 && n.type !== "bucket");
  if (activeRoutingNodes.length > 0) {
    systemLatencyAverage = activeRoutingNodes.reduce((sum, n) => sum + n.metrics.latencyMs, 0) / activeRoutingNodes.length;
  }

  return (
    <div className="flex h-screen w-screen bg-[#090a0c] text-white font-sans overflow-hidden">
      {/* Dynamic Content Columns */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Navigation / Header Branding Control Center */}
        <header className="flex h-16 items-center justify-between px-6 bg-[#111216] border-b border-gray-800 shrink-0 z-20">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-600 shadow-md shadow-blue-900/40">
              <Globe className="text-white animate-spin-slow" size={18} />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight uppercase">HorizonCloud Studio</h1>
              <p className="text-[10px] text-gray-400 font-mono">Infrastructure Simulator & Stress Canvas</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Cloud Provider Select Tab */}
            <div className="flex items-center gap-1 bg-black/40 border border-gray-800 p-1 rounded-full text-xs font-mono font-bold">
              {(["aws", "gcp", "azure"] as const).map((prov) => (
                <button
                  key={prov}
                  onClick={() => {
                    setActiveProvider(prov);
                    setNodes((prev) => prev.map((n) => ({ ...n, provider: prov })));
                    addLog("info", `Cloud computing workspace provider shifted to ${prov.toUpperCase()}`);
                  }}
                  className={`px-3 py-1 rounded-full uppercase tracking-wider transition-all ${
                    activeProvider === prov ? "bg-blue-600 text-white" : "text-gray-500 hover:text-gray-300"
                  }`}
                >
                  {prov}
                </button>
              ))}
            </div>

            {/* Run AI Auditor button */}
            <button
              onClick={handleTriggerAIAudit}
              className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 text-xs font-semibold rounded-full shadow-lg hover:shadow-indigo-500/20 active:scale-95 transition"
            >
              <Sparkles size={14} className="animate-pulse" />
              Automated Gemini Audit
            </button>
          </div>
        </header>

        {/* Global Control Bar & Sliders */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 p-4 bg-[#14161d] border-b border-gray-800/60 shrink-0">
          <div className="flex flex-wrap items-center gap-4">
            {/* Quick Architecture Presets */}
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono uppercase text-gray-500 pr-1.5 font-bold">Topology Templates:</span>
              {PRESET_TOPOLOGIES.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => handleLoadPreset(idx)}
                  className="px-2.5 py-1 text-[11px] font-medium rounded bg-[#1e212a] hover:bg-[#2e3344] text-gray-300 transition"
                >
                  {p.name.replace("Standard ", "")}
                </button>
              ))}
            </div>
          </div>

          {/* Traffic intensity controller */}
          <div className="flex items-center gap-4 bg-black/30 px-4 py-2 rounded-xl border border-gray-800/40">
            <span className="text-[10px] font-mono uppercase text-gray-400 font-bold shrink-0">
              Input Load Generators:
            </span>
            <input
              type="range"
              min="0"
              max="2000"
              step="50"
              value={trafficRate}
              onChange={(e) => {
                setTrafficRate(Number(e.target.value));
                if (Number(e.target.value) > 1200) {
                  addLog("warning", `Global load generation dial set to HIGH capacity (${e.target.value} req/sec).`);
                }
              }}
              className="w-32 md:w-44 accent-blue-500 h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
            />
            <span className="text-xs font-mono font-bold text-blue-400 w-16 text-right shrink-0">
              {trafficRate} RPS
            </span>

            <button
              onClick={() => setSimulationRunning(!simulationRunning)}
              className={`p-1.5 rounded-lg border transition ${
                simulationRunning
                  ? "bg-emerald-950/20 text-emerald-400 border-emerald-900/40 hover:bg-emerald-900/20"
                  : "bg-red-950/20 text-red-400 border-red-900/40 hover:bg-red-900/20"
              }`}
              title={simulationRunning ? "Pause Simulation Engine" : "Resume Simulation Engine"}
            >
              {simulationRunning ? <Pause size={13} /> : <Play size={13} />}
            </button>
          </div>
        </div>

        {/* Dashboard Panels Grid Workspace */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main Workspace Workspace Area */}
          <div className="flex-1 flex flex-col p-4 gap-4 overflow-y-auto min-w-[320px]">
            {/* Top Row: System Canvas and Estimator */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 min-h-[460px] flex-1">
              <div className="xl:col-span-2 h-full min-h-[400px]">
                <TopologyCanvas
                  nodes={nodes}
                  links={links}
                  setNodes={setNodes}
                  setLinks={setLinks}
                  selectedNodeId={selectedNodeId}
                  setSelectedNodeId={setSelectedNodeId}
                  activeProvider={activeProvider}
                  trafficRate={trafficRate}
                />
              </div>
              <div className="h-full">
                <CostChart nodes={nodes} />
              </div>
            </div>

            {/* Bottom Row: Terminals and Logs */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 h-[350px] shrink-0">
              <div className="xl:col-span-2 h-full">
                <ConsoleShell
                  selectedNode={selectedNode}
                  onTriggerStressTest={triggerStressTest}
                  logs={logs}
                />
              </div>

              {/* Simulation Operation Incident Logs */}
              <div className="flex flex-col bg-[#111216] border border-gray-800 rounded-2xl p-4 overflow-hidden shadow-2xl">
                <div className="flex items-center justify-between border-b border-gray-800 pb-2 mb-3 shrink-0">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-gray-400">
                    Simulator Operations Console Logs
                  </span>
                  <button
                    onClick={() => setLogs([])}
                    className="text-[10px] font-mono text-gray-500 hover:text-gray-300 transition"
                  >
                    Clear App Logs
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-[11px] font-mono leading-relaxed scrollbar-thin">
                  {logs.length === 0 ? (
                    <div className="text-center text-gray-600 py-8">No events currently routed in simulator context.</div>
                  ) : (
                    logs.map((log) => {
                      let colorClass = "text-gray-400";
                      let indicatorDot = "bg-gray-600";
                      if (log.level === "success") {
                        colorClass = "text-emerald-400";
                        indicatorDot = "bg-emerald-500";
                      } else if (log.level === "warning") {
                        colorClass = "text-amber-400";
                        indicatorDot = "bg-amber-500";
                      } else if (log.level === "error") {
                        colorClass = "text-red-400 font-bold";
                        indicatorDot = "bg-red-500 animate-ping";
                      }
                      return (
                        <div key={log.id} className="flex gap-2.5 items-start bg-[#0d0e12] p-2 rounded border border-gray-900">
                          <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${indicatorDot}`} />
                          <div className="flex-1 min-w-0">
                            <span className="text-gray-600 block text-[9px] mb-0.5">{log.timestamp}</span>
                            <span className={colorClass}>{log.message}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Structural Tuner Sidebar (Select Node to Edit parameters) */}
      {selectedNode && (
        <aside className="w-[340px] border-l border-gray-800 bg-[#111216]/95 flex flex-col h-full shrink-0 z-30 shadow-2xl overflow-y-auto">
          <div className="p-5 border-b border-gray-800 flex items-center justify-between bg-[#16181e]">
            <div className="flex items-center gap-2">
              <Settings size={15} className="text-blue-400 animate-spin-slow" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-300">Resource Speciic Tuner</h4>
            </div>
            <button
              onClick={() => setSelectedNodeId(null)}
              className="text-xs text-gray-500 hover:text-gray-300 hover:bg-gray-800/40 px-2 py-1 rounded"
            >
              Close [X]
            </button>
          </div>

          <div className="p-5 space-y-5">
            {/* Header info name */}
            <div>
              <label className="text-[10px] uppercase font-mono text-gray-500 font-bold">Node Identity Name</label>
              <input
                type="text"
                value={selectedNode.name}
                onChange={(e) => {
                  setNodes((nodes) =>
                    nodes.map((n) => (n.id === selectedNodeId ? { ...n, name: e.target.value } : n))
                  );
                }}
                className="w-full bg-[#1c1f26] border border-gray-800 rounded px-3 py-1.5 text-xs text-white mt-1 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Compute specifications */}
            {selectedNode.type !== "bucket" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] uppercase font-mono text-gray-400">vCPU Allocations</label>
                    <select
                      value={selectedNode.specs.vcpu}
                      onChange={(e) => updateSelectedNodeSpecs("vcpu", Number(e.target.value))}
                      className="w-full bg-[#1c1f26] border border-gray-800 rounded px-2.5 py-1.5 text-xs font-mono mt-1 text-white focus:outline-none"
                    >
                      {[1, 2, 4, 8, 16, 32].map((v) => (
                        <option key={v} value={v}>
                          {v} Cores
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-mono text-gray-400">RAM Allocation</label>
                    <select
                      value={selectedNode.specs.ram}
                      onChange={(e) => updateSelectedNodeSpecs("ram", Number(e.target.value))}
                      className="w-full bg-[#1c1f26] border border-gray-800 rounded px-2.5 py-1.5 text-xs font-mono mt-1 text-white focus:outline-none"
                    >
                      {[1, 2, 4, 8, 16, 32, 64].map((v) => (
                        <option key={v} value={v}>
                          {v} GB RAM
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Database Engine Configurations */}
                {["db_sql", "db_nosql"].includes(selectedNode.type) && (
                  <div>
                    <label className="text-[10px] uppercase font-mono text-gray-400">Database Engine</label>
                    <input
                      type="text"
                      value={selectedNode.specs.engine || "Default Engine"}
                      onChange={(e) => updateSelectedNodeSpecs("engine", e.target.value)}
                      className="w-full bg-[#1c1f26] border border-gray-800 rounded px-3 py-1.5 text-xs text-white font-mono mt-1 focus:outline-none"
                    />
                  </div>
                )}

                {/* Storage GB Allocations */}
                {selectedNode.specs.storageGb !== undefined && (
                  <div>
                    <label className="text-[10px] uppercase font-mono text-gray-400">Node Storage Volume Size</label>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="range"
                        min="20"
                        max="2000"
                        step="50"
                        value={selectedNode.specs.storageGb}
                        onChange={(e) => updateSelectedNodeSpecs("storageGb", Number(e.target.value))}
                        className="flex-1 accent-emerald-500 h-1"
                      />
                      <span className="text-xs font-mono font-bold text-emerald-400 w-16 shrink-0 text-right">
                        {selectedNode.specs.storageGb} GB
                      </span>
                    </div>
                  </div>
                )}

                {/* Autoscaling Configurations */}
                <div className="bg-[#171a21] border border-gray-800/80 p-3.5 rounded-xl">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-900">
                    <span className="text-xs font-semibold text-gray-300">Autoscaling Settings</span>
                    <input
                      type="checkbox"
                      checked={selectedNode.specs.autoscaleEnabled}
                      onChange={(e) => updateSelectedNodeSpecs("autoscaleEnabled", e.target.checked)}
                      className="w-4 h-4 accent-blue-500 cursor-pointer"
                    />
                  </div>

                  {selectedNode.specs.autoscaleEnabled ? (
                    <div className="space-y-3 pt-1 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[9px] uppercase font-mono text-gray-400">Min Capacity</label>
                          <input
                            type="number"
                            min="1"
                            max="8"
                            value={selectedNode.specs.minInstances}
                            onChange={(e) => updateSelectedNodeSpecs("minInstances", Math.max(1, Number(e.target.value)))}
                            className="w-full bg-[#111216] border border-gray-800 rounded px-2 py-1 text-xs font-mono mt-0.5 text-white"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] uppercase font-mono text-gray-400">Max Capacity</label>
                          <input
                            type="number"
                            min="2"
                            max="50"
                            value={selectedNode.specs.maxInstances}
                            onChange={(e) => updateSelectedNodeSpecs("maxInstances", Math.max(2, Number(e.target.value)))}
                            className="w-full bg-[#111216] border border-gray-800 rounded px-2 py-1 text-xs font-mono mt-0.5 text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] uppercase font-mono text-gray-400">Scale CPU Threshold</label>
                        <div className="flex items-center gap-2 mt-1">
                          <input
                            type="range"
                            min="40"
                            max="90"
                            step="5"
                            value={selectedNode.specs.scaleCpuThreshold}
                            onChange={(e) => updateSelectedNodeSpecs("scaleCpuThreshold", Number(e.target.value))}
                            className="flex-1 accent-amber-500 h-1"
                          />
                          <span className="text-xs font-mono text-amber-400 font-bold shrink-0">{selectedNode.specs.scaleCpuThreshold}%</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-gray-500 font-mono italic">
                      Vertical scaling active. Node sizes are fixed. Change allocations to resize.
                    </p>
                  )}
                </div>
              </>
            )}

            {/* Storage configuration (if bucket) */}
            {selectedNode.type === "bucket" && (
              <div>
                <label className="text-[10px] uppercase font-mono text-gray-400">Persistent Disk space size</label>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="range"
                    min="50"
                    max="10000"
                    step="100"
                    value={selectedNode.specs.storageGb || 500}
                    onChange={(e) => updateSelectedNodeSpecs("storageGb", Number(e.target.value))}
                    className="flex-1 accent-indigo-500 h-1"
                  />
                  <span className="text-xs font-mono font-bold text-indigo-400 w-20 text-right shrink-0">
                    {selectedNode.specs.storageGb || 500} GB
                  </span>
                </div>
              </div>
            )}

            {/* Baseline Costs */}
            <div className="border-t border-gray-800 pt-4 font-mono text-xs text-gray-400">
              <span className="text-[10px] uppercase text-gray-500 font-bold">Consumptions:</span>
              <div className="flex justify-between mt-2.5">
                <span>Hourly:</span>
                <span className="text-emerald-400 font-bold">${calculateNodeCost(selectedNode).hourly.toFixed(4)}/hr</span>
              </div>
              <div className="flex justify-between mt-1">
                <span>Est Monthly:</span>
                <span className="text-blue-400 font-bold">${calculateNodeCost(selectedNode).monthly.toFixed(2)}/mo</span>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Floating Gemini AI Cloud Architect Review Modal */}
      {showAuditPanel && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-[#111216] border border-indigo-900 rounded-3xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-[scaleUp_0.3s_ease]">
            {/* Modal Header */}
            <div className="p-6 bg-[#16181e] border-b border-gray-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600 shadow animate-pulse">
                  <Sparkles size={16} className="text-white" />
                </div>
                <div>
                  <h4 className="text-sm font-bold tracking-tight uppercase">AI Cloud Architect Audit Office</h4>
                  <p className="text-[10px] text-gray-400 font-mono">Powered by Google Gemini-3-Flash</p>
                </div>
              </div>
              <button
                onClick={() => setShowAuditPanel(false)}
                className="text-xs font-mono text-gray-500 hover:text-gray-300 hover:bg-gray-800 px-3 py-1.5 rounded-lg border border-gray-800 transition"
              >
                Close Audit Suite [ESC]
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {auditLoading ? (
                <div className="flex flex-col items-center justify-center py-24 space-y-4">
                  <RefreshCw size={40} className="text-indigo-400 animate-spin" />
                  <p className="text-sm text-gray-300 font-mono">Analyzing network topologies & specifications matrices...</p>
                  <p className="text-[10px] text-gray-500 italic max-w-sm text-center">
                    Gemini is auditing security rules, load distributions, scaling parameters, and constructing Terraform IaC models...
                  </p>
                </div>
              ) : auditResult ? (
                <div className="space-y-6 font-sans">
                  {/* Scores Widgets */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div className="bg-[#0b0c0f] border border-gray-900 rounded-2xl p-4 text-center">
                      <span className="text-[9px] uppercase tracking-wider font-mono text-gray-500 font-bold">Reliability</span>
                      <h4 className={`text-2xl font-black mt-2 font-mono ${auditResult.score.reliability > 79 ? "text-emerald-400" : "text-amber-400"}`}>
                        {auditResult.score.reliability}/100
                      </h4>
                    </div>
                    <div className="bg-[#0b0c0f] border border-gray-900 rounded-2xl p-4 text-center">
                      <span className="text-[9px] uppercase tracking-wider font-mono text-gray-500 font-bold">Performance</span>
                      <h4 className="text-2xl font-black mt-2 font-mono text-sky-400">
                        {auditResult.score.performance}/100
                      </h4>
                    </div>
                    <div className="bg-[#0b0c0f] border border-gray-900 rounded-2xl p-4 text-center">
                      <span className="text-[9px] uppercase tracking-wider font-mono text-gray-500 font-bold">Security Security</span>
                      <h4 className={`text-2xl font-black mt-2 font-mono ${auditResult.score.security > 79 ? "text-emerlad-400" : "text-red-400"}`}>
                        {auditResult.score.security}/100
                      </h4>
                    </div>
                    <div className="bg-[#0b0c0f] border border-gray-900 rounded-2xl p-4 text-center">
                      <span className="text-[9px] uppercase tracking-wider font-mono text-gray-500 font-bold">Cost Savings</span>
                      <h4 className="text-2xl font-black mt-2 font-mono text-indigo-400">
                        {auditResult.score.costEfficiency}/100
                      </h4>
                    </div>
                    <div className="col-span-2 md:col-span-1 bg-gradient-to-br from-indigo-950/40 to-blue-950/40 border border-indigo-900 rounded-2xl p-4 text-center">
                      <span className="text-[9px] uppercase tracking-wider font-mono text-indigo-300 font-bold">Overall Score</span>
                      <h4 className="text-3xl font-extrabold mt-1 font-mono text-white animate-pulse">
                        {auditResult.score.overall}/100
                      </h4>
                    </div>
                  </div>

                  {/* Audit Summary description rendering markdown */}
                  <div className="p-5 rounded-2xl bg-[#0e1014] border border-gray-900">
                    <h5 className="text-xs font-extrabold uppercase tracking-wider text-indigo-300 font-mono mb-2">Architect Executive Summary</h5>
                    <div className="text-sm text-gray-300 whitespace-pre-line leading-relaxed">
                      {auditResult.summary}
                    </div>
                  </div>

                  {/* Warning Alerts / Detections List */}
                  <div>
                    <h5 className="text-xs font-extrabold uppercase tracking-wider text-gray-400 font-mono mb-3">Vulnerability / Structural Alerts Detections</h5>
                    <div className="space-y-3">
                      {auditResult.detections.length === 0 ? (
                        <div className="text-sm text-emerald-400 font-mono py-2 flex items-center gap-2">
                          <CheckCircle2 size={16} /> No architectural alerts or vulnerabilities detected. Exquisite design layout!
                        </div>
                      ) : (
                        auditResult.detections.map((d, index) => {
                          const isCrit = d.severity === "critical";
                          const isWarn = d.severity === "warning";
                          return (
                            <div
                              key={index}
                              className={`p-4 rounded-xl border flex gap-3.5 items-start ${
                                isCrit
                                  ? "bg-red-950/20 text-red-100 border-red-900/40"
                                  : isWarn
                                  ? "bg-amber-950/20 text-amber-100 border-amber-900/40"
                                  : "bg-blue-950/20 text-blue-100 border-blue-900/40"
                              }`}
                            >
                              <div className="mt-0.5">
                                {isCrit ? (
                                  <AlertTriangle size={18} className="text-red-400" />
                                ) : isWarn ? (
                                  <AlertTriangle size={18} className="text-amber-400" />
                                ) : (
                                  <Info size={18} className="text-blue-400" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold leading-none">{d.title}</span>
                                  <span className="text-[8px] uppercase tracking-widest font-mono bg-black/40 px-1.5 py-0.5 rounded font-bold">
                                    {d.category}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{d.description}</p>
                                <div className="mt-2 text-xs font-mono bg-black/35 p-2 rounded border border-black/20 text-gray-300">
                                  <strong className="text-blue-300 select-none">Remedy Action:</strong> {d.remedy}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Future enhancements */}
                  <div>
                    <h5 className="text-xs font-extrabold uppercase tracking-wider text-gray-400 font-mono mb-2">Enhancement Recommendations</h5>
                    <ul className="list-disc list-inside text-sm text-gray-300 space-y-1.5 pl-2 leading-relaxed">
                      {auditResult.recommendations.map((rec, idx) => (
                        <li key={idx}>{rec}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Code Sandbox Terraform Module */}
                  <div className="flex flex-col bg-[#08080a] border border-gray-900 rounded-2xl overflow-hidden font-mono">
                    <div className="px-5 py-3.5 bg-[#0e1014] border-b border-gray-900 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Code size={14} className="text-indigo-400" />
                        <span className="text-[11px] font-bold uppercase text-gray-400">Infrastructure as Code: Terraform (.tf)</span>
                      </div>
                      <button
                        onClick={handleCopyTerraform}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#171a21] hover:bg-gray-800 text-xs text-gray-300 rounded-lg hover:text-white border border-gray-800 transition"
                      >
                        {copiedTerraform ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        {copiedTerraform ? "Copied!" : "Copy Code"}
                      </button>
                    </div>
                    <pre className="p-5 text-[11px] text-indigo-300 overflow-x-auto whitespace-pre leading-relaxed max-h-[350px] select-text select-all scrollbar-thin">
                      {auditResult.terraform}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="text-center text-gray-500 py-12">Failed to secure analysis diagnostics. Please audit again.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
