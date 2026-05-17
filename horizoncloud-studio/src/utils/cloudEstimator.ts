import { CloudNode, NodeType, Provider } from "../types";

export interface PricingRate {
  hourlyVcpu: number;
  hourlyGbRam: number;
  monthlyGbStorage: number;
  hourlyBase: number;
}

// Pricing baseline rates for Cloud services (AWS/GCP/Azure)
export const pricingBaselines: Record<Provider, Record<NodeType, PricingRate>> = {
  aws: {
    vm: { hourlyBase: 0.012, hourlyVcpu: 0.024, hourlyGbRam: 0.005, monthlyGbStorage: 0.08 },
    function: { hourlyBase: 0.000016, hourlyVcpu: 0.00002, hourlyGbRam: 0.000008, monthlyGbStorage: 0 },
    k8s: { hourlyBase: 0.08, hourlyVcpu: 0.028, hourlyGbRam: 0.006, monthlyGbStorage: 0.1 },
    db_sql: { hourlyBase: 0.045, hourlyVcpu: 0.048, hourlyGbRam: 0.012, monthlyGbStorage: 0.12 },
    db_nosql: { hourlyBase: 0.035, hourlyVcpu: 0.04, hourlyGbRam: 0.01, monthlyGbStorage: 0.15 },
    redis: { hourlyBase: 0.018, hourlyVcpu: 0.03, hourlyGbRam: 0.008, monthlyGbStorage: 0 },
    bucket: { hourlyBase: 0.002, hourlyVcpu: 0, hourlyGbRam: 0, monthlyGbStorage: 0.023 },
    lb: { hourlyBase: 0.022, hourlyVcpu: 0.008, hourlyGbRam: 0, monthlyGbStorage: 0 },
    apigw: { hourlyBase: 0.01, hourlyVcpu: 0.004, hourlyGbRam: 0.001, monthlyGbStorage: 0 },
    ai_gateway: { hourlyBase: 0.05, hourlyVcpu: 0.05, hourlyGbRam: 0.02, monthlyGbStorage: 0.1 },
  },
  gcp: {
    vm: { hourlyBase: 0.01, hourlyVcpu: 0.021, hourlyGbRam: 0.004, monthlyGbStorage: 0.07 },
    function: { hourlyBase: 0.000014, hourlyVcpu: 0.000018, hourlyGbRam: 0.000007, monthlyGbStorage: 0 },
    k8s: { hourlyBase: 0.07, hourlyVcpu: 0.025, hourlyGbRam: 0.005, monthlyGbStorage: 0.09 },
    db_sql: { hourlyBase: 0.04, hourlyVcpu: 0.045, hourlyGbRam: 0.01, monthlyGbStorage: 0.1 },
    db_nosql: { hourlyBase: 0.03, hourlyVcpu: 0.038, hourlyGbRam: 0.009, monthlyGbStorage: 0.14 },
    redis: { hourlyBase: 0.016, hourlyVcpu: 0.028, hourlyGbRam: 0.007, monthlyGbStorage: 0 },
    bucket: { hourlyBase: 0.0018, hourlyVcpu: 0, hourlyGbRam: 0, monthlyGbStorage: 0.02 },
    lb: { hourlyBase: 0.02, hourlyVcpu: 0.007, hourlyGbRam: 0, monthlyGbStorage: 0 },
    apigw: { hourlyBase: 0.008, hourlyVcpu: 0.003, hourlyGbRam: 0.001, monthlyGbStorage: 0 },
    ai_gateway: { hourlyBase: 0.045, hourlyVcpu: 0.045, hourlyGbRam: 0.018, monthlyGbStorage: 0.08 },
  },
  azure: {
    vm: { hourlyBase: 0.013, hourlyVcpu: 0.026, hourlyGbRam: 0.006, monthlyGbStorage: 0.09 },
    function: { hourlyBase: 0.000018, hourlyVcpu: 0.000022, hourlyGbRam: 0.000009, monthlyGbStorage: 0 },
    k8s: { hourlyBase: 0.085, hourlyVcpu: 0.03, hourlyGbRam: 0.007, monthlyGbStorage: 0.11 },
    db_sql: { hourlyBase: 0.05, hourlyVcpu: 0.05, hourlyGbRam: 0.014, monthlyGbStorage: 0.13 },
    db_nosql: { hourlyBase: 0.038, hourlyVcpu: 0.042, hourlyGbRam: 0.011, monthlyGbStorage: 0.16 },
    redis: { hourlyBase: 0.02, hourlyVcpu: 0.032, hourlyGbRam: 0.009, monthlyGbStorage: 0 },
    bucket: { hourlyBase: 0.0022, hourlyVcpu: 0, hourlyGbRam: 0, monthlyGbStorage: 0.024 },
    lb: { hourlyBase: 0.024, hourlyVcpu: 0.009, hourlyGbRam: 0, monthlyGbStorage: 0 },
    apigw: { hourlyBase: 0.012, hourlyVcpu: 0.005, hourlyGbRam: 0.002, monthlyGbStorage: 0 },
    ai_gateway: { hourlyBase: 0.055, hourlyVcpu: 0.055, hourlyGbRam: 0.022, monthlyGbStorage: 0.12 },
  },
};

// Calculate cost of a node based on its specs/active instances
export function calculateNodeCost(node: CloudNode): { hourly: number; monthly: number } {
  const p = pricingBaselines[node.provider][node.type];
  const activeInstances = node.metrics.instances;

  // Compute components: CPU + RAM + Storage + Base compute per active instance
  const hourlyComputeUnit = p.hourlyBase + node.specs.vcpu * p.hourlyVcpu + node.specs.ram * p.hourlyGbRam;
  const storageCostGb = p.monthlyGbStorage * (node.specs.storageGb || 0);

  const hourlyComputeTotal = hourlyComputeUnit * activeInstances;
  const monthlyComputeTotal = hourlyComputeTotal * 730; // standard cloud month calculation
  const monthlyTotal = monthlyComputeTotal + storageCostGb;
  const hourlyTotal = monthlyTotal / 730;

  return {
    hourly: hourlyTotal,
    monthly: monthlyTotal,
  };
}

// Calculate the maximum capacity (requests per second) per single instance of a service node
export function getReplicaMaxRps(type: NodeType): number {
  switch (type) {
    case "lb":
    case "apigw":
      return 1500;
    case "ai_gateway":
      return 120;
    case "vm":
      return 250;
    case "k8s":
      return 400; // cluster nodes pool
    case "function":
      return 80;
    case "db_sql":
      return 150;
    case "db_nosql":
      return 250;
    case "redis":
      return 2000;
    case "bucket":
      return 1000;
    default:
      return 200;
  }
}
