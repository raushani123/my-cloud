import React, { useState, useRef, useEffect } from "react";
import { CloudNode, CloudLink, NodeType, Provider } from "../types";
import { getReplicaMaxRps } from "../utils/cloudEstimator";
import {
  Server,
  Zap,
  Boxes,
  Database,
  Cpu,
  HardDrive,
  GitFork,
  Activity,
  Sparkles,
  Trash2,
  Plus,
  Link2,
} from "lucide-react";

interface TopologyCanvasProps {
  nodes: CloudNode[];
  links: CloudLink[];
  setNodes: React.Dispatch<React.SetStateAction<CloudNode[]>>;
  setLinks: React.Dispatch<React.SetStateAction<CloudLink[]>>;
  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;
  activeProvider: Provider;
  trafficRate: number; // overall RPS
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  nodes,
  links,
  setNodes,
  setLinks,
  selectedNodeId,
  setSelectedNodeId,
  activeProvider,
  trafficRate,
}) => {
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [linkingStartNodeId, setLinkingStartNodeId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  // Dragging mechanisms
  const handleNodeMouseDown = (e: React.MouseEvent, node: CloudNode) => {
    e.stopPropagation();
    setDraggedNodeId(node.id);
    const canvasBounds = canvasRef.current?.getBoundingClientRect();
    if (canvasBounds) {
      setDragOffset({
        x: e.clientX - canvasBounds.left - node.x,
        y: e.clientY - canvasBounds.top - node.y,
      });
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!draggedNodeId) return;
    const canvasBounds = canvasRef.current?.getBoundingClientRect();
    if (canvasBounds) {
      let nextX = e.clientX - canvasBounds.left - dragOffset.x;
      let nextY = e.clientY - canvasBounds.top - dragOffset.y;

      // Restrict range to stay visible on canvas workspace
      nextX = Math.max(40, Math.min(canvasBounds.width - 40, nextX));
      nextY = Math.max(40, Math.min(canvasBounds.height - 40, nextY));

      setNodes((prevNodes) =>
        prevNodes.map((node) =>
          node.id === draggedNodeId ? { ...node, x: Math.round(nextX), y: Math.round(nextY) } : node
        )
      );
    }
  };

  const handleCanvasMouseUp = () => {
    setDraggedNodeId(null);
  };

  // Add new nodes
  const handleAddNode = (type: NodeType) => {
    const canvasBounds = canvasRef.current?.getBoundingClientRect();
    const w = canvasBounds?.width || 800;
    const h = canvasBounds?.height || 500;

    const id = `${type}-${Date.now().toString().slice(-4)}`;
    const names: Record<NodeType, string> = {
      vm: "Virtual Machine",
      function: "Serverless Function",
      k8s: "Kubernetes Cluster",
      db_sql: "SQL Database Instance",
      db_nosql: "NoSQL Database",
      redis: "Redis Cache Store",
      bucket: "Object Storage Bucket",
      lb: "Load Balancer Router",
      apigw: "API Gateway Server",
      ai_gateway: "AI Model Gateway",
    };

    const newSpecs = {
      vcpu: type === "bucket" ? 0 : type === "ai_gateway" ? 8 : type === "db_sql" ? 4 : 2,
      ram: type === "bucket" ? 0 : type === "ai_gateway" ? 16 : type === "db_sql" ? 8 : 4,
      autoscaleEnabled: ["vm", "k8s", "function", "ai_gateway"].includes(type),
      minInstances: 1,
      maxInstances: type === "function" ? 20 : 5,
      scaleCpuThreshold: 70,
      storageGb: ["db_sql", "db_nosql", "bucket"].includes(type) ? 100 : undefined,
      engine: type === "db_sql" ? "PostgreSQL" : type === "db_nosql" ? "MongoDB" : undefined,
    };

    const newNode: CloudNode = {
      id,
      name: `${names[type]} (${id})`,
      type,
      provider: activeProvider,
      x: w / 2 + (Math.random() - 0.5) * 100,
      y: h / 2 + (Math.random() - 0.5) * 100,
      specs: newSpecs,
      metrics: {
        cpu: type === "bucket" ? 0 : 5,
        memory: type === "bucket" ? 0 : 15,
        instances: 1,
        rps: 0,
        latencyMs: type === "bucket" ? 5 : 10,
        status: "healthy",
      },
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
  };

  // Linking logic
  const handleNodeClick = (e: React.MouseEvent, node: CloudNode) => {
    e.stopPropagation();
    if (linkingStartNodeId) {
      if (linkingStartNodeId !== node.id) {
        // Prevent duplicate link
        const existingLink = links.find(
          (l) =>
            (l.source === linkingStartNodeId && l.target === node.id) ||
            (l.source === node.id && l.target === linkingStartNodeId)
        );
        if (!existingLink) {
          const newLink: CloudLink = {
            id: `l-${Date.now()}`,
            source: linkingStartNodeId,
            target: node.id,
            description: "Data Connection",
          };
          setLinks((prev) => [...prev, newLink]);
        }
      }
      setLinkingStartNodeId(null);
    } else {
      setSelectedNodeId(node.id);
    }
  };

  const handleDeleteLink = (linkId: string) => {
    setLinks((prev) => prev.filter((l) => l.id !== linkId));
  };

  const getNodeIcon = (type: NodeType) => {
    const size = 20;
    switch (type) {
      case "vm":
        return <Server size={size} className="text-sky-400" />;
      case "function":
        return <Zap size={size} className="text-amber-400" />;
      case "k8s":
        return <Boxes size={size} className="text-cyan-400" />;
      case "db_sql":
        return <Database size={size} className="text-emerald-400" />;
      case "db_nosql":
        return <Database size={size} className="text-teal-400" />;
      case "redis":
        return <Cpu size={size} className="text-rose-400" />;
      case "bucket":
        return <HardDrive size={size} className="text-indigo-400" />;
      case "lb":
        return <GitFork size={size} className="text-purple-400 rotate-90" />;
      case "apigw":
        return <Activity size={size} className="text-fuchsia-400" />;
      case "ai_gateway":
        return <Sparkles size={size} className="text-violet-400 animate-pulse" />;
    }
  };

  return (
    <div className="relative flex flex-col w-full h-full bg-[#111216] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* Top Panel Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#16181e] border-b border-gray-800 z-10">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono uppercase text-gray-400 tracking-wider">Canvas Designer:</span>
          {linkingStartNodeId && (
            <span className="text-xs bg-amber-900/40 text-amber-200 border border-amber-800 px-2 py-0.5 rounded animate-pulse">
              Linking mode active. Click any destination node...
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              if (selectedNodeId) {
                setLinkingStartNodeId(selectedNodeId);
              }
            }}
            disabled={!selectedNodeId}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg transition-all ${
              selectedNodeId
                ? "bg-amber-950/20 text-amber-300 border-amber-800 hover:bg-amber-900/30"
                : "text-gray-600 border-gray-800 cursor-not-allowed"
            }`}
          >
            <Link2 size={14} />
            Connect From Node
          </button>
          <button
            onClick={() => {
              if (selectedNodeId) {
                setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
                setLinks((prev) => prev.filter((l) => l.source !== selectedNodeId && l.target !== selectedNodeId));
                setSelectedNodeId(null);
              }
            }}
            disabled={!selectedNodeId}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-red-950/40 rounded-lg transition-all ${
              selectedNodeId
                ? "bg-red-950/30 text-red-400 border-red-900/50 hover:bg-red-900/40"
                : "text-gray-600 border-gray-800 cursor-not-allowed"
            }`}
          >
            <Trash2 size={14} />
            Delete Selected
          </button>
        </div>
      </div>

      {/* Grid Canvas Canvas Workspace */}
      <div
        ref={canvasRef}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
        onClick={() => {
          setSelectedNodeId(null);
          setLinkingStartNodeId(null);
        }}
        className="relative flex-1 w-full h-full bg-[#0d0e12] select-none cursor-grab active:cursor-grabbing overflow-hidden"
        style={{
          backgroundImage: `
            radial-gradient(circle, rgba(255,255,255,0.03) 1.5px, transparent 1.5px),
            linear-gradient(to right, rgba(255,255,255,0.01) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.01) 1px, transparent 1px)
          `,
          backgroundSize: "24px 24px, 120px 120px, 120px 120px",
        }}
      >
        {/* SVG Links Canvas Overlay */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="16"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#3b4252" />
            </marker>
            <marker
              id="arrow-active"
              viewBox="0 0 10 10"
              refX="16"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#60a5fa" />
            </marker>
          </defs>

          {links.map((link) => {
            const sourceNode = nodes.find((n) => n.id === link.source);
            const targetNode = nodes.find((n) => n.id === link.target);
            if (!sourceNode || !targetNode) return null;

            const isLinkActive = trafficRate > 0 && (sourceNode.metrics.rps > 0 || targetNode.metrics.rps > 0);

            // Calculate precise coordinates
            return (
              <g key={link.id} className="pointer-events-auto cursor-pointer">
                {/* Clickable background line helper */}
                <line
                  x1={sourceNode.x}
                  y1={sourceNode.y}
                  x2={targetNode.x}
                  y2={targetNode.y}
                  stroke="transparent"
                  strokeWidth={14}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Delete connection "${link.description}"?`)) {
                      handleDeleteLink(link.id);
                    }
                  }}
                  className="hover:stroke-gray-500/20 transition-all"
                />

                {/* Visible drawing connector */}
                <line
                  x1={sourceNode.x}
                  y1={sourceNode.y}
                  x2={targetNode.x}
                  y2={targetNode.y}
                  stroke={isLinkActive ? "#3b82f6" : "#2e3440"}
                  strokeWidth={2}
                  strokeDasharray={link.description.includes("cache") ? "5,5" : "0"}
                  markerEnd={isLinkActive ? "url(#arrow-active)" : "url(#arrow)"}
                  className="transition-all duration-300"
                />

                {/* Animated traffic floating particles visual feedback */}
                {isLinkActive && (
                  <circle r={4} fill="#60a5fa" className="shadow-lg">
                    <animateMotion
                      dur="2.5s"
                      repeatCount="indefinite"
                      path={`M ${sourceNode.x} ${sourceNode.y} L ${targetNode.x} ${targetNode.y}`}
                    />
                  </circle>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Node Elements */}
        {nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          const isHighUsage = node.metrics.cpu > 80;
          const isOffline = node.metrics.status === "offline" || node.metrics.status === "throttled";

          let borderPulseClass = "";
          if (isOffline) {
            borderPulseClass = "border-red-600 shadow-red-950/50 block-ping shadow-lg";
          } else if (isHighUsage) {
            borderPulseClass = "border-amber-500 animate-[pulse_1s_infinite] shadow-amber-950/60 shadow-md";
          } else if (node.metrics.rps > 0) {
            borderPulseClass = "border-blue-500 shadow-blue-950/40 shadow-sm";
          } else {
            borderPulseClass = "border-[#2e3440] hover:border-gray-600";
          }

          return (
            <div
              key={node.id}
              onMouseDown={(e) => handleNodeMouseDown(e, node)}
              onClick={(e) => handleNodeClick(e, node)}
              className={`absolute flex items-center gap-3.5 p-3.5 rounded-xl border bg-[#181a20]/90 select-none z-10 transition-shadow duration-300 transform -translate-x-1/2 -translate-y-1/2 ${borderPulseClass} ${
                isSelected ? "border-[#4c566a] ring-2 ring-blue-500 ring-offset-2 ring-offset-[#0d0e12]" : ""
              }`}
              style={{
                left: node.x,
                top: node.y,
                width: 250,
              }}
            >
              {/* Node Icon Circle */}
              <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-lg bg-[#242933]">
                {getNodeIcon(node.type)}
              </div>

              {/* Node specifications & active metrics */}
              <div className="flex-1 min-w-0 font-sans">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-200 truncate pr-1">{node.name}</span>
                  <span
                    className={`text-[9px] px-1 rounded uppercase font-bold ${
                      node.provider === "aws"
                        ? "bg-orange-950/40 text-orange-400 border border-orange-900/40"
                        : node.provider === "gcp"
                        ? "bg-blue-950/40 text-blue-400 border border-blue-900/40"
                        : "bg-cyan-950/40 text-cyan-400 border border-cyan-900/40"
                    }`}
                  >
                    {node.provider}
                  </span>
                </div>

                <div className="flex items-center gap-2 mt-1.5 text-[10px] text-gray-400 font-mono">
                  <span>Replicas: </span>
                  <span className="text-blue-400 font-bold">x{node.metrics.instances}</span>
                  <span className="text-gray-600">|</span>
                  <span>CPU: </span>
                  <span className={node.metrics.cpu > 80 ? "text-red-400 font-bold" : "text-emerald-400"}>
                    {Math.round(node.metrics.cpu)}%
                  </span>
                </div>

                {/* Sub rps info bar */}
                {node.metrics.rps > 0 && (
                  <div className="flex items-center gap-2 mt-1 text-[9px] text-gray-500 font-mono">
                    <span>Load: {Math.round(node.metrics.rps)} rps</span>
                    <span>|</span>
                    <span>{Math.round(node.metrics.latencyMs)}ms</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Creator Toolbar */}
      <div className="flex items-center gap-2 p-3 bg-[#13151b] border-t border-gray-800/80 overflow-x-auto">
        <span className="text-[10px] font-mono uppercase font-bold text-gray-500 pl-2">Create:</span>
        <button
          onClick={() => handleAddNode("apigw")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-fuchsia-300 border border-fuchsia-950 rounded-lg shrink-0 transition"
        >
          <Activity size={12} />
          API Gateway
        </button>
        <button
          onClick={() => handleAddNode("lb")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-purple-300 border border-purple-950 rounded-lg shrink-0 transition"
        >
          <GitFork size={12} className="rotate-90" />
          Load Balancer
        </button>
        <button
          onClick={() => handleAddNode("vm")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-sky-300 border border-sky-950 rounded-lg shrink-0 transition"
        >
          <Server size={12} />
          VM Server
        </button>
        <button
          onClick={() => handleAddNode("k8s")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-cyan-300 border border-cyan-950 rounded-lg shrink-0 transition"
        >
          <Boxes size={12} />
          K8s Cluster
        </button>
        <button
          onClick={() => handleAddNode("function")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-amber-300 border border-amber-950 rounded-lg shrink-0 transition"
        >
          <Zap size={12} />
          Serverless Fn
        </button>
        <button
          onClick={() => handleAddNode("ai_gateway")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-violet-300 border border-violet-950 rounded-lg shrink-0 transition"
        >
          <Sparkles size={12} />
          AI Gateway
        </button>
        <button
          onClick={() => handleAddNode("db_sql")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-emerald-300 border border-emerald-950 rounded-lg shrink-0 transition"
        >
          <Database size={12} />
          SQL DB
        </button>
        <button
          onClick={() => handleAddNode("redis")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-rose-300 border border-rose-950 rounded-lg shrink-0 transition"
        >
          <Cpu size={12} />
          Redis Cache
        </button>
        <button
          onClick={() => handleAddNode("bucket")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1a1c23] hover:bg-[#252833] text-indigo-300 border border-indigo-950 rounded-lg shrink-0 transition"
        >
          <HardDrive size={12} />
          Storage Bucket
        </button>
      </div>
    </div>
  );
};
