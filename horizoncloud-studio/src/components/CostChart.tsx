import React, { useState, useEffect } from "react";
import { CloudNode } from "../types";
import { calculateNodeCost } from "../utils/cloudEstimator";
import { DollarSign, Cpu, HardDrive, Database, Shield, TrendingUp } from "lucide-react";

interface CostChartProps {
  nodes: CloudNode[];
}

export const CostChart: React.FC<CostChartProps> = ({ nodes }) => {
  const [costHistory, setCostHistory] = useState<number[]>(Array(15).fill(0));

  // Compute total dynamic monthly and hourly billing cost
  let totalHourly = 0;
  let totalMonthly = 0;

  // Breakdown metrics
  let computeCost = 0;
  let dbCost = 0;
  let cacheCost = 0;
  let storageCost = 0;
  let gatewayCost = 0;

  nodes.forEach((node) => {
    const { hourly, monthly } = calculateNodeCost(node);
    totalHourly += hourly;
    totalMonthly += monthly;

    if (["vm", "k8s", "function"].includes(node.type)) {
      computeCost += monthly;
    } else if (["db_sql", "db_nosql"].includes(node.type)) {
      dbCost += monthly;
    } else if (node.type === "redis") {
      cacheCost += monthly;
    } else if (node.type === "bucket") {
      storageCost += monthly;
    } else if (["lb", "apigw", "ai_gateway"].includes(node.type)) {
      gatewayCost += monthly;
    }
  });

  // Track the cost history dynamically to display an animated real-time graph
  useEffect(() => {
    const interval = setInterval(() => {
      setCostHistory((prev) => {
        const next = [...prev.slice(1), totalHourly];
        return next;
      });
    }, 1500);

    return () => clearInterval(interval);
  }, [totalHourly]);

  // Construct coordinates for drawing custom SVG line/area graphs
  const maxHistoryValue = Math.max(...costHistory, 0.1);
  const graphWidth = 320;
  const graphHeight = 84;

  const points = costHistory
    .map((val, idx) => {
      const x = (idx / (costHistory.length - 1)) * graphWidth;
      const y = graphHeight - (val / maxHistoryValue) * (graphHeight - 10) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  const areaPoints = `${points} ${graphWidth},${graphHeight} 0,${graphHeight}`;

  const formatCurrency = (val: number) => {
    if (val < 1) return `$${val.toFixed(4)}`;
    return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="flex flex-col bg-[#111216] border border-gray-800 rounded-2xl p-5 shadow-2xl h-full justify-between">
      {/* Cost Forecast Headers */}
      <div className="flex items-start justify-between">
        <div>
          <span className="text-[10px] uppercase tracking-wider font-mono text-gray-500 font-bold">
            Real-Time Cost Projections
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <h3 className="text-3xl font-extrabold text-blue-400 font-mono tracking-tight leading-none">
              {formatCurrency(totalMonthly)}
            </h3>
            <span className="text-xs font-medium text-gray-500 font-sans">/mo</span>
          </div>
          <p className="text-[10px] text-gray-400 font-mono mt-1">
            Active consumption rate: <span className="text-emerald-400 font-bold">{formatCurrency(totalHourly)}/hr</span>
          </p>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-blue-950/40 text-blue-300 border border-blue-900/40 text-[10px] font-mono font-bold uppercase tracking-wider">
          <TrendingUp size={11} className="animate-pulse" />
          Forecast Active
        </div>
      </div>

      {/* Interactive live graph displaying scaling cost fluctuations */}
      <div className="my-5 bg-[#0a0a0d] border border-gray-900 rounded-xl p-3 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[9px] uppercase font-mono text-gray-400">Hourly Bill Index Monitor</span>
          <span className="text-[9px] font-mono text-blue-400 font-bold">Scaling Graph</span>
        </div>

        <div className="relative w-full h-24 flex items-end justify-center overflow-hidden">
          {/* Custom SVG Plotted Line & Area */}
          <svg className="w-full h-full" viewBox={`0 0 ${graphWidth} ${graphHeight}`} preserveAspectRatio="none">
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {/* Grid references inside chart */}
            <line x1="0" y1={graphHeight / 2} x2={graphWidth} y2={graphHeight / 2} stroke="#1f2335" strokeWidth={0.5} strokeDasharray="3,3" />
            
            {/* Area */}
            <polygon points={areaPoints} fill="url(#areaGrad)" />
            
            {/* Line */}
            <polyline points={points} fill="none" stroke="#60a5fa" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            
            {/* Glow overlay */}
            <polyline points={points} fill="none" stroke="#60a5fa" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.15} />
          </svg>
        </div>
      </div>

      {/* Structured Category Split Items progressing along active specifications */}
      <div className="space-y-3 font-sans">
        <span className="text-[9px] uppercase tracking-wider font-mono text-gray-500 font-bold mb-1 block">
          Monthly Resource Split
        </span>

        {/* Compute row config */}
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-gray-300 mb-1">
            <div className="flex items-center gap-1.5">
              <Cpu size={12} className="text-sky-400" />
              <span>Compute Engines</span>
            </div>
            <span className="font-mono text-[11px] text-gray-400 font-bold">{formatCurrency(computeCost)}</span>
          </div>
          <div className="w-full bg-[#1e222a] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-sky-400 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${totalMonthly > 0 ? (computeCost / totalMonthly) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Database row config */}
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-gray-300 mb-1">
            <div className="flex items-center gap-1.5">
              <Database size={12} className="text-emerald-400" />
              <span>Database Tier</span>
            </div>
            <span className="font-mono text-[11px] text-gray-400 font-bold">{formatCurrency(dbCost)}</span>
          </div>
          <div className="w-full bg-[#1e222a] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-emerald-400 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${totalMonthly > 0 ? (dbCost / totalMonthly) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Caching row config */}
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-gray-300 mb-1">
            <div className="flex items-center gap-1.5">
              <Cpu size={12} className="text-rose-400" />
              <span>In-Memory Redis</span>
            </div>
            <span className="font-mono text-[11px] text-gray-400 font-bold">{formatCurrency(cacheCost)}</span>
          </div>
          <div className="w-full bg-[#1e222a] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-rose-400 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${totalMonthly > 0 ? (cacheCost / totalMonthly) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Storage row config */}
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-gray-300 mb-1">
            <div className="flex items-center gap-1.5">
              <HardDrive size={12} className="text-indigo-400" />
              <span>Block/Blob Storage</span>
            </div>
            <span className="font-mono text-[11px] text-gray-400 font-bold">{formatCurrency(storageCost)}</span>
          </div>
          <div className="w-full bg-[#1e222a] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-indigo-400 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${totalMonthly > 0 ? (storageCost / totalMonthly) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Gateways config */}
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-gray-300 mb-1">
            <div className="flex items-center gap-1.5">
              <Shield size={12} className="text-purple-400" />
              <span>API / Load Balancers</span>
            </div>
            <span className="font-mono text-[11px] text-gray-400 font-bold">{formatCurrency(gatewayCost)}</span>
          </div>
          <div className="w-full bg-[#1e222a] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-purple-400 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${totalMonthly > 0 ? (gatewayCost / totalMonthly) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
