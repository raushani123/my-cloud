export type Provider = "aws" | "gcp" | "azure";

export type NodeType =
  | "vm"
  | "function"
  | "k8s"
  | "db_sql"
  | "db_nosql"
  | "redis"
  | "bucket"
  | "lb"
  | "apigw"
  | "ai_gateway";

export interface NodeSpecs {
  instanceType?: string; // e.g. "t3.medium", "n2-standard-4"
  vcpu: number;
  ram: number; // in GB
  autoscaleEnabled: boolean;
  minInstances: number;
  maxInstances: number;
  scaleCpuThreshold: number; // % CPU triggering scale-out
  storageGb?: number; // DB/storage specific
  engine?: string; // e.g. "PostgreSQL", "Redis", "MongoDB"
  readCapacityUnits?: number; // DynamoDB style RCU
}

export interface NodeMetrics {
  cpu: number; // 0-100
  memory: number; // 0-100
  instances: number; // Current active scaled instances
  rps: number; // Requests per second processed
  latencyMs: number; // Average response latency
  status: "idle" | "healthy" | "overloaded" | "throttled" | "offline";
}

export interface CloudNode {
  id: string;
  name: string;
  type: NodeType;
  provider: Provider;
  x: number;
  y: number;
  specs: NodeSpecs;
  metrics: NodeMetrics;
}

export interface CloudLink {
  id: string;
  source: string; // source node ID
  target: string; // target node ID
  description: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  nodeId?: string;
  nodeName?: string;
  level: "info" | "success" | "warning" | "error";
  message: string;
}

export interface AuditResult {
  score: {
    reliability: number;
    costEfficiency: number;
    security: number;
    performance: number;
    overall: number;
  };
  summary: string;
  detections: Array<{
    severity: "critical" | "warning" | "info";
    category: "Security" | "Reliability" | "Cost" | "Performance";
    title: string;
    description: string;
    remedy: string;
  }>;
  recommendations: string[];
  terraform: string;
}

export interface PresetTopology {
  name: string;
  description: string;
  nodes: CloudNode[];
  links: CloudLink[];
}
